import { useState } from 'react';
import { Link } from 'react-router-dom';
import PhotoField from './PhotoField';
import { createEvent } from '../lib/api';
import { useAuth } from '../lib/auth';
import { TOWNS } from '../lib/content';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
export const inviteUrl = (e) => `${SITE}/events/${e.slug}${e.visibility === 'link' ? `?invite=${e.link_token}` : ''}`;

export function CopyLink({ url, label = 'Copy invite link' }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* blocked */ }
  }
  return <button type="button" className="btn btn--outline btn--small" onClick={copy}>{done ? 'Link copied' : label}</button>;
}

const BLANK = { title: '', date: '', start: '', end: '', town: 'Kigali', place: '', capacity: '', paid: false, price: '', currency: 'USD', visibility: 'public', description: '', cover_image: '', share_to_feed: true };

// One event form for hosts and organizers. `poster` = { posted_by, host_id } or { posted_by, organizer_id }.
// `verified` decides what we promise: link-only events from verified people go live at once.
export const CURRENCIES = ['RWF', 'USD', 'EUR', 'GBP'];

export default function EventForm({ poster, verified, defaultTown, defaultCurrency = 'USD', maxCapacity = 500, onCreated }) {
  const { user } = useAuth();
  const [v, setV] = useState({ ...BLANK, currency: defaultCurrency, town: defaultTown && TOWNS.includes(defaultTown) ? defaultTown : 'Kigali' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [made, setMade] = useState(null);
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  const ev = (k) => (e) => set(k)(e.target.value);
  const link = v.visibility === 'link';

  async function submit(e) {
    e.preventDefault();
    if (!v.date || !v.start) { setMsg('Choose a date and start time.'); return; }
    setBusy(true); setMsg('');
    try {
      const starts = new Date(`${v.date}T${v.start}`);
      const ends = v.end ? new Date(`${v.date}T${v.end}`) : null;
      const row = await createEvent({
        ...poster, created_by: user.id, title: v.title.trim(), description: v.description.trim() || null,
        starts_at: starts.toISOString(), ends_at: ends && ends > starts ? ends.toISOString() : null,
        town: v.town, place: v.place.trim() || null, capacity: v.capacity ? Math.min(maxCapacity, Math.max(1, Number(v.capacity))) : null,
        price: v.paid ? Math.max(0, Number(v.price) || 0) : 0, currency: v.currency, visibility: v.visibility,
        cover_image: v.cover_image || null, share_to_feed: v.share_to_feed,
      });
      setMade(row); setV({ ...BLANK, currency: v.currency, town: v.town }); onCreated?.(row);
    } catch (err) { setMsg(`Not saved: ${err.message}`); }
    setBusy(false);
  }

  if (made) {
    const live = made.status === 'approved';
    return (
      <div className="card stack">
        <h2 className="h3" style={{ margin: 0 }}>{live ? 'Your event is live' : made.status === 'draft' ? 'Saved as a draft' : 'Sent for review'}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {live && made.visibility === 'link' && 'Share your invite link. Anyone with it can see the event and join.'}
          {live && made.visibility === 'public' && 'It’s in the Feed and on your page.'}
          {made.status === 'pending' && 'ZaNiheza checks public events before they appear in the Feed. You’ll see it go live in your events list.'}
          {made.status === 'draft' && 'It goes live once your verification is complete.'}
        </p>
        <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
          {live && <CopyLink url={inviteUrl(made)} label={made.visibility === 'link' ? 'Copy invite link' : 'Copy event link'} />}
          {live && <Link className="btn btn--navy btn--small" to={`/events/${made.slug}${made.visibility === 'link' ? `?invite=${made.link_token}` : ''}`}>Open event</Link>}
          <button type="button" className="btn btn--text" onClick={() => setMade(null)}>Create another</button>
        </div>
      </div>
    );
  }

  return (
    <form className="form card" onSubmit={submit}>
      <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Create an event</h2>
      <div className="form-grid">
        <label className="span-2">Event title<input required maxLength={120} value={v.title} onChange={ev('title')} placeholder="e.g. Kimironko coffee morning" /></label>
        <label>Date<input type="date" required value={v.date} onChange={ev('date')} min={new Date().toISOString().slice(0, 10)} /></label>
        <label>Starts<input type="time" required value={v.start} onChange={ev('start')} /></label>
        <label>Ends <span className="hint">(optional)</span><input type="time" value={v.end} onChange={ev('end')} /></label>
        <label>Max people <span className="hint">(optional)</span><input type="number" min="1" max={maxCapacity} value={v.capacity} onChange={ev('capacity')} /></label>
        <label>Town<select value={v.town} onChange={ev('town')}>{TOWNS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Place<input value={v.place} onChange={ev('place')} placeholder="Café, venue or meeting point" /></label>
      </div>
      <fieldset>
        <legend>Free or paid?</legend>
        <div className="choice-row">
          <label className={`choice${!v.paid ? ' is-on' : ''}`}><input type="radio" name="paid" checked={!v.paid} onChange={() => set('paid')(false)} /><b>Free</b><span>Travelers tap “I’m in”.</span></label>
          <label className={`choice${v.paid ? ' is-on' : ''}`}><input type="radio" name="paid" checked={v.paid} onChange={() => set('paid')(true)} /><b>Paid</b><span>Travelers request a place; we confirm and collect payment.</span></label>
        </div>
        {v.paid && (
          <div className="form-grid" style={{ marginTop: '.75rem' }}>
            <label>Price per person<input type="number" min="1" required value={v.price} onChange={ev('price')} /></label>
            <label>Currency<select value={v.currency} onChange={ev('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend>Who can see it?</legend>
        <div className="choice-row">
          <label className={`choice${!link ? ' is-on' : ''}`}><input type="radio" name="vis" checked={!link} onChange={() => set('visibility')('public')} /><b>Public</b><span>In the Feed, on your page and in search, once ZaNiheza approves it.</span></label>
          <label className={`choice${link ? ' is-on' : ''}`}><input type="radio" name="vis" checked={link} onChange={() => set('visibility')('link')} /><b>Only people with the link</b><span>Hidden from the Feed and search. {verified ? 'Your invite link works straight away.' : 'Your link works once you’re verified.'}</span></label>
        </div>
      </fieldset>
      <label>About it<textarea value={v.description} onChange={ev('description')} placeholder="What you’ll do, and who it’s for" /></label>
      <PhotoField label="Photo (optional)" value={v.cover_image} onChange={set('cover_image')} userId={user.id} round={false} />
      {!link && <label className="check"><input type="checkbox" checked={v.share_to_feed} onChange={(e) => set('share_to_feed')(e.target.checked)} /> Share to the Feed once it’s live</label>}
      {msg && <p className="form-error" role="alert">{msg}</p>}
      <button className="btn btn--amber" disabled={busy}>{busy ? 'Saving…' : link && verified ? 'Create and get my link' : verified ? 'Send for review' : 'Save draft'}</button>
    </form>
  );
}
