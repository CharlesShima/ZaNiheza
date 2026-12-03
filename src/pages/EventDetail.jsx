import { Link, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import { EventByline, EventJoin, eventWhen, isFree } from '../components/Events';
import { IconCalendar, IconPin, IconUsers } from '../components/Icons';
import { useAsync } from '../lib/useAsync';
import { getEvent, getEventByInvite } from '../lib/api';
import { formatPrice } from '../lib/format';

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

  if (ev.loading) return <Loading />;
  const e = ev.data;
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
  const draft = e.status !== 'approved';
  return (
    <>
      <Seo title={e.title} description={e.description?.slice(0, 155) || `${e.title}: ${eventWhen(e)}`} noindex={linkOnly || draft} />
      <section className="ev-hero">
        <div className="container ev-hero__inner">
          {e.cover_image && <img className="ev-hero__img" src={e.cover_image} alt="" />}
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
          <EventByline event={e} />
          {e.description && <p className="lead" style={{ whiteSpace: 'pre-line' }}>{e.description}</p>}
          <p className="small muted"><IconUsers /> {e.going_count || 0} going{e.capacity ? ` · ${Math.max(0, e.capacity - (e.going_count || 0))} places left` : ''}</p>
        </main>
        <aside className="card ev-side">
          <h2 className="h3" style={{ margin: 0 }}>{isFree(e) ? 'Join this event' : 'Book your place'}</h2>
          {draft ? <p className="small muted">Booking opens when the event is live.</p> : <EventJoin event={e} token={token} />}
        </aside>
      </div>
    </>
  );
}
