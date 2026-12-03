import { useState } from 'react';
import { uploadImage } from '../lib/supabase';

// Up to 6 photos. One is "featured": it's the big photo on your Community card,
// so your profile photo can stay a close-up while the card shows you out and about.
export default function GalleryField({ value = [], featured, onChange, onFeature, userId, max = 6 }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function add(e) {
    const files = [...(e.target.files || [])].slice(0, max - value.length);
    if (!files.length) return;
    setBusy(true); setErr('');
    try {
      const urls = [];
      for (const f of files) urls.push(await uploadImage(f, `members/${userId}`));
      const next = [...value, ...urls].slice(0, max);
      onChange(next);
      if (!featured && next[0]) onFeature(next[0]);
    } catch (x) { setErr(`Upload failed: ${x.message}`); }
    setBusy(false); e.target.value = '';
  }
  function remove(url) {
    const next = value.filter((u) => u !== url);
    onChange(next);
    if (featured === url) onFeature(next[0] || null);
  }
  return (
    <fieldset>
      <legend>Your photos <span className="hint">(up to {max}; tap ★ to choose the photo on your Community card)</span></legend>
      <div className="gallery-edit">
        {value.map((url) => (
          <figure key={url} className={featured === url ? 'is-featured' : ''}>
            <img src={url} alt="" />
            <button type="button" className="gallery-edit__star" aria-pressed={featured === url} aria-label="Use on my Community card" onClick={() => onFeature(url)}>★</button>
            <button type="button" className="gallery-edit__x" aria-label="Remove photo" onClick={() => remove(url)}>×</button>
            {featured === url && <figcaption>On your card</figcaption>}
          </figure>
        ))}
        {value.length < max && (
          <label className="gallery-edit__add">
            <span>{busy ? 'Uploading…' : '+ Add photos'}</span>
            <input type="file" accept="image/*" multiple hidden onChange={add} disabled={busy} />
          </label>
        )}
      </div>
      {err && <p className="form-error">{err}</p>}
    </fieldset>
  );
}
