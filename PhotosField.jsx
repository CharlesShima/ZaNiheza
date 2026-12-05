import { useState } from 'react';
import { uploadImage } from '../lib/supabase';
import { BLUR_WARN, DARK_WARN, analyse } from './PhotoField';

// 1 to 4 photos for a Trip or an event, in the order they were added. The first one is the cover.
// Photos are never declined for looks (posters can be dark on purpose); we only flag blurry or dark ones.
export const MAX_PHOTOS = 4;

export default function PhotosField({ value = [], onChange, userId, label = 'Photos', required = true, error }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [notes, setNotes] = useState([]);
  const full = value.length >= MAX_PHOTOS;

  async function add(e) {
    const picked = [...(e.target.files || [])];
    e.target.value = '';
    if (!picked.length) return;
    setMsg(''); setNotes([]);
    const room = MAX_PHOTOS - value.length;
    if (picked.length > room) setMsg(`You can add up to ${MAX_PHOTOS} photos${room < MAX_PHOTOS ? `, so we kept the first ${room}` : ''}.`);
    const files = picked.slice(0, room);
    setBusy(true);
    const urls = []; const flags = [];
    for (const f of files) {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { flags.push(`${f.name}: please use a JPG or PNG (on iPhone, a screenshot of the photo works).`); continue; }
      if (f.size > 15 * 1024 * 1024) { flags.push(`${f.name}: over 15 MB, please choose a smaller photo.`); continue; }
      try {
        const a = await analyse(f).catch(() => null);
        if (a && a.blur < BLUR_WARN) flags.push(`${f.name} looks a bit blurry.`);
        if (a && a.brightness < DARK_WARN) flags.push(`${f.name} is quite dark.`);
        urls.push(await uploadImage(f, `members/${userId}`));
      } catch (x) { flags.push(`${f.name}: upload failed (${x.message}).`); }
    }
    onChange([...value, ...urls].slice(0, MAX_PHOTOS));
    setNotes(flags);
    setBusy(false);
  }
  const remove = (url) => { onChange(value.filter((u) => u !== url)); setMsg(''); };
  const first = (url) => onChange([url, ...value.filter((u) => u !== url)]);

  return (
    <fieldset className="photos-field">
      <legend>{label} <span className="hint">({required ? 'at least 1, ' : ''}up to {MAX_PHOTOS}. Real photos of the place or activity. The first is the cover.)</span></legend>
      <div className="gallery-edit">
        {value.map((url, i) => (
          <figure key={url} className={i === 0 ? 'is-featured' : ''}>
            <img src={url} alt={`Photo ${i + 1}`} />
            {i > 0 && <button type="button" className="gallery-edit__star" aria-label={`Make photo ${i + 1} the cover`} onClick={() => first(url)}>★</button>}
            <button type="button" className="gallery-edit__x" aria-label={`Remove photo ${i + 1}`} onClick={() => remove(url)}>×</button>
            {i === 0 && <figcaption>Cover</figcaption>}
          </figure>
        ))}
        {!full && (
          <label className="gallery-edit__add">
            <span>{busy ? 'Uploading…' : value.length ? '+ Add more' : '+ Add photos'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={add} disabled={busy} />
          </label>
        )}
      </div>
      {full && <p className="small muted" style={{ margin: 0 }}>That’s {MAX_PHOTOS} photos, the most you can add. Remove one to change it.</p>}
      {msg && <p className="note" style={{ margin: 0 }}>{msg}</p>}
      {notes.map((n) => <p key={n} className="small muted" style={{ margin: 0 }}>{n} You can keep it or replace it.</p>)}
      {error && <p className="form-error" role="alert">{error}</p>}
    </fieldset>
  );
}
