import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { FollowersCount } from '../components/Followers';
import PhotoGallery from '../components/PhotoGallery';
import { Loading, ReviewCard } from '../components/Common';
import FollowButton from '../components/FollowButton';
import { useAsync } from '../lib/useAsync';
import { getAlbums, getFollowCounts, getFollowedHosts, getGoing, getPublicList, getReviewsBy, getSavedCount, getTraveler } from '../lib/api';
import ProfileHero from '../components/ProfileHero';
import { AlbumsView } from '../components/Albums';
import { useAuth } from '../lib/auth';
import { CATEGORIES, categoriesOf } from '../lib/categories';
import { formatDate, initials } from '../lib/format';
import { hostPlace } from '../lib/rwanda';
import NotFound from './NotFound';

export default function TravelerProfile() {
  const { slug } = useParams();
  const t = useAsync(() => getTraveler(slug), [slug]);
  const m = t.data;
  const counts = useAsync(() => (m ? getFollowCounts(m.id).catch(() => ({ followers: 0, following: 0 })) : Promise.resolve(null)), [m?.id]);
  const going = useAsync(() => (m?.share_trips ? getGoing(m.id).catch(() => []) : Promise.resolve([])), [m?.id]);
  const hosts = useAsync(() => (m ? getFollowedHosts(m.id).catch(() => []) : Promise.resolve([])), [m?.id]);
  const reviews = useAsync(() => (m ? getReviewsBy(m.id).catch(() => []) : Promise.resolve([])), [m?.id]);
  const [delta, setDelta] = useState(0);
  const { user } = useAuth();
  const albums = useAsync(() => (m ? getAlbums(m.id).catch(() => []) : Promise.resolve([])), [m?.id]);
  const myList = useAsync(() => (m ? getPublicList(m.id) : Promise.resolve(null)), [m?.id]);
  const saved = useAsync(() => (m ? getSavedCount(m.id) : Promise.resolve(null)), [m?.id]);

  if (t.loading) return <div className="container section"><Loading /></div>;
  if (!m) return <NotFound />;
  // Hosts keep one page: their host page
  if (m.is_host && m.host_slug) return <Navigate to={`/hosts/${m.host_slug}`} replace />;

  const from = [m.home_city, m.country].filter(Boolean).join(', ');
  const dates = m.rwanda_from ? `${formatDate(m.rwanda_from, { day: 'numeric', month: 'short' })}${m.rwanda_to ? ` – ${formatDate(m.rwanda_to, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}` : '';
  const cats = categoriesOf(m).map((c) => CATEGORIES.find((x) => x.key === c)?.label);
  const c = counts.data || { followers: 0, following: 0 };

  return (
    <>
      <Seo title={`${m.first_name} on ZaNiheza`} description={`${m.first_name} is a ZaNiheza traveler${from ? ` from ${from}` : ''}.`} image={m.avatar_url} />
      <ProfileHero
        userId={m.id}
        cover={m.cover_url || m.featured_photo || albums.data?.[0]?.photos?.[0]?.url}
        photo={m.avatar_url}
        illustration={m.avatar_illustration || null}
        name={m.first_name}
        badge={<span className="ev-badge">Traveler</span>}
        place={[from, dates && `In Rwanda ${dates}`].filter(Boolean).join(' · ')}
        tagline={m.tagline}
        stats={[
          { label: 'Followers', value: <FollowersCount userId={m.id} count={Number(c.followers) + delta} label="" /> },
          { label: 'Following', value: Number(c.following) || 0 },
          saved.data != null && { label: 'Saved', value: saved.data },
        ]}
        actions={<>
          <FollowButton userId={m.id} onChange={(d) => setDelta((x) => x + d)} />
          {m.buddy_matching && <span className="small muted">Open to a travel buddy</span>}
        </>}
      />
      <section className="section" style={{ paddingTop: '1.5rem' }}>
        <div className="container detail">
          <div className="stack" style={{ gap: '1.75rem' }}>
            {(albums.data || []).length > 0 ? <AlbumsView albums={albums.data} /> : <PhotoGallery photos={m.gallery || []} featured={m.featured_photo} name={m.first_name} />}
            {Array.isArray(myList.data) && (myList.data.length > 0 || user?.id === m.id) && (
              <div>
                <h2 className="psec">My List</h2>
                {user?.id === m.id && <p className="small muted" style={{ marginTop: 0 }}>{m.list_public ? 'Public: anyone can see the events you saved.' : 'Only you can see this.'} <Link to="/me?tab=profile">Change</Link></p>}
                {myList.data.length ? (
                  <ul className="prow-list">
                    {myList.data.map((e) => (
                      <li key={e.id}><Link to={`/events/${e.slug}`} className="prow">
                        {e.cover_image && <img src={e.cover_image} alt="" loading="lazy" />}
                        <span><b>{e.title}</b><span className="small muted">{formatDate(e.starts_at, { weekday: 'long', day: 'numeric', month: 'short' })}{e.place ? ` · ${e.place}` : ''}{e.town ? ` · ${e.town}` : ''}</span></span>
                      </Link></li>
                    ))}
                  </ul>
                ) : <p className="small muted">Nothing saved yet.</p>}
              </div>
            )}
            {cats.length > 0 && <div><h2 style={{ fontSize: '1.5rem' }}>Loves</h2><div className="chips">{cats.map((x) => <span key={x} className="chip">{x}</span>)}</div></div>}
            {m.towns?.length > 0 && <div><h2 style={{ fontSize: '1.5rem' }}>Wants to see</h2><div className="chips">{m.towns.map((x) => <span key={x} className="chip chip--solid">{x}</span>)}</div></div>}
            {going.data?.length > 0 && (
              <div>
                <h2 style={{ fontSize: '1.5rem' }}>Going on</h2>
                <div className="stack">
                  {going.data.map((g) => (
                    <div key={g.trip_id} className="card" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span><strong style={{ color: 'var(--navy)' }}>{g.title}</strong><br /><span className="small">{g.town}, {formatDate(g.starts_at)}</span></span>
                      <Link className="btn btn--amber btn--small" to={`/trips/${g.slug}`}>Join them on this Trip</Link>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <h2 className="psec">Reviews</h2>
              {reviews.data?.length ? <div className="stack">{reviews.data.map((r) => <ReviewCard key={r.id} review={r} />)}</div>
                : <div className="empty">{m.first_name}’s reviews of hosts, with photos, appear here after their Trips.</div>}
            </div>
          </div>
          <aside className="stack">
            {hosts.data?.length > 0 && (
              <div className="card stack">
                <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Follows these hosts</h2>
                {hosts.data.map((h) => <Link key={h.id} to={`/hosts/${h.slug || h.id}`}><strong>{h.name}</strong> <span className="small">{hostPlace(h)}</span></Link>)}
              </div>
            )}
            <div className="wa-box"><p style={{ margin: 0 }}>Members choose what’s public. Email, phone and payments are never shown.</p></div>
          </aside>
        </div>
      </section>
    </>
  );
}
