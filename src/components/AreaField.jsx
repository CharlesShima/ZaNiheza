import { useEffect, useRef, useState } from 'react';
import { findDistrict } from '../lib/rwanda';

// Area autocomplete: known local areas first, then free place search limited
// to the selected district in Rwanda (launch region). Free text always works.
export default function AreaField({ value, onChange, district, required = false, error = '' }) {
  const [sugs, setSugs] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef(null); const seq = useRef(0);
  useEffect(() => () => timer.current && clearTimeout(timer.current), []);
  const known = findDistrict(district)?.areas || [];
  function search(q) {
    onChange(q); setOpen(true);
    if (timer.current) clearTimeout(timer.current);
    const local = known.filter((a) => a.toLowerCase().includes(q.trim().toLowerCase()));
    setSugs(local.map((name) => ({ name, label: `${name}, ${district}` })));
    if (!district || q.trim().length < 2) return;
    const my = ++seq.current;
    timer.current = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: `${q} ${district} Rwanda`, limit: '8', lang: 'en', bbox: '28.8,-2.9,30.9,-1.0' });
        const res = await fetch(`https://photon.komoot.io/api/?${params}`);
        if (!res.ok) return;
        const data = await res.json();
        if (seq.current !== my) return;
        const remote = (data.features || []).map((f) => {
          const p = f.properties || {};
          if (!p.name || (p.country && p.country !== 'Rwanda')) return null;
          const context = [p.district, p.city, p.county, p.state].filter(Boolean).join(' ');
          if (context && !context.toLowerCase().includes(district.toLowerCase()) && !['Gasabo','Kicukiro','Nyarugenge'].includes(district)) return null;
          return { name: p.name, label: [p.name, p.city || district, 'Rwanda'].filter((x,i,a)=>x&&a.indexOf(x)===i).join(', ') };
        }).filter(Boolean);
        setSugs([...new Map([...local.map((name)=>({name,label:`${name}, ${district}`})), ...remote].map((x)=>[x.name.toLowerCase(),x])).values()].slice(0,8));
      } catch { /* known areas + free text remain */ }
    }, 280);
  }
  return (
    <label className="area-field">Area or neighbourhood {required ? <span className="hint">(required)</span> : <span className="hint">(optional)</span>}
      <input value={value} disabled={!district} required={required} aria-invalid={!!error} autoComplete="off"
        placeholder={district ? (known[0] ? `e.g. ${known[0]}` : 'Start typing your area') : 'Choose a district first'}
        onFocus={() => { setOpen(true); setSugs(known.map((name)=>({name,label:`${name}, ${district}`}))); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={(e) => search(e.target.value)} />
      {open && sugs.length > 0 && <ul className="place-sugs area-sugs" role="listbox">{sugs.map((s) => <li key={s.label}><button type="button" onMouseDown={(e)=>e.preventDefault()} onClick={() => { onChange(s.name); setOpen(false); }}>{s.label}</button></li>)}</ul>}
      <span className="hint">Pick a suggestion or type your own area.</span>
      {error && <span className="form-error" role="alert">{error}</span>}
    </label>
  );
}
