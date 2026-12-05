import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { FollowersCount } from '../components/Followers';
import PhotoGallery from '../components/PhotoGallery';
import { Loading, ReviewCard } from '../components/Common';
import FollowButton from '../components/FollowButton';
import { useAsync } from '../lib/useAsync';
import { getFollowCounts, getFollowedHosts, getGoing, getReviewsBy, getTraveler } from '../lib/api';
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
      <section className="host-hero">
        <div className="container host-hero__inner">
          {m.avatar_url ? <img className="host-photo" src={m.avatar_url} alt={m.first_name} /> : <span className="host-photo host-photo--empty" aria-hidden="true">{initials(m.first_name)}</span>}
          <div className="stack" style={{ gap: '.6rem', flex: '1 1 340px', minWidth: 0 }}>
            <span className="role-pill role-pill--traveler-outline">Traveler</span>
            <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.4rem)', margin: 0 }}>{m.first_name}</h1>
            <p className="lead" style={{ margin: 0, color: 'var(--ink)' }}>
              {from && <>From <strong>{from}</strong>. </>}{dates && <>In Rwanda <strong>{dates}</strong></>}
            </p>
            <div className="counts">
              <FollowersCount userId={m.id} count={Number(c.followers) + delta} />
              <span><b>{c.following}</b> following</span>
            </div>
          </div>
          <div className="stack" style={{ gap: '.4rem', justifyItems: 'center' }}>
            <FollowButton userId={m.id} className="follow-btn--big" onChange={(d) => setDelta((x) => x + d)} />
            {m.buddy_matching && <span className="small">Open to a travel buddy</span>}
          </div>
        </div>
      </section>
      <section className="section" style={{ paddingTop: '2.25rem' }}>
        <div className="container detail">
          <div className="stack" style={{ gap: '1.75rem' }}>
            <PhotoGallery photos={m.gallery || []} featured={m.featured_photo} name={m.first_name} />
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
              <h2 style={{ fontSize: '1.5rem' }}>Reviews</h2>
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
