import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import FollowButton from '../components/FollowButton';
import { IconCamera, IconCup, IconFork, IconGem, IconHome, IconLandmark, IconMountain, IconPin, IconPlane, IconUsers } from '../components/Icons';
import { useAsync } from '../lib/useAsync';
import { getHosts, getMembers, getTrips } from '../lib/api';
import { useAuth } from '../lib/auth';
import { CATEGORIES, categoriesOf } from '../lib/categories';
import { avatarSrc } from '../lib/avatars';
import { orderPeople } from '../lib/people';
import { hostPlace } from '../lib/rwanda';
import { formatDate, initials } from '../lib/format';

const CAT_ICONS = { hikers: <IconMountain />, foodies: <IconFork />, culture: <IconLandmark />, posh: <IconGem />, coffee: <IconCup />, content: <IconCamera /> };
const today = () => new Date().toISOString().slice(0, 10);

// One card per person: a host who also travels appears once, as a host.
// Shared with the per-community pages (src/pages/CommunityPage.jsx).
export function buildPeople(hosts, members, trips) {
  const memberById = Object.fromEntries(members.map((m) => [m.id, m]));
  const nextTrip = {};
  trips.filter((t) => t.status === 'approved' && t.host_id && t.starts_at && new Date(t.starts_at) > new Date())
    .forEach((t) => { if (!nextTrip[t.host_id] || t.starts_at < nextTrip[t.host_id].starts_at) nextTrip[t.host_id] = t; });
  const t0 = today();
  const hostCards = hosts.map((h) => {
    const m = memberById[h.user_id];
    const cats = [...new Set([...categoriesOf(h), ...(m ? categoriesOf(m) : [])])];
    const nt = nextTrip[h.id];
    return {
      key: `h-${h.id}`, userId: h.user_id, role: 'host', alsoTravels: Boolean(m && (m.towns?.length || m.rwanda_from)), name: h.name, photo: h.featured_photo || h.photo_url, illustration: m?.avatar_illustration || null,
      place: `Hosts in ${hostPlace(h)}${h.home_country && h.home_country !== 'Rwanda' ? `, from ${h.home_country}` : ''}`,
      cats, towns: [h.town, ...(m?.towns || [])].filter(Boolean), now: true,
      extra: nt ? `Next Trip: ${nt.title}, ${formatDate(nt.starts_at, { day: 'numeric', month: 'short' })}` : 'New host: first Trips coming soon',
      href: `/hosts/${h.slug || h.id}`, cta: 'See Trips and book',
    };
  });
  const travelerCards = members.filter((m) => !m.is_host).map((m) => {
    const now = m.rwanda_from && m.rwanda_from <= t0 && (m.rwanda_to || m.rwanda_from) >= t0;
    const coming = m.rwanda_from && m.rwanda_from > t0;
    return {
      key: `t-${m.id}`, userId: m.id, role: 'traveler', name: m.first_name || 'Traveler', photo: m.featured_photo || m.avatar_url, illustration: m.avatar_illustration || null,
      place: [m.home_city, m.country].filter(Boolean).length ? `From ${[m.home_city, m.country].filter(Boolean).join(', ')}` : 'ZaNiheza traveler',
      cats: categoriesOf(m), towns: m.towns || [], now,
      extra: now ? `In Rwanda now, until ${formatDate(m.rwanda_to || m.rwanda_from, { day: 'numeric', month: 'short' })}`
        : coming ? `Coming to Rwanda ${formatDate(m.rwanda_from, { day: 'numeric', month: 'short' })}` : m.buddy_matching ? 'Looking for a travel buddy' : '',
      href: m.slug ? `/travelers/${m.slug}` : '#', cta: 'View profile',
    };
  });
  // Photo profiles first, then illustrated avatars, then initials — a real photo is
  // what people meet in person, so it always leads. Within the photo tier the
  // first card rotates once a day (see src/lib/people.js), so the featured
  // person changes instead of always being the same member.
  const rankedHosts = orderPeople(hostCards);
  const rankedTravelers = orderPeople(travelerCards);
  // Interleave hosts and travelers so both appear early
  const out = [];
  for (let i = 0; i < Math.max(rankedHosts.length, rankedTravelers.length); i++) {
    if (rankedHosts[i]) out.push(rankedHosts[i]);
    if (rankedTravelers[i]) out.push(rankedTravelers[i]);
  }
  return out;
}

function Card({ p, size = 'main' }) {
  const catLabels = p.cats.map((c) => CATEGORIES.find((x) => x.key === c)?.tag).filter(Boolean);
  return (
    <article className={`swipe-card swipe-card--${size}`}>
      {p.photo ? <img className="swipe-photo" src={p.photo} alt="" /> : p.illustration ? <img className="swipe-photo swipe-photo--illustration" src={avatarSrc(p.illustration)} alt="Illustrated avatar — not a photo" /> : <span className="swipe-photo swipe-photo--empty" aria-hidden="true">{initials(p.name)}</span>}
      <div className="swipe-shade" />
      {size === 'main' && (
        <div className="swipe-top">
          <span className={`role-pill role-pill--${p.role}`}>{p.role === 'host' ? (p.alsoTravels ? 'Host & Traveler · Trips to book' : 'Host · Trips to book') : 'Traveler'}</span>
          <FollowButton userId={p.userId} className="follow-btn--light" />
        </div>
      )}
      <div className="swipe-body">
        {size !== 'main' && <span className="small" style={{ color: '#d9e2ef', fontWeight: 700 }}>{p.role === 'host' ? 'Host' : 'Traveler'}</span>}
        <h2>{p.name}</h2>
        {size === 'main' && (
          <>
            <p>{p.place}</p>
            {catLabels.length > 0 && <div className="chips">{catLabels.slice(0, 3).map((t) => <span key={t} className="chip chip--glass">{t}</span>)}</div>}
            {p.extra && <p className="swipe-extra">{p.extra}</p>}
            <Link to={p.href} className="btn btn--amber btn--block">{p.cta}</Link>
          </>
        )}
      </div>
    </article>
  );
}

export default function Community() {
  const { profile } = useAuth();
  const hosts = useAsync(() => getHosts().catch(() => []), []);
  const members = useAsync(() => getMembers().catch(() => []), []);
  const trips = useAsync(() => getTrips().catch(() => []), []);
  const [filter, setFilter] = useState('all');
  const [index, setIndex] = useState(0);
  const touch = useRef(null);

  const people = useMemo(() => buildPeople(hosts.data || [], members.data || [], trips.data || []), [hosts.data, members.data, trips.data]);
  const myCats = useMemo(() => categoriesOf(profile), [profile]);

  const bubbles = useMemo(() => {
    const towns = {};
    people.forEach((p) => p.towns.forEach((t) => { towns[t] = (towns[t] || 0) + 1; }));
    const topTowns = Object.entries(towns).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t);
    const cats = [...CATEGORIES].sort((a, b) => (myCats.includes(b.key) ? 1 : 0) - (myCats.includes(a.key) ? 1 : 0));
    const list = [
      { key: 'all', label: 'Everyone', icon: <IconUsers />, test: () => true },
      { key: 'hosts', label: 'Hosts', icon: <IconHome />, test: (p) => p.role === 'host' },
      { key: 'travelers', label: 'Travelers', icon: <IconPlane />, test: (p) => p.role === 'traveler' || p.alsoTravels },
      { key: 'now', label: 'In Rwanda now', icon: <IconPin />, test: (p) => p.now },
      ...cats.map((c) => ({ key: c.key, label: c.label, icon: CAT_ICONS[c.key], mine: myCats.includes(c.key), test: (p) => p.cats.includes(c.key) })),
      ...topTowns.map((t) => ({ key: `town:${t}`, label: t, icon: <span className="bubble-town">{t.slice(0, 3).toUpperCase()}</span>, test: (p) => p.towns.includes(t) })),
    ];
    return list.filter((b) => b.key === 'all' || people.some(b.test));
  }, [people, myCats]);

  const active = bubbles.find((b) => b.key === filter) || bubbles[0];
  const shown = people.filter(active.test);
  const n = shown.length;
  const i = n ? ((index % n) + n) % n : 0;
  const move = (d) => setIndex((x) => x + d);

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, []);

  const loading = hosts.loading || members.loading;
  return (
    <>
      <Seo title="People" description="Meet ZaNiheza travelers and youth hosts in Rwanda: hikers, foodies, culture lovers, coffee mates and creators. Follow the people you’d love to meet." />
      <section className="community-stage">
        <div className="container">
          <h1>People</h1>
          <p className="community-sub">Travelers and hosts. Follow the people you’d love to meet.</p>
          <div className="bubbles" role="group" aria-label="Show people">
            {bubbles.map((b) => (
              <button key={b.key} type="button" className={`bubble ${active.key === b.key ? 'is-on' : ''} ${b.key === 'travelers' ? 'bubble--white' : ''}`} aria-pressed={active.key === b.key} onClick={() => { setFilter(b.key); setIndex(0); }}>
                <span className="bubble-ring">{b.icon}{b.mine && <i className="bubble-you" title="You" aria-label="includes you" />}</span>
                <span className="bubble-label">{b.label}</span>
              </button>
            ))}
          </div>

          {loading ? <Loading /> : n === 0 ? (
            <div className="empty" style={{ background: 'rgba(255,255,255,.06)', color: '#d9e2ef', marginTop: '1.5rem' }}>
              <strong style={{ color: '#fff' }}>Our first members are joining now</strong>
              <Link to="/join" style={{ color: '#feac2c' }}>Join free</Link> and your card appears here.
            </div>
          ) : (
            <div className="swipe-stage"
              onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1); touch.current = null; }}>
              <button type="button" className="swipe-arrow" aria-label="Previous person" onClick={() => move(-1)}>‹</button>
              {n > 2 && <button type="button" className="swipe-side" onClick={() => move(-1)} aria-label={`Previous: ${shown[(i - 1 + n) % n].name}`}><Card p={shown[(i - 1 + n) % n]} size="side" /></button>}
              <Card key={shown[i].key} p={shown[i]} />
              {n > 1 && <button type="button" className="swipe-side" onClick={() => move(1)} aria-label={`Next: ${shown[(i + 1) % n].name}`}><Card p={shown[(i + 1) % n]} size="side" /></button>}
              <button type="button" className="swipe-arrow" aria-label="Next person" onClick={() => move(1)}>›</button>
            </div>
          )}
          {n > 0 && <p className="swipe-count">{i + 1} of {n}</p>}
        </div>
      </section>
    </>
  );
}
