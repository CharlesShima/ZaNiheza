import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import Imigongo from '../components/Imigongo';
import { Avatar } from '../components/Common';
import { IconCamera, IconCup, IconFork, IconGem, IconLandmark, IconMoon, IconMountain } from '../components/Icons';
import { Faq, HomepageVideos, HostRule, HostSteps, TravelerSteps } from '../components/Sections';
import { useSettings, useContent } from '../lib/settings';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { getEvents, getGroupMemberIds, getGroups, getHosts, getMembers, getTrips } from '../lib/api';
import { dayNum, formatDate, formatTime } from '../lib/format';
import { CATEGORIES, categoriesOf } from '../lib/categories';
import { hostPlace } from '../lib/rwanda';
import { matchedTrips } from '../lib/match';
import { THEMES } from '../lib/content';
import { SEO } from '../lib/content';

const VIBE_ICONS = { hikers: <IconMountain />, foodies: <IconFork />, culture: <IconLandmark />, posh: <IconGem />, coffee: <IconCup />, content: <IconCamera />, nightlife: <IconMoon /> };
// Taglines live in src/lib/categories.js (`line`, interest-only) — one source of truth.

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');

function HeroTitle({ text }) {
  const words = String(text).trim().split(' ');
  if (words.length < 3) return <h1>{text}</h1>;
  return <h1>{words.slice(0, -2).join(' ')} <em>{words.slice(-2).join(' ')}</em></h1>;
}

// Counts up from 0 to the real number when the section scrolls into view
function CountUp({ value, start }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(value); return; }
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 800);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, value]);
  return <b>{n}</b>;
}

// The next few events, linking to the What's on page
function WhatsOnStrip() {
  const { data } = useAsync(() => getEvents({ limit: 4 }).catch(() => []), []);
  if (!data?.length) return null;
  return (
    <section className="section wo-strip" aria-labelledby="wo-title">
      <div className="container">
        <div className="section-head section-head--row">
          <h2 id="wo-title" style={{ margin: 0 }}>What’s on</h2>
          <Link to="/events" className="link-arrow">All events</Link>
        </div>
        <ul className="wo-strip__list">
          {data.map((e) => (
            <li key={e.id}>
              <Link to={`/events/${e.slug}`}>
                <span className="wo-strip__date"><b>{dayNum(e.starts_at)}</b>{formatDate(e.starts_at, { month: 'short' })}</span>
                <span className="wo-strip__text"><b>{e.title}</b><span>{formatTime(e.starts_at)} · {e.place || e.town}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function Home() {
  const { settings } = useSettings();
  const c = useContent();
  const { user, profile, host, loading: authLoading } = useAuth();
  const [params] = useSearchParams();
  const trips = useAsync(() => getTrips(), []);
  const pilots = { loading: trips.loading, data: (trips.data || []).filter((t) => t.is_pilot) };
  const upcoming = (trips.data || []).filter((t) => t.status === 'approved' && (!t.starts_at || new Date(t.starts_at) > new Date()));
  const matches = matchedTrips(profile, upcoming);

  // Coming back from Google sign-in: jump to the section the person started in
  useEffect(() => {
    if (authLoading) return;
    const target = params.get('join') ? 'join' : params.get('host') ? 'host' : null;
    if (target) document.getElementById(target)?.scrollIntoView();
  }, [authLoading, params]);
  const members = useAsync(() => getMembers(200), []);
  const hosts = useAsync(getHosts, []);
  const groups = useAsync(getGroups, []);
  // Joined member ids per community, in CATEGORIES order (null per community
  // until the group_member_ids function is deployed — see api.js).
  const joined = useAsync(() => Promise.all(CATEGORIES.map((c) => getGroupMemberIds(c.group))), []);
  // Newest people with a photo: hosts first, then travelers (a host who also travels shows once)
  const hostUsers = new Set((hosts.data || []).map((h) => h.user_id));
  const monthPeople = [
    ...[...(hosts.data || [])].reverse().filter((h) => h.photo_url).slice(0, 2)
      .map((h) => ({ key: `h${h.id}`, name: h.name.split(' ')[0], photo: h.photo_url, role: 'Host', place: hostPlace(h), href: `/hosts/${h.slug || h.id}` })),
    ...(members.data || []).filter((m) => m.avatar_url && !hostUsers.has(m.id)).slice(0, 2)
      .map((m) => ({ key: `m${m.id}`, name: m.first_name, photo: m.avatar_url, role: 'Traveler', place: m.home_city || m.country || 'Traveler', href: m.slug ? `/travelers/${m.slug}` : '/people' })),
  ];
  // Community section animation: reveal on scroll, rotating host spotlight
  const communityRef = useRef(null);
  const [communityInView, setCommunityInView] = useState(false);
  useEffect(() => {
    const el = communityRef.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { setCommunityInView(true); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setCommunityInView(true); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(el);
    const fallback = setTimeout(() => setCommunityInView(true), 2000);
    return () => { io.disconnect(); clearTimeout(fallback); };
  }, []);
  const [spot, setSpot] = useState(0);
  const [spotPaused, setSpotPaused] = useState(false);
  useEffect(() => {
    if (spotPaused || monthPeople.length < 2) return;
    const id = setInterval(() => setSpot((s) => (s + 1) % monthPeople.length), 2600);
    return () => clearInterval(id);
  }, [spotPaused, monthPeople.length]);
  const custom = settings.hero_image_url;

  return (
    <>
      <Seo
        jsonLd={{
          '@context': 'https://schema.org', '@type': 'Organization', name: 'ZaNiheza', url: SITE,
          logo: `${SITE}/favicon/web-app-manifest-512x512.png`, description: SEO.description,
          sameAs: [settings.instagram_url, settings.tiktok_url, settings.linkedin_url].filter(Boolean),
        }}
      />

      {/* 1. HERO */}
      <section className="hero" aria-labelledby="hero-title">
        {custom ? (
          <img className="hero-bg" src={custom} alt="" fetchpriority="high" style={{ objectPosition: settings.hero_position || 'center 30%' }} />
        ) : (
          <picture>
            <source media="(max-width: 760px)" srcSet="/media/hero-kigali-mobile.webp" />
            <img className="hero-bg" src="/media/hero-kigali.webp" alt="" fetchpriority="high" style={{ objectPosition: 'center 30%' }} />
          </picture>
        )}
        <div className="container hero-inner" id="hero-title">
          <span className="badge-pill"><i aria-hidden="true" />{c.hero_kicker}</span>
          <HeroTitle text={settings.hero_title} />
          <p className="hero-sub">{settings.hero_subtitle}</p>
          <div className="hero-ctas">
            <Link to="/join" className="btn btn--amber">Join now, it’s free</Link>
            <Link to="/trips" className="btn btn--ghost-light">Browse Trips</Link>
          </div>
          <div className="hero-stats" aria-label="Launch facts">
            <div><strong>3</strong><span>pilot Trips</span></div>
            <div><strong>15</strong><span>seats per Trip</span></div>
            <div><strong>2–3</strong><span>Trips a month</span></div>
          </div>
        </div>
      </section>
      <Imigongo />

      {/* 2. COMMUNITY FIRST: interest categories, then real people */}
      <WhatsOnStrip />

      <section className="section section--sand" id="community" ref={communityRef}>
        <div className="container">
          <div className="section-head">
            <span className="kicker">Communities</span>
            <h2>AI matches you with hosts who share your interests.</h2>
            <p>Pick your vibe and we match you with hosts and fellow travelers who love the same things. Follow them, then go together.</p>
          </div>
          <div className="community-grid">
            <div className="vibe-grid">
              {CATEGORIES.map((cat, i) => {
                const people = [...(hosts.data || []), ...(members.data || [])].filter((x) => categoriesOf(x).includes(cat.key));
                // One true count: the joined-member count from getGroups — the
                // same number the community page, its People tab and the
                // Communities slider show. Faces are the joined members too
                // (interest-matched faces until group_member_ids is deployed).
                const groupRow = (groups.data || []).find((g) => g.slug === cat.group);
                const count = groupRow?.members ?? null;
                const ids = joined.data?.[i];
                const faces = ids ? [...(hosts.data || []), ...(members.data || [])].filter((x) => ids.includes(x.user_id || x.id)) : people;
                return (
                  <Link key={cat.key} to={user ? `/communities/${cat.group}` : `/join?next=${encodeURIComponent(`/communities/${cat.group}`)}`} className={`vibe-card reveal${communityInView ? ' is-in' : ''}`} style={{ '--i': i }}>
                    {cat.cover ? (
                      <span className="vibe-card__media" style={{ backgroundImage: `url(${cat.cover})` }}>
                        <img src={cat.cover} alt={`${cat.label} — community cover`} loading="lazy" />
                        <span className="vibe-card__icon vibe-card__icon--in-photo" style={{ background: cat.accent, color: cat.accentInk }}>{VIBE_ICONS[cat.key]}</span>
                      </span>
                    ) : (
                      <span className="vibe-card__icon" style={{ background: cat.accent, color: cat.accentInk }}>{VIBE_ICONS[cat.key]}</span>
                    )}
                    <strong>{cat.label}</strong>
                    <span className="vibe-card__line">{cat.line}</span>
                    {count !== null && (
                      <span className="vibe-card__faces" aria-label={`${count} ${count === 1 ? 'person' : 'people'}`}>
                        {faces.slice(0, 3).map((x) => <Avatar key={x.id} src={x.photo_url || x.avatar_url} illustration={x.avatar_illustration} name={x.name || x.first_name} size="sm" />)}
                        <CountUp value={count} start={communityInView} />
                      </span>
                    )}
                    <span className="vibe-card__go">Join {cat.label.split(' ')[0]} →</span>
                  </Link>
                );
              })}
            </div>
            <div className="stack">
              <div
                className={`month-card reveal${communityInView ? ' is-in' : ''}`}
                style={{ '--i': 6 }}
                onMouseEnter={() => setSpotPaused(true)}
                onMouseLeave={() => setSpotPaused(false)}
                onFocus={() => setSpotPaused(true)}
                onBlur={() => setSpotPaused(false)}
              >
                <h3>Hosts and travelers this month</h3>
                {monthPeople.length ? (
                  <ul className="month-people">
                    {monthPeople.map((x, idx) => (
                      <li key={x.key} className={spot === idx && monthPeople.length > 1 ? 'is-spot' : ''}>
                        <Link to={x.href}><Avatar src={x.photo} name={x.name} /><span><b>{x.name}</b><span>{x.role} · {x.place}</span></span></Link>
                      </li>
                    ))}
                  </ul>
                ) : <p>New hosts and travelers appear here as they join.</p>}
                <Link to="/people" className="btn btn--amber btn--block btn--shine">Swipe through People</Link>
              </div>
            </div>
          </div>
          <HomepageVideos />
        </div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section className="section" id="how">
        <div className="container">
          <div className="section-head section-head--center">
            <span className="kicker">Simple by design</span>
            <h2>{c.how_title}</h2>
            <p>Joining, hosting and booking all happen here on the platform.</p>
          </div>
          <div className="paths">
            <div className="card path">
              <h3>For travelers <span className="path-tag">Join, browse, book</span></h3>
              <TravelerSteps />
            </div>
            <div className="card path">
              <h3>For hosts <span className="path-tag">Profile, vetting, Trips</span></h3>
              <HostSteps />
              <HostRule />
            </div>
          </div>
        </div>
      </section>

      {/* 4. FAQ */}
      <section className="section" id="faq">
        <div className="container narrow">
          <div className="section-head section-head--center">
            <span className="kicker">FAQ</span>
            <h2>Questions, answered</h2>
          </div>
          <Faq />
        </div>
      </section>

      {/* 5. CLOSING LINE */}
      <section className="closing">
        <div className="container closing__inner">
          <h2>Hosts are waiting to make your trip unforgettable.</h2>
          <div className="hero-ctas">
            <Link to="/join" className="btn btn--amber">Join free</Link>
            <Link to="/trips" className="btn btn--outline">Browse Trips</Link>
          </div>
        </div>
      </section>
    </>
  );
}
