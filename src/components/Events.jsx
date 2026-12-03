import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { cancelMyBooking, getMyEventBooking, joinEvent } from '../lib/api';
import { dayNum, formatDate, formatPrice, formatTime, initials } from '../lib/format';
import { IconCalendar, IconPin } from './Icons';

export const isFree = (e) => !e?.price || Number(e.price) <= 0;
export const eventHref = (e, token) => `/events/${e.slug}${token ? `?invite=${token}` : ''}`;
export const eventWhen = (e) => (e?.starts_at
  ? `${formatDate(e.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}, ${formatTime(e.starts_at)}${e.ends_at ? `–${formatTime(e.ends_at)}` : ''}`
  : 'Date to be confirmed');

// Who posted it: a round face is a person (host), a square logo is a place (venue)
export function EventByline({ event, small = false }) {
  const size = small ? 36 : 48;
  if (event.posted_by === 'organizer' && event.organizer) {
    const o = event.organizer;
    return (
      <div className="ev-by">
        {o.logo_url ? <img className="ev-by__logo" src={o.logo_url} alt="" width={size} height={size} /> : <span className="ev-by__logo ev-by__logo--blank" style={{ width: size, height: size }}>{initials(o.name)}</span>}
        <span><b>By {o.name}</b><span className="ev-badge ev-badge--venue">Venue</span></span>
      </div>
    );
  }
  if (event.posted_by === 'zaniheza') {
    return (
      <div className="ev-by">
        <span className="ev-by__logo ev-by__logo--z" style={{ width: size, height: size }}>Z</span>
        <span><b>A ZaNiheza event</b><span className="ev-badge">ZaNiheza</span></span>
      </div>
    );
  }
  const h = event.host;
  return (
    <div className="ev-by">
      {h?.photo_url ? <img className="ev-by__face" src={h.photo_url} alt="" width={size} height={size} /> : <span className="ev-by__face ev-by__face--blank" style={{ width: size, height: size }}>{initials(h?.name || 'Host')}</span>}
      <span><b>Hosted by {h?.slug ? <Link to={`/hosts/${h.slug}`}>{h.name}</Link> : (h?.name || 'a ZaNiheza host')}</b><span className="ev-badge ev-badge--host">Verified host</span></span>
    </div>
  );
}

export function EventCard({ event, token }) {
  const free = isFree(event);
  const left = event.capacity ? Math.max(0, event.capacity - (event.going_count || 0)) : null;
  return (
    <article className="ev-card">
      <Link to={eventHref(event, token)} className="ev-card__img" aria-hidden="true" tabIndex={-1}>
        {event.cover_image ? <img src={event.cover_image} alt="" loading="lazy" /> : <span className="ev-card__date"><b>{dayNum(event.starts_at)}</b>{formatDate(event.starts_at, { month: 'short' })}</span>}
      </Link>
      <div className="ev-card__body">
        <span className="ev-card__kicker">{event.posted_by === 'organizer' ? 'Venue event' : 'Event'} · {free ? 'Free' : formatPrice(event.price, event.currency)}</span>
        <h3><Link to={eventHref(event, token)}>{event.title}</Link></h3>
        <p className="ev-card__meta"><IconCalendar />{eventWhen(event)}{event.place || event.town ? <> · <IconPin />{event.place || event.town}</> : null}</p>
        <div className="ev-card__foot">
          <EventByline event={event} small />
          <span className="small">{event.going_count || 0} going{left !== null ? ` · ${left} left` : ''}</span>
        </div>
        <Link className="btn btn--amber btn--small" to={eventHref(event, token)}>{free ? 'I’m in' : 'Request to book'}</Link>
      </div>
    </article>
  );
}

const STATUS_TEXT = {
  going: 'You’re in. See you there!',
  requested: 'Request sent. We’ll confirm your place and how to pay.',
  confirmed: 'Confirmed. We’ll send you how to pay.',
  paid: 'Paid. You’re all set.',
};

// "I'm in" for free events; "Request to book" for paid ones (payments are arranged by the team for now)
export function EventJoin({ event, token }) {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const [mine, setMine] = useState(null);
  const [people, setPeople] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const free = isFree(event);
  const started = event.starts_at && new Date(event.starts_at) < new Date();
  const left = event.capacity ? Math.max(0, event.capacity - (event.going_count || 0)) : 10;

  useEffect(() => {
    if (!user) return;
    getMyEventBooking(event.id, user.id).then(setMine).catch(() => setMine(null));
  }, [user, event.id]);

  async function join() {
    setBusy(true); setError('');
    try {
      await joinEvent(event.id, people, token || null);
      setMine(await getMyEventBooking(event.id, user.id));
    } catch (e) { setError(e.message || 'Please try again.'); }
    setBusy(false);
  }
  async function cancel() {
    setBusy(true); setError('');
    try { await cancelMyBooking(mine.id); setMine(null); } catch (e) { setError(e.message || 'Please try again.'); }
    setBusy(false);
  }

  if (event.status === 'cancelled') return <p className="note">This event was cancelled.</p>;
  if (started) return <button className="btn btn--navy btn--block" disabled>This event has started</button>;
  if (mine) {
    return (
      <div className="stack" style={{ gap: '.6rem' }}>
        <p className="ev-done" role="status">{STATUS_TEXT[mine.status] || mine.status}</p>
        {mine.status !== 'paid' && <button type="button" className="btn btn--outline btn--block" onClick={cancel} disabled={busy}>{free ? 'I can’t make it' : 'Cancel my request'}</button>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    );
  }
  if (left === 0) return <button className="btn btn--navy btn--block" disabled>Full</button>;
  const max = Math.max(1, Math.min(left, 10));
  return (
    <div className="stack" style={{ gap: '.8rem' }}>
      <div className="seat-row">
        <span className="label" id={`ppl-${event.id}`}>People</span>
        <div className="seat-picker" role="group" aria-labelledby={`ppl-${event.id}`}>
          <button type="button" aria-label="One fewer" onClick={() => setPeople((n) => Math.max(1, n - 1))}>−</button>
          <output aria-live="polite">{people}</output>
          <button type="button" aria-label="One more" onClick={() => setPeople((n) => Math.min(max, n + 1))}>+</button>
        </div>
      </div>
      {!free && <div className="total-row"><span>Total</span><b>{formatPrice(Number(event.price) * people, event.currency)}</b></div>}
      {user
        ? <button type="button" className="btn btn--amber btn--block" onClick={join} disabled={busy}>{busy ? 'One moment…' : free ? 'I’m in' : 'Request to book'}</button>
        : <Link className="btn btn--amber btn--block" to={`/join?next=${encodeURIComponent(pathname + search)}`}>Join free to {free ? 'say I’m in' : 'request a place'}</Link>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="small muted" style={{ margin: 0 }}>{free ? 'Free. Tap “I can’t make it” anytime if plans change.' : 'No payment now. We confirm your place, then send you how to pay.'}</p>
    </div>
  );
}
