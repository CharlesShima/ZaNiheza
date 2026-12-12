import { useRef, useState } from 'react';

export default function SinglePlaceField({ label, value, onChange, placeholder }) {
  const [sugs, setSugs] = useState([]);
  const timer = useRef(null);
  function search(query) {
    onChange(query);
    if (timer.current) clearTimeout(timer.current);
    if (query.trim().length < 3) { setSugs([]); return; }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6`);
        const data = await res.json();
        const names = (data.features || []).map((f) => {
          const p = f.properties || {};
          return [p.name, p.city, p.state, p.country].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', ');
        }).filter(Boolean);
        setSugs([...new Set(names)]);
      } catch { setSugs([]); }
    }, 350);
  }
  return (
    <label>{label}
      <input value={value} placeholder={placeholder || 'Type city, town or venue…'} onChange={(e) => search(e.target.value)} autoComplete="off" />
      {sugs.length > 0 && <ul className="place-sugs">{sugs.map((s) => <li key={s}><button type="button" onClick={() => { onChange(s); setSugs([]); }}>{s}</button></li>)}</ul>}
      <span className="hint">Place search by Photon / OpenStreetMap. Type as you spell it, pick the match.</span>
    </label>
  );
}
