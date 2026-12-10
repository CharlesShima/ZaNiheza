import { Link, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import { EventByline, EventJoin, eventType, eventWhen, isFree, posterName, runnerName } from '../components/Events';
import GoTogether from '../components/GoTogether';
import EventActions, { useReactions } from '../components/EventActions';
import { useState } from 'react';
import { Lightbox } from '../components/PhotoGallery';
import { track, useView } from '../lib/track';
import { IconCalendar, IconPin, IconUsers } from '../components/Icons';
import { useAsync } from '../lib/useAsync';
import { getEvent, getEventByInvite, getEventGoing, getGoGroups } from '../lib/api';
import { formatDate, formatPrice, formatTime } from '../lib/format';

// Shown once someone has joined: who sees their name
const MEANS = {
  ours: 'The host sees your name so they can welcome you at the meeting point.',
  partner: 'The team sees your name so they can welcome you at the meeting point.',
  venue: 'Your name is on the venue’s guest list.',
};
const OUTSIDE = 'ZaNiheza doesn’t run or sell this event. Go on your own, or with a host’s group below.';

export default function EventDetail() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const token = params.get('invite');
  const ev = useAsync(async () => {
    if (token) {
      const viaInvite = await getEventByInvite(slug, token).catch(() => null);
      if (viaInvite) return viaInvite;
    }
    return getEvent(slug);
  }, [slug, token]);
  const [going, setGoing] = useState(null);
  const [viewing, setViewing] = useState(null);
  useView('event', ev.data?.status === 'approved' ? ev.data.id : null);
  const reactions = useReactions(ev.data?.status === 'approved' ? [ev.data.id] : []);
  const groups = useAsync(() => (ev.data?.status === 'approved' ? getGoGroups([ev.data.id]).then((m) => m[ev.data.id] || []).catch(() => []) : Promise.resolve([])), [ev.data?.id]);

  if (ev.loading) return <Loading />;
  const e = ev.data ? { ...ev.data, ...(going || {}) } : null;
  if (!e) {
    return (
      <section className="section container">
        <Seo title="Event not found" noindex />
        <h1>We couldn’t find this event</h1>
        <p className="lead">It may be private (ask the host for the invite link), finished, or no longer listed.</p>
        <Link className="btn btn--amber" to="/feed">See what’s on in the Feed</Link>
      </section>
    );
  }
  const linkOnly = e.visibility === 'link';
  const type = eventType(e);
  const draft = e.status === 'draft' || e.status === 'pending';
  const cancelled = e.status === 'cancelled';
  const live = e.status === 'approved';
  const refreshGoing = () => getEventGoing(e.id).then((g) => g && setGoing(g)).catch(() => {});
  return (
    <>
      <Seo title={e.title} description={e.description?.slice(0, 155) || `${e.title}: ${eventWhen(e)}`} noindex={linkOnly || !live} />
      <section className="ev-hero">
        <div className="container ev-hero__inner">
          {e.cover_image && <button type="button" className="ev-hero__imgbtn" aria-label="Open photos" onClick={() => setViewing(0)}><img className="ev-hero__img" src={e.cover_image} alt="" /></button>}
          <div className="stack" style={{ gap: '.7rem' }}>
            <span className="ev-hero__tag">{e.posted_by === 'organizer' ? 'Venue event' : 'Event'} · {isFree(e) ? 'Free' : formatPrice(e.price, e.currency)}{linkOnly ? ' · Invite only' : ''}</span>
            <h1>{e.title}</h1>
            <p className="ev-hero__meta"><IconCalendar />{eventWhen(e)}</p>
            {(e.place || e.town) && <p className="ev-hero__meta"><IconPin />{[e.place, e.town].filter(Boolean).join(', ')}</p>}
          </div>
        </div>
      </section>
      <div className="container ev-layout">
        <main className="stack">
          {draft && <p className="note">Only you and the ZaNiheza team can see this event until it is approved.</p>}
          {cancelled && <p className="note"><b>This event was cancelled.</b> It no longer appears in the Feed.</p>}
          {e.status === 'rejected' && <p className="note">This event wasn’t approved, so only you and the ZaNiheza team can see it.</p>}
          <EventByline event={e} />
          {live && <EventActions event={e} reactions={reactions} outside={type === 'outside'} groups={groups.data || []} />}
          {(e.meet_point || e.meet_at) && (
            <div className="ev-meet">
              <b>Meeting point</b>
              <span>{[e.meet_point, e.meet_at && `${formatTime(e.meet_at)}${formatDate(e.meet_at) !== formatDate(e.starts_at) ? `, ${formatDate(e.meet_at, { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}`].filter(Boolean).join(' · ')}</span>
              <span className="small muted">The event itself: {eventWhen(e)}{e.place ? `, ${e.place}` : ''}.</span>
            </div>
          )}
          {e.description && <p className="lead" style={{ whiteSpace: 'pre-line' }}>{e.description}</p>}
          {e.gallery?.length > 0 && <div className="gallery ev-gallery">{e.gallery.map((g, i) => <button key={g} type="button" className="gallery__btn" aria-label={`Open photo ${i + 2}`} onClick={() => setViewing(i + 1)}><img src={g} alt={e.title} loading="lazy" /></button>)}</div>}
          {viewing !== null && <Lightbox photos={[e.cover_image, ...(e.gallery || [])].filter(Boolean)} start={viewing} onClose={() => setViewing(null)} label={e.title} />}
          {type !== 'outside' && <p className="small muted"><IconUsers /> {e.going_count || 0} going{e.capacity ? ` · ${Math.max(0, e.capacity - (e.going_count || 0))} places left` : ''}</p>}
          {type === 'outside' && (
            <div className="ev-outside">
              <p style={{ margin: 0 }}><b>Organized by {runnerName(e)}.</b> ZaNiheza shares this event so you can go together; we don’t run it.{e.checked_on ? ` Details checked on ${formatDate(e.checked_on)}.` : ''} Times can change, so check with {runnerName(e)} before you go.</p>
              <p className="small muted" style={{ margin: 0 }}>Questions about meeting up? {posterName(e)} posted it.</p>
            </div>
          )}
        </main>
        <aside className="card ev-side">
          {type === 'outside' ? (
            <>
              <h2 className="h3" style={{ margin: 0 }}>The event</h2>
              <p className="small" style={{ margin: 0 }}>{OUTSIDE}</p>
              {e.ticket_url
                ? <a className="btn btn--outline btn--block" href={e.ticket_url} target="_blank" rel="noreferrer" onClick={() => track('ticket_click', 'event', e.id)}>Event ticket from {runnerName(e)} (separate)</a>
                : <p className="ev-done" style={{ margin: 0 }}>Free, open to everyone</p>}
            </>
          ) : (
            <>
              <h2 className="h3" style={{ margin: 0 }}>{isFree(e) ? 'Join this event' : 'Book your place'}</h2>
              {draft ? <p className="small muted">Booking opens when the event is live.</p> : <EventJoin event={e} token={token} means={MEANS[type]} onChange={refreshGoing} />}
            </>
          )}
          {live && <GoTogether event={e} outside={type === 'outside'} />}
        </aside>
      </div>
    </>
  );
}
