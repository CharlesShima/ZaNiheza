import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading, ReviewCard } from '../components/Common';
import FollowButton from '../components/FollowButton';
import { FollowersCount } from '../components/Followers';
import PhotoGallery from '../components/PhotoGallery';
import BookMeCard from '../components/BookMeCard';
import { getFollowCounts, getMembers } from '../lib/api';
import { CATEGORIES, categoriesOf } from '../lib/categories';
import { useAsync } from '../lib/useAsync';
import { getAlbums, getHostActionPhoto, getHost, getHostGroupEvents, getHostPastEventCount, getHostPublicEvents, getHostRates, getHostTrips, getReviews } from '../lib/api';
import { useView } from '../lib/track';
import ProfileHero from '../components/ProfileHero';
import { badgeForSlug } from '../lib/badges';
import { HostBadgeDisc, HostBadgePill, HostBadgeShare } from '../components/HostBadge';
import { AlbumsEditor, AlbumsView } from '../components/Albums';
import { useAuth } from '../lib/auth';
import { useReactions } from '../components/EventActions';
import { formatDate, formatTime } from '../lib/format';
import { hostPlace } from '../lib/rwanda';
import { hostMediaState, markHostPreviewed } from '../lib/hostFinish';
import NotFound from './NotFound';
import { PictoVibeCoffee, PictoVibeCreators, PictoVibeCulture, PictoVibeFood, PictoVibeHiking, PictoVibeNightlife, PictoVibePosh } from '../components/Icons';
const VIBE_ICONS = { hikers: PictoVibeHiking, foodies: PictoVibeFood, culture: PictoVibeCulture, posh: PictoVibePosh, coffee: PictoVibeCoffee, content: PictoVibeCreators, nightlife: PictoVibeNightlife };
const VibeChip = ({ cat }) => { const I = VIBE_ICONS[cat.key]; return <span className="chip chip--vibe">{I && <span className="linkup-vibe__ring linkup-vibe__ring--sm" style={{ background: cat.accent, color: cat.accentInk }}><I /></span>}{cat.label}</span>; };


const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
const isUuid = (s) => /^[0-9a-f-]{36}$/i.test(s || '');

export default function HostProfile() {
  const { user } = useAuth();
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [albumsNonce, setAlbumsNonce] = useState(0);
  const host = useAsync(() => getHost(slug), [slug]);
  const h = host.data;
  const trips = useAsync(() => (h ? getHostTrips(h.id) : Promise.resolve([])), [h?.id]);
  const reviews = useAsync(() => (h ? getReviews({ hostId: h.id }) : Promise.resolve([])), [h?.id]);
  const events = useAsync(() => (h ? getHostPublicEvents(h.id).catch(() => []) : Promise.resolve([])), [h?.id]);
  const groupEvents = useAsync(() => (h ? getHostGroupEvents(h.id) : Promise.resolve([])), [h?.id]);
  const pastEvents = useAsync(() => (h ? getHostPastEventCount(h.id).catch(() => 0) : Promise.resolve(0)), [h?.id]);
  const [allEvents, setAllEvents] = useState(false);
  const [allTrips, setAllTrips] = useState(false);
  const albums = useAsync(() => (h?.user_id ? getAlbums(h.user_id).catch(() => []) : Promise.resolve([])), [h?.user_id, albumsNonce]);
  const actionPhoto = useAsync(() => (h && !h.cover_url ? getHostActionPhoto(h.id) : Promise.resolve(null)), [h?.id]);
  const rates = useAsync(() => (h ? getHostRates(h.id).catch(() => null) : Promise.resolve(null)), [h?.id]);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [delta, setDelta] = useState(0);
  const counts = useAsync(() => (h?.user_id ? getFollowCounts(h.user_id).catch(() => null) : Promise.resolve(null)), [h?.user_id]);
  const self = useAsync(() => (h?.user_id ? getMembers().then((ms) => ms.find((x) => x.id === h.user_id) || null).catch(() => null) : Promise.resolve(null)), [h?.user_id]);

  useView('host', h?.status === 'approved' ? h.id : null);
  // Owner opening their own page is the checklist Preview step (Charles,
  // 15 Dec 2026). Mark it so Today can advance to first video and photos.
  const ownerId = h?.user_id; const hostId = h?.id;
  useEffect(() => { if (user?.id && ownerId === user.id) markHostPreviewed(hostId); }, [user?.id, ownerId, hostId]);
  const evIds = [...(events.data || []).map((e) => e.id), ...(groupEvents.data || []).map((g) => g.event.id)];
  const reactions = useReactions(evIds);
  if (host.loading) return <div className="container section"><Loading /></div>;
  const isOwner = Boolean(user?.id && h?.user_id === user.id);
  if (!h || (h.status !== 'approved' && !isOwner)) return <NotFound />;
  // Old links used the host's id: send them to the named address
  if (isUuid(slug) && h.slug) return <Navigate to={`/hosts/${h.slug}`} replace />;

  const first = h.name.split(' ')[0];
  const from = [h.home_city, h.home_country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i && !(i>0 && a[0].includes(v))).join(', ');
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


  return (
    <>
      <Seo title={`${h.name}, host in ${hostPlace(h)}`} description={h.bio || `${h.name} hosts youth-led ZaNiheza Trips in ${hostPlace(h)}, Rwanda.`} image={h.photo_url || h.featured_photo}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'Person', name: h.name, image: h.photo_url || undefined, homeLocation: h.town, url }} />
      <ProfileHero
        userId={h.user_id}
        cover={h.cover_url || self.data?.cover_url || actionPhoto.data || h.featured_photo}
        photo={h.photo_url || self.data?.avatar_url}
        name={h.name}
        badge={<><span className="ev-badge ev-badge--host">{h.status === 'approved' ? 'Host' : 'Host · preview'}</span>{badgeForSlug(h.slug) && <><HostBadgeDisc badge={badgeForSlug(h.slug)} size={44} /><HostBadgePill badge={badgeForSlug(h.slug)} /><HostBadgeShare badge={badgeForSlug(h.slug)} name={h.name} url={url} own={isOwner} /></>}</>}
        place={[h.town || hostPlace(h), h.area].filter(Boolean).join(' · ')}
        tagline={h.tagline || self.data?.tagline || (h.bio && h.bio.length <= 120 ? h.bio : null)}
        stats={[
          { label: 'Followers', value: counts.data ? <FollowersCount userId={h.user_id} count={Number(counts.data.followers) + delta} label="" /> : '…' },
          { label: 'Following', value: counts.data ? Number(counts.data.following) || 0 : '…' },
          hosted > 0 && { label: 'Trips hosted', value: hosted },
          evHosted > 0 && { label: 'Events hosted', value: evHosted },
          list.length > 0 && { label: 'Rating', value: avg.toFixed(1) },
        ]}
        actions={<>
          <FollowButton userId={h.user_id} onChange={(d) => setDelta((x) => x + d)} />
          {liveRates ? <a href="#book" className="btn btn--amber btn--small">Book {first}</a> : upcoming.length > 0 ? <a href="#trips" className="btn btn--amber btn--small">See Trips</a> : null}
        </>}
      />

      <section className="section" style={{ paddingTop: '1.5rem' }}>
        <div className="container detail">
          <div className="stack" style={{ gap: '1.75rem' }}>
            {isOwner && (() => {
              const { hasVideo, hasPhoto } = hostMediaState(h, albums.data || []);
              const missing = [!hasVideo && 'your first video', !hasPhoto && 'your first photos'].filter(Boolean);
              const fromChecklist = params.get('preview') === 'checklist' || params.get('from') === 'checklist';
              if (!missing.length && !fromChecklist) return null;
              const openUpload = (type) => setParams({ add: type, from: 'checklist', t: String(Date.now()) });
              return (
                <section className="card stack optimize-host" aria-label="Finish your host profile">
                  <h2 style={{ fontSize: '1.3rem', margin: 0 }}>{missing.length ? 'Your host profile is not complete yet' : 'This is your host profile preview'}</h2>
                  <p className="muted" style={{ margin: 0 }}>{missing.length
                    ? `This is how travelers will see you. Add ${missing.join(' and ')} here, so your profile never shows without ${!hasVideo ? 'a video' : 'photos'}. Profile and cover photos do not count.`
                    : 'Your first video and photos are in. Add more any time with the amber +.'}</p>
                  <div className="optimize-host__actions">
                    {!hasVideo && <button type="button" className="btn btn--amber btn--small" onClick={() => openUpload('video')}>Add your first video</button>}
                    {!hasPhoto && <button type="button" className="btn btn--amber btn--small" onClick={() => openUpload('photo')}>Add your first photos</button>}
                    {hasVideo && hasPhoto && <button type="button" className="btn btn--outline btn--small" onClick={() => openUpload('video')}>Add a video</button>}
                    <Link className="btn btn--outline btn--small" to="/host">Back to Today checklist</Link>
                  </div>
                </section>
              );
            })()}
            <p className="phero-verified small">{h.status === 'approved' ? <span className="status-pill status-pill--navy">ID-verified by ZaNiheza</span> : <span className="status-pill">Preview only — goes live once you’re vetted</span>}{from && <> From {from}.</>}{h.languages?.length > 0 && <> Speaks {h.languages.join(', ')}.</>}</p>
            <div className="profile-about"><h2 className="psec" style={{marginTop:0}}>About</h2>{h.bio && <><p className={aboutOpen?'lead':'lead about-snapshot'} style={{ margin: 0 }}>{h.bio}</p>{h.bio.length>140 && <button type="button" className="btn btn--text" onClick={()=>setAboutOpen(!aboutOpen)}>{aboutOpen?'Show less':'Read more'}</button>}</>}{(() => { const cats = [...new Set([...categoriesOf(h), ...(self.data ? categoriesOf(self.data) : [])])].map((c) => CATEGORIES.find((x) => x.key === c)).filter(Boolean); return cats.length ? <div className="chips" style={{marginTop:'.7rem'}}>{cats.map((c) => <VibeChip key={c.key} cat={c} />)}</div> : null; })()}{h.formats?.length > 0 && <div className="chips" style={{marginTop:'.5rem'}}>{h.formats.map((f) => <span key={f} className="chip chip--solid">{f}</span>)}</div>}</div>
            {(() => { const seed = h.slug === 'charles-shima' ? [{ id:'charles-videos', owner_id:h.user_id, title:'My videos', photos:[{url:'/profile-videos/charles-1.mp4',caption:'Saying hello'},{url:'/profile-videos/charles-2.mp4',caption:'By the water'},{url:'/profile-videos/charles-3.mp4',caption:'Outside the arena'},{url:'/profile-videos/charles-4.mp4',caption:'Walking in Kigali'}] }] : []; const all=[...seed,...(albums.data||[])]; return (all.length || user?.id === h.user_id) ? <AlbumsView albums={all} ownerId={h.user_id} onMediaChange={() => setAlbumsNonce((n) => n + 1)} /> : <PhotoGallery photos={h.gallery || []} featured={h.featured_photo} name={first} />; })()}
            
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
            <div className="info-accordion">
              {(() => { const cats = [...new Set([...categoriesOf(h), ...(self.data ? categoriesOf(self.data) : [])])].map((c) => CATEGORIES.find((x) => x.key === c)).filter(Boolean); return cats.length ? <details><summary>Vibe</summary><div className="chips">{cats.map((c) => <VibeChip key={c.key} cat={c} />)}</div></details> : null; })()}
              {h.three_places?.length > 0 && <details><summary>My town in 3 places</summary><ol className="places">{h.three_places.map((p) => <li key={p}>{p}</li>)}</ol></details>}
              {self.data?.towns?.length > 0 && <details><summary>Also travels</summary><div className="chips">{self.data.towns.map((t) => <span key={t} className="chip chip--solid">{t}</span>)}</div></details>}
              {h.availability && <details><summary>Availability</summary><p style={{margin:0}}>{h.availability}</p></details>}
            </div>
                        {list.length > 0 && (
            <div className="card stack">
              <h2 className="psec" style={{ margin: 0 }}>Reviews</h2>
              <div className="stack">{list.map((rv) => <ReviewCard key={rv.id} review={rv} />)}</div>
            </div>
            )}
          </div>
          <aside className="stack">
            {liveRates && <BookMeCard host={h} rates={liveRates} />}
            <Link to="/hosts" className="crumb">← All hosts</Link>
          </aside>
        </div>
      </section>
    </>
  );
}
