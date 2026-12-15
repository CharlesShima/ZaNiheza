import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading, ReviewCard } from '../components/Common';
import FollowButton from '../components/FollowButton';
import { FollowersCount } from '../components/Followers';
import MessageButton from '../components/MessageButton';
import PhotoGallery from '../components/PhotoGallery';
import BookMeCard from '../components/BookMeCard';
import { getFollowCounts, getMembers } from '../lib/api';
import { CATEGORIES, categoriesOf } from '../lib/categories';
import { useAsync } from '../lib/useAsync';
import { getAlbums, getHostActionPhoto, getHost, getHostGroupEvents, getHostPastEventCount, getHostPublicEvents, getHostRates, getHostTrips, getReviews } from '../lib/api';
import { useView } from '../lib/track';
import ProfileHero from '../components/ProfileHero';
import { AlbumsEditor, AlbumsView } from '../components/Albums';
import { useAuth } from '../lib/auth';
import { useReactions } from '../components/EventActions';
import { formatDate, formatTime } from '../lib/format';
import { hostPlace } from '../lib/rwanda';
import NotFound from './NotFound';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(s || '');

export default function HostProfile() {
  const { user } = useAuth();
  const { slug } = useParams();
  const host = useAsync(() => getHost(slug), [slug]);
  const h = host.data;
  const trips = useAsync(() => (h ? getHostTrips(h.id) : Promise.resolve([])), [h?.id]);
  const reviews = useAsync(() => (h ? getReviews({ hostId: h.id }) : Promise.resolve([])), [h?.id]);
  const events = useAsync(() => (h ? getHostPublicEvents(h.id).catch(() => []) : Promise.resolve([])), [h?.id]);
  const groupEvents = useAsync(() => (h ? getHostGroupEvents(h.id) : Promise.resolve([])), [h?.id]);
  const pastEvents = useAsync(() => (h ? getHostPastEventCount(h.id).catch(() => 0) : Promise.resolve(0)), [h?.id]);
  const [allEvents, setAllEvents] = useState(false);
  const [allTrips, setAllTrips] = useState(false);
  const albums = useAsync(() => (h?.user_id ? getAlbums(h.user_id).catch(() => []) : Promise.resolve([])), [h?.user_id]);
  const actionPhoto = useAsync(() => (h && !h.cover_url ? getHostActionPhoto(h.id) : Promise.resolve(null)), [h?.id]);
  const rates = useAsync(() => (h ? getHostRates(h.id).catch(() => null) : Promise.resolve(null)), [h?.id]);
  const [shared, setShared] = useState('');
  const [delta, setDelta] = useState(0);
  const counts = useAsync(() => (h?.user_id ? getFollowCounts(h.user_id).catch(() => null) : Promise.resolve(null)), [h?.user_id]);
  const self = useAsync(() => (h?.user_id ? getMembers().then((ms) => ms.find((x) => x.id === h.user_id) || null).catch(() => null) : Promise.resolve(null)), [h?.user_id]);

  useView('host', h?.status === 'approved' ? h.id : null);
  const evIds = [...(events.data || []).map((e) => e.id), ...(groupEvents.data || []).map((g) => g.event.id)];
  const reactions = useReactions(evIds);
  if (host.loading) return <div className="container section"><Loading /></div>;
  if (!h || h.status !== 'approved') return <NotFound />;
  // Old links used the host's id: send them to the named address
  if (isUuid(slug) && h.slug) return <Navigate to={`/hosts/${h.slug}`} replace />;

  const first = h.name.split(' ')[0];
  const from = [h.home_city, h.home_country].filter(Boolean).join(', ');
  const list = reviews.data || [];
  const avg = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;
  const hosted = (trips.data || []).filter((t) => t.status === 'completed' || (t.starts_at && new Date(t.starts_at) < new Date())).length;
  const upcoming = (trips.data || []).filter((t) => t.status === 'approved' && (!t.starts_at || new Date(t.starts_at) > new Date()));
  const url = `${SITE}/hosts/${h.slug || h.id}`;
  const r = rates.data;
  const liveRates = r && r.status === 'approved' && r.active && (r.hourly != null || r.half_day != null || r.full_day != null) ? r : null;
  // Their own events and the ones they lead a group to, soonest first, one card each
  const own = (events.data || []).map((e) => ({ event: { ...e, host: h }, groups: [] }));
  const led = (groupEvents.data || []).filter((g) => !own.some((o) => o.event.id === g.event.id)).map((g) => ({ event: g.event, groups: [{ ...g, host: h, taken: 0 }] }));
  const evs = [...own, ...led].sort((a, b) => new Date(a.event.starts_at) - new Date(b.event.starts_at));
  const shownEvs = allEvents ? evs : evs.slice(0, 3);
  const evHosted = pastEvents.data || 0;
  const hostedLine = [hosted ? `${hosted} Trip${hosted > 1 ? 's' : ''}` : null, evHosted ? `${evHosted} Event${evHosted > 1 ? 's' : ''}` : null].filter(Boolean).join(' and ');

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: `${h.name} on ZaNiheza`, url });
      else { await navigator.clipboard.writeText(url); setShared('Link copied'); setTimeout(() => setShared(''), 2000); }
    } catch { /* cancelled */ }
  }

  return (
    <>
      <Seo title={`${h.name}, host in ${hostPlace(h)}`} description={h.bio || `${h.name} hosts youth-led ZaNiheza Trips in ${hostPlace(h)}, Rwanda.`} image={h.featured_photo || h.photo_url}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'Person', name: h.name, image: h.photo_url || undefined, homeLocation: h.town, url }} />
      <ProfileHero
        userId={h.user_id}
        cover={h.cover_url || actionPhoto.data || h.featured_photo}
        photo={h.photo_url}
        name={h.name}
        badge={<span className="ev-badge ev-badge--host">Host</span>}
        place={[h.town || hostPlace(h), h.area].filter(Boolean).join(' · ')}
        tagline={h.tagline || (h.bio && h.bio.length <= 120 ? h.bio : null)}
        stats={[
          { label: 'Followers', value: counts.data ? <FollowersCount userId={h.user_id} count={Number(counts.data.followers) + delta} label="" /> : '…' },
          { label: 'Following', value: counts.data ? Number(counts.data.following) || 0 : '…' },
          hosted > 0 && { label: 'Trips hosted', value: hosted },
          evHosted > 0 && { label: 'Events hosted', value: evHosted },
          list.length > 0 && { label: 'Rating', value: avg.toFixed(1) },
        ]}
        actions={<>
          <FollowButton userId={h.user_id} onChange={(d) => setDelta((x) => x + d)} />
          <MessageButton userId={h.user_id} label={`Message ${first}`} />
          {liveRates ? <a href="#book" className="btn btn--amber btn--small">Book {first}</a> : upcoming.length > 0 ? <a href="#trips" className="btn btn--amber btn--small">See Trips</a> : null}
          <button type="button" className="btn btn--text" onClick={share}>{shared || 'Share'}</button>
        </>}
      />

      <section className="section" style={{ paddingTop: '1.5rem' }}>
        <div className="container detail">
          <div className="stack" style={{ gap: '1.75rem' }}>
            <p className="phero-verified small"><span className="status-pill status-pill--navy">ID-verified by ZaNiheza</span>{from && <> From {from}.</>}{h.languages?.length > 0 && <> Speaks {h.languages.join(', ')}.</>}</p>
            {h.bio && h.bio !== h.tagline && !(h.bio.length <= 120 && !h.tagline) && <p className="lead" style={{ margin: 0 }}>{h.bio}</p>}
            {user?.id === h.user_id && <AlbumsEditor />}
            {(albums.data || []).length > 0 ? <AlbumsView albums={albums.data} /> : <PhotoGallery photos={h.gallery || []} featured={h.featured_photo} name={first} />}
            {upcoming.length > 0 && (
              <div id="trips" style={{ scrollMarginTop: 90 }}>
                <h2 className="psec">Upcoming Trips</h2>
                <ul className="prow-list">
                  {(allTrips ? upcoming : upcoming.slice(0, 3)).map((t) => (
                    <li key={t.id}><Link to={`/trips/${t.slug}`} className="prow">
                      {t.cover_image && <img src={t.cover_image} alt="" loading="lazy" />}
                      <span><b>{t.title}</b><span className="small muted">{t.starts_at ? formatDate(t.starts_at, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + formatTime(t.starts_at) : 'Date to be confirmed'} · {t.town}</span></span>
                    </Link></li>
                  ))}
                </ul>
                {upcoming.length > 3 && !allTrips && <button type="button" className="btn btn--text" onClick={() => setAllTrips(true)}>See all {upcoming.length} Trips</button>}
              </div>
            )}
            {evs.length > 0 && (
              <div id="events" style={{ scrollMarginTop: 90 }}>
                <h2 className="psec">Upcoming Events</h2>
                <ul className="prow-list">
                  {shownEvs.map(({ event, groups }) => (
                    <li key={event.id}><Link to={`/events/${event.slug}${groups.length ? '#go-together' : ''}`} className="prow">
                      {event.cover_image && <img src={event.cover_image} alt="" loading="lazy" />}
                      <span><b>{event.title}</b><span className="small muted">{formatDate(event.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}, {formatTime(event.starts_at)}{event.place ? ` · ${event.place}` : ''}</span>
                        {groups.length > 0 && <span className="ev-act__hosted prow__badge">Hosted by {first}</span>}</span>
                    </Link></li>
                  ))}
                </ul>
                {evs.length > 3 && !allEvents && <button type="button" className="btn btn--text" onClick={() => setAllEvents(true)}>See all {evs.length} events</button>}
              </div>
            )}
            {(() => { const cats = [...new Set([...categoriesOf(h), ...(self.data ? categoriesOf(self.data) : [])])].map((c) => CATEGORIES.find((x) => x.key === c)?.label).filter(Boolean); return cats.length ? <div><h2 className="psec">Vibe</h2><div className="chips">{cats.map((c) => <span key={c} className="chip">{c}</span>)}</div></div> : null; })()}
            {h.three_places?.length > 0 && (<div><h2 className="psec">My town in 3 places</h2><ol className="places">{h.three_places.map((p) => <li key={p}>{p}</li>)}</ol></div>)}
            {self.data && (self.data.towns?.length > 0) && (<div><h2 className="psec">Also travels</h2><p className="muted" style={{ margin: '0 0 .5rem' }}>{first} explores too. Wants to see:</p><div className="chips">{self.data.towns.map((t) => <span key={t} className="chip chip--solid">{t}</span>)}</div></div>)}
            {h.formats?.length > 0 && (<div><h2 className="psec">Hosts</h2><div className="chips">{h.formats.map((f) => <span key={f} className="chip">{f}</span>)}</div></div>)}
            {list.length > 0 && (
            <div className="card stack">
              <h2 className="psec" style={{ margin: 0 }}>Reviews</h2>
              <div className="stack">{list.map((rv) => <ReviewCard key={rv.id} review={rv} />)}</div>
            </div>
            )}
          </div>
          <aside className="stack">
            {liveRates && <BookMeCard host={h} rates={liveRates} />}
            {h.availability && <div className="card"><h2 style={{ fontSize: '1.2rem' }}>Availability</h2><p style={{ margin: 0 }}>{h.availability}</p></div>}
            <figure className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
              <iframe
                title={`Map of ${hostPlace(h)}, Rwanda`}
                src={`https://www.google.com/maps?q=${encodeURIComponent(`${(h.area || '').replace(/\s*\(.*\)$/, '')} ${h.district || h.town}, Rwanda`.trim())}&z=12&output=embed`}
                style={{ width: '100%', height: 240, border: 0, display: 'block' }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <figcaption className="small" style={{ padding: '.6rem .9rem' }}>{hostPlace(h)}, Rwanda</figcaption>
            </figure>
            <div className="wa-box">
              <h3>Share {first}’s page</h3>
              <p style={{ margin: 0, overflowWrap: 'anywhere' }}>{url.replace(/^https?:\/\//, '')}</p>
              <button type="button" className="btn btn--amber" onClick={share}>{shared || 'Share this page'}</button>
            </div>
            <Link to="/hosts" className="crumb">← All hosts</Link>
          </aside>
        </div>
      </section>
    </>
  );
}
