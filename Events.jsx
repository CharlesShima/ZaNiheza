import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { cancelMyBooking, getMyEventBooking, joinEvent } from '../lib/api';
import { dayNum, formatDate, formatPrice, formatTime, initials } from '../lib/format';
import { IconCalendar, IconPin } from './Icons';
import EventActions from './EventActions';
import { track, useSeen } from '../lib/track';

export const isFree = (e) => !e?.price || Number(e.price) <= 0;
export const eventHref = (e, token) => `/events/${e.slug}${token ? `?invite=${token}` : ''}`;
export const eventWhen = (e) => (e?.starts_at
  ? `${formatDate(e.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}, ${formatTime(e.starts_at)}${e.ends_at ? `–${formatTime(e.ends_at)}` : ''}`
  : 'Date to be confirmed');

// Who runs an event is not always who posted it: a host can share the City of Kigali's CarFree Day.
// 'outside' = a third party with no account; 'partner' = one of our partners; 'venue' = a registered venue
// running its own event; 'ours' = ZaNiheza or the host who posted it.
export function eventType(e) {
  if (e?.runner_type === 'outside') return 'outside';
  if (e?.runner_type === 'partner') return 'partner';
  if (e?.posted_by === 'organizer') return 'venue';
  return 'ours';
}
export function posterName(e) {
  if (e.posted_by === 'organizer') return e.organizer?.name || 'a venue';
  if (e.posted_by === 'host') return e.host?.name || 'a ZaNiheza host';
  return 'ZaNiheza team';
}
export function runnerName(e) {
  const t = eventType(e);
  if (t === 'outside') return e.runner_name || 'an outside organizer';
  if (t === 'partner') return e.partner?.name || 'a ZaNiheza partner';
  if (t === 'venue') return e.organizer?.name || 'the venue';
  return e.posted_by === 'host' ? e.host?.name || 'the host' : 'ZaNiheza';
}

// "Posted by" and "Runs it", always both, never merged into one label
export function EventByline({ event, small = false }) {
  const size = small ? 36 : 48;
  const e = event;
  let face;
  if (e.posted_by === 'organizer' && e.organizer) {
    const o = e.organizer;
    face = o.logo_url ? <img className="ev-by__logo" src={o.logo_url} alt="" width={size} height={size} /> : <span className="ev-by__logo ev-by__logo--blank" style={{ width: size, height: size }}>{initials(o.name)}</span>;
  } else if (e.posted_by === 'host' && e.host) {
    const h = e.host;
    face = h.photo_url ? <img className="ev-by__face" src={h.photo_url} alt="" width={size} height={size} /> : <span className="ev-by__face ev-by__face--blank" style={{ width: size, height: size }}>{initials(h.name || 'Host')}</span>;
  } else {
    face = <span className="ev-by__logo ev-by__logo--z" style={{ width: size, height: size }}>Z</span>;
  }
  const poster = e.posted_by === 'host' && e.host?.slug ? <Link to={`/hosts/${e.host.slug}`}>{posterName(e)}</Link> : posterName(e);
  const badge = e.posted_by === 'organizer' ? <span className="ev-badge ev-badge--venue">Venue</span> : e.posted_by === 'host' ? <span className="ev-badge ev-badge--host">Verified host</span> : null;
  return (
    <div className="ev-by">
      {face}
      <span>
        <span className="ev-by__line"><span className="ev-by__k">Posted by</span> <b>{poster}</b>{!small && badge}</span>
        <span className="ev-by__line"><span className="ev-by__k">Runs it</span> <b>{runnerName(e)}</b></span>
      </span>
    </div>
  );
}

export function EventCard({ event, token, groups = [], reactions, source, variant, post, postState }) {
  const feed = variant === 'feed';
  const free = isFree(event);
  const outside = eventType(event) === 'outside';
  const left = event.capacity && !outside ? Math.max(0, event.capacity - (event.going_count || 0)) : null;
  const seen = useSeen('event', event.id, source);
  return (
    <article className={feed ? 'ev-card ev-card--feed' : 'ev-card'} ref={seen}>
      <Link to={eventHref(event, token)} className="ev-card__img" aria-hidden="true" tabIndex={-1}>
        {event.cover_image && feed && <span className="ev-card__bg" style={{ backgroundImage: `url("${event.cover_image}")` }} />}
        {event.cover_image ? <img src={event.cover_image} alt="" loading="lazy" /> : <span className="ev-card__date"><b>{dayNum(event.starts_at)}</b>{formatDate(event.starts_at, { month: 'short' })}</span>}
      </Link>
      <div className="ev-card__body">
        <span className="ev-card__kicker">{event.is_featured && <span className="ev-feat">Featured</span>}{outside ? 'Shared event' : event.posted_by === 'organizer' ? 'Venue event' : 'Event'} · {free ? (event.ticket_url ? 'Tickets from organizer' : 'Free entry') : formatPrice(event.price, event.currency)}</span>
        <h3><Link to={eventHref(event, token)}>{event.title}</Link></h3>
        <p className="ev-card__meta"><IconCalendar />{eventWhen(event)}{event.place || event.town ? <> · <IconPin />{event.place || event.town}</> : null}</p>
        {(outside || feed) && <p className="ev-card__via small">By {runnerName(event)}{event.ticket_url ? <> · <a href={event.ticket_url} target="_blank" rel="noreferrer" onClick={() => track('ticket_click', 'event', event.id)}>tickets</a></> : null}</p>}
        {groups.length > 0 && !feed && (
          <p className="ev-card__groups">
            {groups.slice(0, 2).map((g) => <span key={g.id}>Go with <b>{g.host?.name?.split(' ')[0] || 'a host'}</b> · {Number(g.price) > 0 ? formatPrice(g.price, g.currency) : 'Free'}</span>)}
            {groups.length > 2 && <span>+{groups.length - 2} more</span>}
          </p>
        )}
        {!feed && (
          <div className="ev-card__foot">
            <EventByline event={event} small />
            {!outside && <span className="small">{event.going_count || 0} going{left !== null ? ` · ${left} left` : ''}</span>}
          </div>
        )}
        {feed && !outside && <span className="small muted">{event.going_count || 0} going{left !== null ? ` · ${left} places left` : ''}</span>}
        {(!reactions || !outside) && <Link className="btn btn--amber btn--small" to={eventHref(event, token)}>{event.status === 'cancelled' ? 'Cancelled' : 'See event'}</Link>}
        {reactions && <EventActions event={event} reactions={reactions} outside={outside} groups={groups} compact post={post} postState={postState} />}
      </div>
    </article>
  );
}

const STATUS_TEXT = {
  going: 'You’re in. See you there!',
  going_outside: 'You’re in the headcount. Just turn up: no ticket needed.',
  requested: 'Request sent. We’ll confirm your place and how to pay.',
  confirmed: 'Confirmed. We’ll send you how to pay.',
  paid: 'Paid. You’re all set.',
};

// "I'm in" for free events; "Request to book" for paid ones (payments are arranged by the team for now)
export function EventJoin({ event, token, means, onChange }) {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const [mine, setMine] = useState(null);
  const [people, setPeople] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const free = isFree(event);
  const started = event.starts_at && new Date(event.starts_at) < new Date();
  const outside = eventType(event) === 'outside';
  const left = event.capacity && !outside ? Math.max(0, event.capacity - (event.going_count || 0)) : 10;

  useEffect(() => {
    if (!user) return;
    getMyEventBooking(event.id, user.id).then(setMine).catch(() => setMine(null));
  }, [user, event.id]);

  async function join() {
    setBusy(true); setError('');
    try {
      await joinEvent(event.id, people, token || null);
      setMine(await getMyEventBooking(event.id, user.id));
      onChange?.();
    } catch (e) { setError(e.message || 'Please try again.'); }
    setBusy(false);
  }
  async function cancel() {
    setBusy(true); setError('');
    try { await cancelMyBooking(mine.id); setMine(null); onChange?.(); } catch (e) { setError(e.message || 'Please try again.'); }
    setBusy(false);
  }

  if (event.status === 'cancelled') return <p className="note">This event was cancelled.</p>;
  if (started) return <button className="btn btn--navy btn--block" disabled>This event has started</button>;
  if (user && (event.created_by === user.id || (event.host?.user_id && event.host.user_id === user.id))) {
    return (
      <div className="stack" style={{ gap: '.6rem' }}>
        <p className="note" style={{ margin: 0 }}>This is your own event, so you can’t join it.</p>
        <Link className="btn btn--outline btn--block" to={event.posted_by === 'organizer' ? '/organizers/dashboard' : '/host?tab=events'}>See who’s coming</Link>
      </div>
    );
  }
  if (mine) {
    return (
      <div className="stack" style={{ gap: '.6rem' }}>
        <p className="ev-done" role="status">{(mine.status === 'going' && eventType(event) === 'outside' ? STATUS_TEXT.going_outside : STATUS_TEXT[mine.status]) || mine.status}</p>
        {means && <p className="small muted" style={{ margin: 0 }}>{means}</p>}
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
      <p className="small muted" style={{ margin: 0 }}>{outside ? 'Just turn up: no ticket. This does not register you with the organizer.' : free ? 'Free. Tap “I can’t make it” anytime if plans change.' : 'No payment now. We confirm your place, then send you how to pay.'}</p>
    </div>
  );
}
