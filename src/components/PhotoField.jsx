import { useEffect, useState } from 'react';
import { uploadImage } from '../lib/supabase';
import { Avatar } from './Common';

// Checked in the browser before anything is uploaded.
// Blur = variance of the Laplacian on the photo scaled to 512 px. Measured on the site's own photos:
// sharp photos scored 396-2801, slightly soft copies 62-114, clearly blurry copies 6-9.
// So: decline only clearly blurry photos, and ask "are you sure?" for soft ones.
const BLUR_DECLINE = 25;
export const BLUR_WARN = 90;
// Brightness 0-255. A real night-event photo on the site measured 54, so only very dark photos are declined.
const DARK_DECLINE = 25;
export const DARK_WARN = 45;
const MAX_ORIGINAL_MB = 15; // phone photos are often 3-8 MB; we shrink them before upload (always well under 5 MB)
const KINDS = {
  person: { minW: 800, minH: 800, hardW: 300, hardH: 300, label: '800 × 800', soft: true },
  cover: { minW: 1600, minH: 900, hardW: 400, hardH: 225, label: '1600 × 900', soft: true },
};

export async function analyse(file) {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  const s = Math.min(1, 512 / Math.max(width, height));
  const w = Math.max(3, Math.round(width * s));
  const h = Math.max(3, Math.round(height * s));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  let sum = 0; let bright = 0;
  for (let i = 0; i < w * h; i += 1) { g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; sum += g[i]; if (g[i] > 245) bright += 1; }
  let n = 0; let mean = 0; let m2 = 0;
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const i = y * w + x;
      const lap = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
      n += 1; const d = lap - mean; mean += d / n; m2 += d * (lap - mean);
    }
  }
  return { width, height, blur: m2 / Math.max(1, n), brightness: sum / (w * h), glare: bright / Math.max(1, w * h) };
}

async function sha256(file) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

// `kind`: 'person' (profile and host photos: 800 × 800 minimum, clear and bright) or 'cover' (event/Trip photos).
// onChange(url, { hash }) — the hash lets the database spot the same photo used by two accounts.
export default function PhotoField({ label, value, onChange, userId, round = true, kind = round ? 'person' : 'cover', variant = 'default', actionLabel, sizeHint, avatarName = '?' }) {
  const rules = KINDS[kind] || KINDS.person;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [check, setCheck] = useState(null); // { file, preview, warnings[] }
  useEffect(() => () => { if (check?.preview) URL.revokeObjectURL(check.preview); }, [check]);

  async function pick(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErr(''); setCheck(null);
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setErr('Please use a JPG or PNG photo. (On iPhone, choose “Most Compatible” in Settings > Camera > Formats, or take a screenshot of the photo.)'); return; }
    if (f.size > MAX_ORIGINAL_MB * 1024 * 1024) { setErr(`This file is over ${MAX_ORIGINAL_MB} MB. Please choose a smaller photo.`); return; }
    let a;
    try { a = await analyse(f); } catch { setErr('We couldn’t open this photo. Please try a JPG or PNG.'); return; }
    const small = a.width < rules.minW || a.height < rules.minH;
    const tiny = a.width < (rules.hardW || 300) || a.height < (rules.hardH || 300);
    if (tiny) { setErr(`This photo is too small to show clearly (${a.width} × ${a.height}). Please choose one at least ${rules.hardW || 300} × ${rules.hardH || 300} pixels. ${rules.label} is recommended.`); return; }
    // Good-photo standard without discouraging people: warn and let them
    // retake or use it anyway. Google/profile photos around 554 × 554 work.
    const warnings = [];
    if (small) warnings.push(kind === 'person'
      ? `This photo is ${a.width} × ${a.height}. ${rules.label} is recommended for the sharpest card, but this can work. Check the round preview: if your face is clear, use it.`
      : `This cover is ${a.width} × ${a.height}. ${rules.label} landscape is recommended; smaller covers may look soft across the top of your page.`);
    if (a.blur < BLUR_WARN) warnings.push('This photo looks a bit blurry. Retake in good light if you can, or use it anyway.');
    if (a.brightness < DARK_WARN) warnings.push('This photo is quite dark. Retake in brighter light if you can, or use it anyway.');
    if (a.glare > 0.18) warnings.push('This photo has bright glare. Check your face is easy to see, or retake it.');
    setCheck({ file: f, preview: URL.createObjectURL(f), warnings });
  }

  async function use() {
    if (!check) return;
    setBusy(true); setErr('');
    try {
      const [url, hash] = await Promise.all([uploadImage(check.file, `members/${userId}`), sha256(check.file)]);
      onChange(url, { hash });
      setCheck(null);
    } catch (x) { setErr(`Upload failed: ${x.message}`); }
    setBusy(false);
  }

  const action = actionLabel || (value ? 'Change photo' : 'Upload a photo');
  return (
    <div className={`label photo-field photo-field--${variant}`}>
      <span className="photo-field__label">{label}{sizeHint && <span className="hint photo-field__size">{sizeHint}</span>}</span>
      {variant === 'default' && kind === 'person' && !value && !check && <span className="hint photo-rule">A clear, bright photo of you, ideally doing something you love. Not blurry, not a close-up passport-style headshot, 800 × 800 pixels is recommended. A clear smaller photo, about 400 × 400 or bigger, can still work.</span>}
      {check ? (
        <div className="photo-check">
          <div className="photo-check__preview">
            <img src={check.preview} alt="Preview of your photo" className={variant === 'banner' ? 'photo-check__img photo-check__img--banner' : kind === 'person' ? 'photo-check__img photo-check__img--round' : 'photo-check__img'} />
            <span className="small muted">{variant === 'banner' ? 'This is how your cover shows across the top of your page.' : kind === 'person' ? 'This is how it shows on your card.' : 'This is how it shows on the card.'}</span>
          </div>
          {check.warnings.map((w) => <p key={w} className="note" style={{ margin: 0 }}>{w}</p>)}
          <div className="photo-check__actions">
            <button type="button" className="btn btn--navy btn--small" disabled={busy} onClick={use}>{busy ? 'Uploading…' : check.warnings.length ? 'Keep it' : 'Use this photo'}</button>
            <label className="btn btn--outline btn--small" style={{ display: 'inline-flex' }}>
              {check.warnings.length ? 'Retake' : 'Choose another'}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} disabled={busy} />
            </label>
          </div>
        </div>
      ) : (
        variant === 'banner' ? (
          <div className="photo-banner">
            {value
              ? <img src={value} alt="Your cover photo" className="photo-banner__img" />
              : <div className="photo-banner__empty" aria-hidden="true"><strong>Cover photo</strong><span>A wide photo of you hosting, your town, or your people</span><span>1600 × 900 landscape works best</span></div>}
            <label className="btn btn--amber btn--small photo-banner__action">
              {action}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
            </label>
          </div>
        ) : variant === 'overlap' ? (
          <div className="photo-overlap">
            <Avatar src={value} name={avatarName} size="avatar--lg photo-overlap__avatar" />
            <label className="btn btn--outline btn--small photo-overlap__action">
              {action}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
            </label>
          </div>
        ) : (
          <div className="photo-input">
            {round ? <Avatar src={value} name={avatarName} size="avatar--lg" /> : value ? <img src={value} alt="" style={{ width: 160, borderRadius: 12 }} /> : null}
            <label className="btn btn--outline btn--small" style={{ display: 'inline-flex' }}>
              {action}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
            </label>
          </div>
        )
      )}
      {err && <span className="form-error" role="alert">{err}</span>}
    </div>
  );
}
