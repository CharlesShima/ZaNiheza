import { useMemo, useState } from 'react';
import { LANGUAGES } from '../lib/content';

const POPULAR = ['English', 'Kinyarwanda', 'French', 'Swahili', 'Yoruba', 'Igbo', 'Hausa'];
const ALL = [...POPULAR, ...LANGUAGES.filter((x) => !POPULAR.includes(x) && x !== 'Other'),
  'Luganda', 'Kirundi', 'Amharic', 'Somali', 'Arabic', 'Portuguese', 'German', 'Spanish', 'Italian', 'Dutch', 'Mandarin', 'Hindi', 'Urdu', 'Twi', 'Wolof', 'Zulu', 'Xhosa', 'Shona', 'Oromo', 'Tigrinya', 'Pidgin'];

export default function LanguagePick({ legend = 'Languages', value = [], onChange, hint = '(optional)' }) {
  const [query, setQuery] = useState('');
  const selected = value || [];
  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = [...new Set([...ALL, ...selected])].filter((x) => !selected.includes(x));
    return (q ? pool.filter((x) => x.toLowerCase().includes(q)) : pool.slice(0, 10)).slice(0, 12);
  }, [query, selected]);
  const add = (lang) => { const clean = lang.trim().replace(/\s+/g, ' '); if (clean && !selected.some((x) => x.toLowerCase() === clean.toLowerCase())) onChange([...selected, clean]); setQuery(''); };
  return (
    <fieldset className="language-pick">
      <legend>{legend} {hint && <span className="hint">{hint}</span>}</legend>
      {selected.length > 0 && <div className="language-pick__selected" aria-label="Selected languages">
        {selected.map((lang) => <span key={lang} className="language-chip">{lang}<button type="button" aria-label={`Remove ${lang}`} onClick={() => onChange(selected.filter((x) => x !== lang))}>×</button></span>)}
      </div>}
      <label className="language-pick__search">Search or add a language
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Start typing, e.g. Kinyarwanda" autoComplete="off"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(options[0] || query); } }} />
      </label>
      <div className="pick language-pick__options">
        {options.map((lang) => <button key={lang} type="button" onClick={() => add(lang)}>+ {lang}</button>)}
        {query.trim() && !options.some((x) => x.toLowerCase() === query.trim().toLowerCase()) && <button type="button" onClick={() => add(query)}>+ Add “{query.trim()}”</button>}
      </div>
      <p className="hint" style={{ margin: 0 }}>Popular languages first. Tap to add; selected languages stay at the top.</p>
    </fieldset>
  );
}
