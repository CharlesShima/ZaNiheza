import { useEffect, useRef, useState } from 'react';

// Place autocomplete via Photon (free, no key), with a free-text fallback.
// Photon is a public fair-use demo with no SLA — if it fails or is slow, the
// field still works as free text (Enter adds what you typed). Self-host
// Photon before relying on it live at volume. (P0 live, Dec 11, 2026.)
export default function PlaceField({ label, value, onChange, placeholder }) {
  const [q, setQ] = useState('');
  const [sugs, setSugs] = useState([]);
  const [note, setNote] = useState('');
  const timer = useRef(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function search(query) {
    if (timer.current) clearTimeout(timer.current);
    if (query.trim().length < 3) { setSugs([]); setNote(''); return; }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&osm_tag=place:city&osm_tag=place:town`);
        if (!res.ok) throw new Error('Photon unavailable');
        const data = await res.json();
        const names = (data.features || []).map((f) => {
          const p = f.properties || {};
          return [p.name, p.state, p.country].filter(Boolean).join(', ');
        }).filter(Boolean);
        setSugs([...new Set(names)]);
        setNote('');
      } catch {
        setSugs([]);
        setNote('Place search is offline — press Enter to add what you typed.');
      }
    }, 350);
  }

  function add(name) {
    const n = (name || '').trim();
    if (timer.current) clearTimeout(timer.current);
    setQ(''); setSugs([]); setNote('');
    if (!n || value.includes(n)) return;
    onChange([...value, n]);
  }

  return (
    <div className="place-field">
      <span className="label">{label}</span>
      {value.length > 0 && (
        <div className="chips" style={{ margin: '.4rem 0' }}>
          {value.map((t) => (
            <span key={t} className="chip">{t} <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}>×</button></span>
          ))}
        </div>
      )}
      <input
        value={q}
        placeholder={placeholder || 'Type a town or city…'}
        onChange={(e) => { setQ(e.target.value); search(e.target.value); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(q); } }}
        aria-label={label}
      />
      {sugs.length > 0 && (
        <ul className="place-sugs" role="listbox">
          {sugs.map((s) => <li key={s}><button type="button" onClick={() => add(s)}>{s}</button></li>)}
        </ul>
      )}
      {note && <p className="small muted" style={{ margin: '.3rem 0 0' }}>{note}</p>}
      <p className="small muted" style={{ margin: '.3rem 0 0' }}>Place search by Photon / OpenStreetMap. Press Enter to add a place as typed.</p>
    </div>
  );
}
