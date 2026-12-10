import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PhotosField from './PhotosField';
import { createEvent, offerGroup, searchEvents } from '../lib/api';
import { useAuth } from '../lib/auth';
import { TOWNS } from '../lib/content';
import { formatDate, fromKigali } from '../lib/format';
import { supabase } from '../lib/supabase';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
export const inviteUrl = (e) => `${SITE}/events/${e.slug}${e.visibility === 'link' ? `?invite=${e.link_token}` : ''}`;

export function CopyLink({ url, label = 'Copy invite link' }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* blocked */ }
  }
  return <button type="button" className="btn btn--outline btn--small" onClick={copy}>{done ? 'Link copied' : label}</button>;
}

const BLANK = {
  title: '', date: '', start: '', end: '', town: 'Kigali', place: '', capacity: '', paid: false, price: '', currency: 'USD', visibility: 'public',
  description: '', photos: [], share_to_feed: true, runner_type: 'own', runner_name: '', partner_id: '', ticket_url: '', meet_point: '', meet_time: '',
  group_paid: false, group_price: '', group_size: 6,
};
const SOCIAL = /(instagram\.com|instagr\.am|tiktok\.com|facebook\.com|fb\.me|x\.com|twitter\.com)\//i;

// One event form for hosts and organizers. `poster` = { posted_by, host_id } or { posted_by, organizer_id }.
// `verified` decides what we promise: link-only events from verified people go live at once.
export const CURRENCIES = ['RWF', 'USD', 'EUR', 'GBP'];

export default function EventForm({ poster, verified, defaultTown, defaultCurrency = 'USD', maxCapacity = 500, onCreated }) {
  const { user } = useAuth();
  const [v, setV] = useState({ ...BLANK, currency: defaultCurrency, town: defaultTown && TOWNS.includes(defaultTown) ? defaultTown : 'Kigali' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [made, setMade] = useState(null);
  // The same event is already listed (same name, same day, same town): send them to it instead
  const [dupe, setDupe] = useState(null);
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  const ev = (k) => (e) => set(k)(e.target.value);
  const link = v.visibility === 'link';
  const venue = poster.posted_by === 'organizer';
  const outside = v.runner_type === 'outside';
  const [partners, setPartners] = useState([]);
  // One event, one page: hosts first check whether it's already listed
  const [checked, setChecked] = useState(venue);
  const [find, setFind] = useState('');
  const [found, setFound] = useState(null);
  useEffect(() => {
    if (checked || find.trim().length < 3) { setFound(null); return undefined; }
    const t = setTimeout(() => searchEvents(find).then(setFound).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [find, checked]);
  useEffect(() => {
    if (venue) return;
    supabase.from('partners').select('id, name').eq('is_active', true).order('name').then(({ data }) => setPartners(data || []));
  }, [venue]);

  async function submit(e) {
    e.preventDefault();
    if (!v.date || !v.start) { setMsg('Choose a date and start time.'); return; }
    if (!v.photos.length) { setMsg('Add at least 1 photo or the event poster.'); return; }
    if (new Date(fromKigali(`${v.date}T${v.start}`)) < new Date()) { setMsg('The start is in the past. Check the date and the AM/PM.'); return; }
    if (v.end && v.end <= v.start && !(v.end < '06:00' && v.start >= '17:00')) { setMsg('The end time must be after the start time. Check the AM/PM.'); return; }
    if (outside && !v.runner_name.trim()) { setMsg('Add who runs this event, e.g. City of Kigali.'); return; }
    if (outside && poster.posted_by === 'host' && !v.meet_point.trim()) { setMsg('Add where your group meets.'); return; }
    if (outside && v.group_paid && !(Number(v.group_price) > 0)) { setMsg('Add your price per person, or choose Free.'); return; }
    if (v.runner_type === 'partner' && !v.partner_id) { setMsg('Choose the partner who runs this event.'); return; }
    if (SOCIAL.test(v.description) || SOCIAL.test(v.ticket_url)) { setMsg('Please don’t link to social media posts. Credit the organizer in plain words (e.g. “Poster by @name”); the only link allowed is their own ticket page.'); return; }
    if (busy) return;
    setBusy(true); setMsg('');
    try {
      // Times are Kigali time, wherever the person typing is
      const starts = new Date(fromKigali(`${v.date}T${v.start}`));
      let ends = v.end ? new Date(fromKigali(`${v.date}T${v.end}`)) : null;
      // A night out that ends after midnight (e.g. 22:00 to 02:00) ends the next day
      if (ends && ends <= starts && v.end < '06:00' && v.start >= '17:00') ends = new Date(ends.getTime() + 864e5);
      const meet = v.meet_time ? fromKigali(`${v.date}T${v.meet_time}`) : null;
      const row = await createEvent({
        ...poster, created_by: user.id, title: v.title.trim(), description: v.description.trim() || null,
        starts_at: starts.toISOString(), ends_at: ends && ends > starts ? ends.toISOString() : null,
        town: v.town, place: v.place.trim() || null,
        // Someone else's public event: a headcount, never seats or payment
        capacity: outside || !v.capacity ? null : Math.min(maxCapacity, Math.max(1, Number(v.capacity))),
        price: !outside && v.paid ? Math.max(0, Number(v.price) || 0) : 0, currency: v.currency, visibility: v.visibility,
        cover_image: v.photos[0], gallery: v.photos.slice(1), share_to_feed: v.share_to_feed,
        runner_type: venue ? 'own' : v.runner_type, runner_name: outside ? v.runner_name.trim() : null,
        partner_id: v.runner_type === 'partner' ? v.partner_id : null,
        ticket_url: outside && v.ticket_url.trim() ? v.ticket_url.trim() : null,
        meet_point: v.meet_point.trim() || null, meet_at: meet,
      });
      // A host sharing someone else's event leads a group to it (free, or paid for their time)
      if (outside && poster.posted_by === 'host' && poster.host_id) {
        await offerGroup({
          event_id: row.id, host_id: poster.host_id, price: v.group_paid ? Math.max(0, Number(v.group_price) || 0) : 0, currency: v.currency,
          max_group: Math.min(15, Math.max(1, Number(v.group_size) || 6)), meeting_point: v.meet_point.trim() || v.place.trim() || 'To be confirmed',
          meets_at: meet, status: 'active',
        }).catch(() => {});
      }
      setMade(row); setV({ ...BLANK, currency: v.currency, town: v.town }); onCreated?.(row);
      window.scrollTo(0, 0);
    } catch (err) {
      const twin = /already_listed:([\w-]+)/.exec(err.message || '');
      if (twin) setDupe(twin[1]); else setMsg(`Not saved: ${err.message}`);
    }
    setBusy(false);
  }

  if (dupe) {
    return (
      <div className="card stack">
        <h2 className="h3" style={{ margin: 0 }}>This event is already on ZaNiheza</h2>
        <p className="muted" style={{ margin: 0 }}>Someone listed it first, so there’s one page for everyone. {poster.posted_by === 'host' ? 'You can take travelers to it as a Go together group: your name, your meeting point, your price.' : 'If it’s yours, email muraho@zaniheza.com and we’ll move it to your account.'}</p>
        <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
          <Link className="btn btn--amber btn--small" to={`/events/${dupe}${poster.posted_by === 'host' ? '#go-together' : ''}`}>{poster.posted_by === 'host' ? 'Take travelers to it' : 'See the event'}</Link>
          <button type="button" className="btn btn--text" onClick={() => setDupe(null)}>It’s a different event</button>
        </div>
      </div>
    );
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

  if (!checked) {
    return (
      <div className="card stack form">
        <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Is it already on ZaNiheza?</h2>
        <p className="muted" style={{ margin: 0 }}>Going to a concert, a market or CarFree Day? If it’s already listed, take travelers from its page instead of posting it again.</p>
        <label className="sr-only" htmlFor="ev-find">Event name</label>
        <input id="ev-find" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Type the event name, e.g. CarFree" autoFocus />
        {found && (found.length ? (
          <ul className="data-list">
            {found.map((e) => (
              <li key={e.id}>
                <span><strong>{e.title}</strong><br /><span className="small">{formatDate(e.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })} · {e.place || e.town}</span></span>
                <Link className="btn btn--amber btn--small" to={`/events/${e.slug}`}>Take travelers</Link>
              </li>
            ))}
          </ul>
        ) : <p className="small muted" style={{ margin: 0 }}>Nothing with that name yet.</p>)}
        <button type="button" className="btn btn--outline" style={{ justifySelf: 'start' }} onClick={() => setChecked(true)}>It’s not listed: create a new event</button>
      </div>
    );
  }

  return (
    <form className="form card" onSubmit={submit}>
      <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Create an event</h2>
      {!venue && (
        <fieldset>
          <legend>Who runs this event?</legend>
          <div className="choice-row choice-row--3">
            <label className={`choice${v.runner_type === 'own' ? ' is-on' : ''}`}><input type="radio" name="runner" checked={v.runner_type === 'own'} onChange={() => set('runner_type')('own')} /><b>I do</b><span>You (or ZaNiheza) run it.</span></label>
            <label className={`choice${outside ? ' is-on' : ''}`}><input type="radio" name="runner" checked={outside} onChange={() => set('runner_type')('outside')} /><b>Someone else</b><span>e.g. the City of Kigali. Free to join; a headcount, not a booking.</span></label>
            {partners.length > 0 && <label className={`choice${v.runner_type === 'partner' ? ' is-on' : ''}`}><input type="radio" name="runner" checked={v.runner_type === 'partner'} onChange={() => set('runner_type')('partner')} /><b>A ZaNiheza partner</b><span>Choose them from our partner list.</span></label>}
          </div>
          {outside && (
            <div className="form-grid" style={{ marginTop: '.75rem' }}>
              <label>Who runs it<input value={v.runner_name} onChange={ev('runner_name')} placeholder="e.g. City of Kigali" /></label>
              <label>Their ticket page <span className="hint">(only if the event itself is paid)</span><input type="url" value={v.ticket_url} onChange={ev('ticket_url')} placeholder="https://" /></label>
              {poster.posted_by === 'host' && (
                <fieldset className="span-2">
                  <legend>Your group</legend>
                  <div className="choice-row">
                    <label className={`choice${!v.group_paid ? ' is-on' : ''}`}><input type="radio" name="gpaid" checked={!v.group_paid} onChange={() => set('group_paid')(false)} /><b>Free</b><span>Come hang out with me.</span></label>
                    <label className={`choice${v.group_paid ? ' is-on' : ''}`}><input type="radio" name="gpaid" checked={v.group_paid} onChange={() => set('group_paid')(true)} /><b>Paid for my time</b><span>I meet the group, show them around and get them home.</span></label>
                  </div>
                  <div className="form-grid" style={{ marginTop: '.6rem' }}>
                    {v.group_paid && <label>Price per person<input type="number" min="1" value={v.group_price} onChange={ev('group_price')} /></label>}
                    {v.group_paid && <label>Currency<select value={v.currency} onChange={ev('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>}
                    <label>Group size <span className="hint">(max 15)</span><input type="number" min="1" max="15" value={v.group_size} onChange={ev('group_size')} /></label>
                  </div>
                </fieldset>
              )}
              <p className="note span-2" style={{ margin: 0 }}>ZaNiheza never sells someone else’s event. {poster.posted_by === 'host' ? 'Travelers book a place in your group on ZaNiheza (paid groups go live once we approve your price); the event’s own ticket, if any, stays with the organizer. Add your meeting point below.' : 'Hosts can offer to take travelers from the event page.'}</p>
            </div>
          )}
          {v.runner_type === 'partner' && (
            <label style={{ marginTop: '.75rem' }}>Partner<select value={v.partner_id} onChange={ev('partner_id')}><option value="">Choose a partner</option>{partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          )}
        </fieldset>
      )}
      <div className="form-grid">
        <label className="span-2">Event title<input required maxLength={120} value={v.title} onChange={ev('title')} placeholder="e.g. Kimironko coffee morning" /></label>
        <label>Date<input type="date" required value={v.date} onChange={ev('date')} min={new Date().toISOString().slice(0, 10)} /></label>
        <label>Starts <span className="hint">(Kigali time)</span><input type="time" required value={v.start} onChange={ev('start')} /></label>
        <label>Ends <span className="hint">(optional)</span><input type="time" value={v.end} onChange={ev('end')} /></label>
        {!outside && <label>Max people <span className="hint">(optional)</span><input type="number" min="1" max={maxCapacity} value={v.capacity} onChange={ev('capacity')} /></label>}
        <label>Town<select value={v.town} onChange={ev('town')}>{TOWNS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Where it happens<input value={v.place} onChange={ev('place')} placeholder="e.g. KCC – Kigali Heights" /></label>
        <label>Meeting point <span className="hint">(where your group meets)</span><input value={v.meet_point} onChange={ev('meet_point')} placeholder="e.g. KCC main gate" /></label>
        <label>Meeting time <span className="hint">(Kigali time)</span><input type="time" value={v.meet_time} onChange={ev('meet_time')} /></label>
      </div>
      {!outside && <fieldset>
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
      </fieldset>}
      <fieldset>
        <legend>Who can see it?</legend>
        <div className="choice-row">
          <label className={`choice${!link ? ' is-on' : ''}`}><input type="radio" name="vis" checked={!link} onChange={() => set('visibility')('public')} /><b>Public</b><span>In the Feed, on your page and in search, once ZaNiheza approves it.</span></label>
          <label className={`choice${link ? ' is-on' : ''}`}><input type="radio" name="vis" checked={link} onChange={() => set('visibility')('link')} /><b>Only people with the link</b><span>Hidden from the Feed and search. {verified ? 'Your invite link works straight away.' : 'Your link works once you’re verified.'}</span></label>
        </div>
      </fieldset>
      <label>About it<textarea value={v.description} onChange={ev('description')} placeholder={outside ? 'What it is, and credit in plain words, e.g. “Organized by the City of Kigali. Poster by @gen_zcomedy_show.” No links to social posts.' : 'What you’ll do, and who it’s for'} /></label>
      <PhotosField value={v.photos} onChange={set('photos')} userId={user.id} label="Photos or poster" />
      {!link && <label className="check"><input type="checkbox" checked={v.share_to_feed} onChange={(e) => set('share_to_feed')(e.target.checked)} /> Share to the Feed once it’s live</label>}
      {msg && <p className="form-error" role="alert">{msg}</p>}
      <button className="btn btn--amber" disabled={busy}>{busy ? 'Saving…' : link && verified ? 'Create and get my link' : verified ? 'Send for review' : 'Save draft'}</button>
    </form>
  );
}
