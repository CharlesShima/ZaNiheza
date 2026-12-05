import { Link, useParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import PhotoGallery from '../components/PhotoGallery';
import { EventCard } from '../components/Events';
import { useAsync } from '../lib/useAsync';
import { getOrganizer, getOrganizerEvents } from '../lib/api';
import { initials } from '../lib/format';
import { useView } from '../lib/track';
import MessageButton from '../components/MessageButton';
import { ORG_TYPES } from './organizers/OrgJoin';
import NotFound from './NotFound';

// zaniheza.com/venues/name: a venue or group's public page with its upcoming events
export default function VenuePage() {
  const { slug } = useParams();
  const org = useAsync(() => getOrganizer(slug), [slug]);
  const o = org.data;
  const events = useAsync(() => (o ? getOrganizerEvents(o.id, { publicOnly: true }).catch(() => []) : Promise.resolve([])), [o?.id]);
  useView('organizer', o?.status === 'approved' ? o.id : null);
  if (org.loading) return <div className="container section"><Loading /></div>;
  if (!o || o.status !== 'approved') return <NotFound />;
  const type = ORG_TYPES.find(([k]) => k === o.type)?.[1];
  return (
    <>
      <Seo title={o.name} description={o.about?.slice(0, 155) || `${o.name}: events in ${o.town}.`} image={o.cover_url || o.logo_url} />
      <section className="venue-hero" style={o.cover_url ? { backgroundImage: `linear-gradient(180deg, rgba(2,20,42,.2), rgba(2,20,42,.9)), url(${o.cover_url})` } : undefined}>
        <div className="container venue-hero__inner">
          {o.logo_url ? <img className="venue-logo" src={o.logo_url} alt="" /> : <span className="venue-logo venue-logo--blank">{initials(o.name)}</span>}
          <div>
            <span className="ev-badge ev-badge--venue" style={{ marginLeft: 0 }}>Venue</span>
            <h1>{o.name}</h1>
            <p>{[type, o.address, o.town].filter(Boolean).join(' · ')}</p>
            <MessageButton userId={o.owner_id} label="Message the venue" className="btn btn--amber btn--small" />
          </div>
        </div>
      </section>
      <section className="section" style={{ paddingTop: '2rem' }}>
        <div className="container detail">
          <div className="stack" style={{ gap: '1.75rem' }}>
            {o.about && <p className="lead" style={{ margin: 0, whiteSpace: 'pre-line' }}>{o.about}</p>}
            <PhotoGallery photos={o.gallery || []} featured={o.cover_url} name={o.name} />
            <div>
              <h2 style={{ fontSize: '1.5rem' }}>Upcoming events</h2>
              {(events.data || []).length ? <div className="stack">{events.data.map((e) => <EventCard key={e.id} event={{ ...e, organizer: o }} source="venue_page" />)}</div>
                : <div className="empty">New events from {o.name} appear here.</div>}
            </div>
          </div>
          <aside className="stack">
            {o.address && (
              <figure className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
                <iframe title={`Map of ${o.name}`} src={`https://www.google.com/maps?q=${encodeURIComponent(`${o.address}, ${o.town || ''}, Rwanda`)}&z=15&output=embed`} style={{ width: '100%', height: 240, border: 0, display: 'block' }} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                <figcaption className="small" style={{ padding: '.6rem .9rem' }}>{o.address}{o.town ? `, ${o.town}` : ''}</figcaption>
              </figure>
            )}
            {o.website && <a className="btn btn--outline" href={/^https?:\/\//.test(o.website) ? o.website : `https://${o.website.replace(/^@/, 'instagram.com/')}`} target="_blank" rel="noreferrer">Website or Instagram</a>}
            <Link to="/feed" className="crumb">← What’s on in the Feed</Link>
          </aside>
        </div>
      </section>
    </>
  );
}
