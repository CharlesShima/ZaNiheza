import { useEffect, useRef, useState } from 'react';

const CITY_BIAS = { Lagos: [6.47, 3.42], Kigali: [-1.95, 30.08], Accra: [5.6, -0.19], Nairobi: [-1.29, 36.82] };
export default function SinglePlaceField({ label, value, onChange, placeholder, city }) {
  const [sugs, setSugs] = useState([]);
  const [note, setNote] = useState('');
  const timer = useRef(null);
  const seq = useRef(0);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  function search(query) {
    onChange(query);
    if (timer.current) clearTimeout(timer.current);
    const q = query.trim();
    if (q.length < 3) { setSugs([]); setNote(''); return; }
    const mySeq = ++seq.current;
    timer.current = setTimeout(async () => {
      try {
        const bias = CITY_BIAS[city];
        const params = new URLSearchParams({ q: city ? `${q} ${city}` : q, limit: '6', lang: 'en' });
        if (bias) { params.set('lat', bias[0]); params.set('lon', bias[1]); }
        const res = await fetch(`https://photon.komoot.io/api/?${params}`);
        if (!res.ok) throw new Error('Photon unavailable');
        const data = await res.json();
        if (seq.current !== mySeq) return;
        const names = (data.features || []).map((f) => {
          const p = f.properties || {};
          return [p.name, p.city, p.state, p.country].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', ');
        }).filter(Boolean);
        const unique = [...new Set(names)];
        setSugs(unique);
        setNote(unique.length ? '' : 'No match yet. Keep typing, or add the venue as typed.');
      } catch {
        if (seq.current !== mySeq) return;
        setSugs([]); setNote('Place search is offline. You can add the venue as typed.');
      }
    }, 300);
  }
  function pick(s) {
    if (timer.current) clearTimeout(timer.current);
    seq.current += 1;
    onChange(s); setSugs([]); setNote('');
  }
  return (
    <div className="place-field">
      <span className="label">{label}</span>
      <input value={value} placeholder={placeholder || 'Type city, town or venue…'} onChange={(e) => search(e.target.value)} autoComplete="off" aria-label={label} />
      {sugs.length > 0 && <ul className="place-sugs" role="listbox">{sugs.map((s) => <li key={s}><button type="button" onClick={() => pick(s)}>{s}</button></li>)}</ul>}
      {note && <p className="small muted" style={{ margin: 0 }}>{note}</p>}
      <span className="hint">Place search by Photon / OpenStreetMap. Type as you spell it, pick the match.</span>
    </div>
  );
}
