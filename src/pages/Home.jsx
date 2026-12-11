import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import Imigongo from '../components/Imigongo';
import { Avatar } from '../components/Common';
import { IconCamera, IconCup, IconFork, IconGem, IconLandmark, IconMoon, IconMountain } from '../components/Icons';
import { Faq, HomepageVideos } from '../components/Sections';
import { useSettings } from '../lib/settings';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { getEvents, getHosts, getMembers } from '../lib/api';
import { dayNum, formatDate, formatTime } from '../lib/format';
import { CATEGORIES, categoriesOf, categoryByKey } from '../lib/categories';
import { hostPlace } from '../lib/rwanda';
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
  const { user, profile, host, loading: authLoading } = useAuth();
  const [params] = useSearchParams();

  // Coming back from Google sign-in: jump to the section the person started in
  useEffect(() => {
    if (authLoading) return;
    const target = params.get('join') ? 'join' : params.get('host') ? 'host' : null;
    if (target) document.getElementById(target)?.scrollIntoView();
  }, [authLoading, params]);
  const members = useAsync(() => getMembers(200), []);
  const hosts = useAsync(getHosts, []);
  // Newest people with a photo: hosts first, then travelers (a host who also travels shows once)
  const hostUsers = new Set((hosts.data || []).map((h) => h.user_id));
  const monthPeople = [
    ...[...(hosts.data || [])].reverse().filter((h) => h.photo_url).slice(0, 2)
      .map((h) => ({ key: `h${h.id}`, name: h.name.split(' ')[0], photo: h.photo_url, role: 'Host', place: hostPlace(h), href: `/hosts/${h.slug || h.id}` })),
    ...(members.data || []).filter((m) => m.avatar_url && !hostUsers.has(m.id)).slice(0, 2)
      .map((m) => ({ key: `m${m.id}`, name: m.first_name, photo: m.avatar_url, role: 'Traveler', place: m.home_city || m.country || 'Traveler', href: m.slug ? `/travelers/${m.slug}` : '/people' })),
  ];
  // Ineza demo: a labeled sample match. Rukundo is the mockup's example host;
  // fall back to the first approved host with a photo. Nothing here is live matching.
  const demoHost = (hosts.data || []).find((h) => (h.name || '').startsWith('Rukundo')) || (hosts.data || []).find((h) => h.photo_url) || null;
  const demoShared = categoriesOf(profile || {}).map((k) => categoryByKey(k)?.label).filter(Boolean).slice(0, 3);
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
          <HeroTitle text={settings.hero_title} />
          <p className="hero-sub">{settings.hero_subtitle}</p>
          <div className="hero-ctas">
            <Link to="/join" className="btn btn--amber">Join free</Link>
            <a href="#how" className="btn btn--ghost-light">How it works</a>
          </div>
          {monthPeople.length > 0 && (
            <div className="hero-faces">
              {monthPeople.map((x) => (
                <Link key={x.key} to={x.href} className="hero-face">
                  <Avatar src={x.photo} name={x.name} />
                  <span><b>{x.name}</b><span>{x.role} · {x.place}</span></span>
                </Link>
              ))}
            </div>
          )}
          <p className="hero-faces__cap">Real faces first — hosts &amp; travelers you could meet this week.</p>
        </div>
      </section>
      <Imigongo />

      {/* 2. WHAT'S ON */}
      <WhatsOnStrip />

      {/* 3. PRODUCTS: three ways to go together */}
      <section className="section" id="products" aria-labelledby="products-title">
        <div className="container">
          <div className="section-head section-head--center">
            <h2 id="products-title">Three ways to go together</h2>
            <p>Travel products, in person — never dating, never a crowd.</p>
          </div>
          <div className="product-grid">
            <Link to="/trips" className="card product-card">
              <img src="/media/community-hikers.jpg" alt="Small-group trip on a hiking trail" loading="lazy" />
              <span className="product-card__body">
                <span className="kicker">Trips</span>
                <h3>Go together.</h3>
                <p>Small-group trips, max 15, led by a young local host.</p>
                <span className="link-arrow">Find your trip →</span>
              </span>
            </Link>
            <Link to="/feed" className="card product-card">
              <img src="/media/meetups-jennifer.jpg" alt="Jennifer, a traveler, relaxing outdoors at a meetup" loading="lazy" />
              <span className="product-card__body">
                <span className="kicker">Meetups</span>
                <h3>Meet your people.</h3>
                <p>In-person meetups with locals and fellow travelers — coffee, food, walks, hikes, nights out.</p>
                <span className="link-arrow">Find your people →</span>
              </span>
            </Link>
            <Link to="/hosts" className="card product-card">
              <img src="/media/hosts-art.webp" className="product-card__img--top" alt="A local host showing travelers around" loading="lazy" />
              <span className="product-card__body">
                <span className="kicker">Book a host</span>
                <h3>A local, by the hour.</h3>
                <p>Book a verified young host for a food tour, a walk, a bike ride, language help, or coffee together.</p>
                <span className="link-arrow">Find your host →</span>
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* 4. COMMUNITIES: the circle showcase, then real people */}
      <section className="section section--sand" id="communities" ref={communityRef}>
        <div className="container">
          <div className="section-head section-head--center">
            <span className="kicker">Communities</span>
            <h2>Vibe Your Vibes</h2>
            <p>Make New Friends In Our Communities</p>
            <p>Seven communities, each with its own color, its own people, and plans that turn posts into trips, events, and meeting up.</p>
          </div>
          <div className="circle-showcase" role="group" aria-label="Our seven communities">
            <span className="circle-orbit circle-orbit--outer" aria-hidden="true" />
            <span className="circle-orbit circle-orbit--inner" aria-hidden="true" />
            <div className="circle-tiles">
              {CATEGORIES.map((cat, i) => {
                const angle = -90 + (i * 360) / CATEGORIES.length;
                const label = cat.label === 'Cultural enthusiasts' ? 'Culture' : cat.label === 'Coffee mates' ? 'Coffee' : cat.label;
                return (
                  <span key={cat.key} className="circle-tile" style={{ '--a': `${angle}deg`, '--a-neg': `${-angle}deg` }}>
                    <span className="circle-tile__spin">
                      <span className="circle-tile__drift" style={{ '--i': i }}>
                        <Link to={user ? `/communities/${cat.group}` : `/join?next=${encodeURIComponent(`/communities/${cat.group}`)}`} className="circle-tile__link">
                          <span className="circle-tile__photo" style={{ borderColor: cat.accent }}>
                            <img src={cat.cover} alt={`${cat.label} — community cover`} loading="lazy" />
                            <span className="circle-tile__icon" style={{ background: cat.accent, color: cat.accentInk }}>{VIBE_ICONS[cat.key]}</span>
                          </span>
                          <span className="circle-tile__name">{label}</span>
                        </Link>
                      </span>
                    </span>
                  </span>
                );
              })}
            </div>
            <div className="circle-center" aria-hidden="true" />
            <Link to="/communities" className="btn btn--amber circle-cta">Find your vibe</Link>
          </div>
          <p className="circle-cap">Your people are in the circle</p>
          <div
            className={`month-card month-card--center reveal${communityInView ? ' is-in' : ''}`}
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
          <HomepageVideos />
        </div>
      </section>

      {/* 5. HOW IT WORKS */}
      <section className="section" id="how">
        <div className="container">
          <div className="section-head section-head--center">
            <h2>How it works</h2>
            <p>Three steps. That’s the whole thing.</p>
          </div>
          <ol className="how-steps">
            <li className="card">
              <span className="how-steps__num" aria-hidden="true">1</span>
              <h3>Pick your vibe</h3>
              <p>Tell us what you love — hiking, food, coffee, creating, the night. That’s your vibe.</p>
            </li>
            <li className="card">
              <span className="how-steps__num" aria-hidden="true">2</span>
              <img className="ineza-avatar ineza-avatar--sm" src="/media/ineza-avatar.jpg" alt="Ineza, ZaNiheza's AI agent" loading="lazy" />
              <h3>Our AI agent Ineza matches you</h3>
              <p>Ineza matches you with verified hosts and fellow travelers who share it — by interests, towns, and dates.</p>
              <p className="small muted">Ineza means goodness in Kinyarwanda.</p>
            </li>
            <li className="card">
              <span className="how-steps__num" aria-hidden="true">3</span>
              <h3>Follow, then go together</h3>
              <p>Follow your matches, join their trip or meetup, and meet in person.</p>
            </li>
          </ol>
          <div className="why-strip" aria-label="Why join ZaNiheza">
            <span><b>Youth local hosts</b> — verified, ID + live check</span>
            <span><b>Matched by Ineza</b> by interest</span>
            <span><b>In person</b> — real connection</span>
          </div>
        </div>
      </section>

      {/* 6. INEZA DEMO — a labeled sample match, not live matching */}
      <section className="section section--sand" id="ineza-demo" aria-labelledby="ineza-demo-title">
        <div className="container narrow">
          <div className="section-head section-head--center">
            <img className="ineza-avatar ineza-avatar--lg" src="/media/ineza-avatar.jpg" alt="Ineza, ZaNiheza's AI agent" loading="lazy" />
            <p className="ineza-label">Ineza · AI agent</p>
            <h2 id="ineza-demo-title">Our AI agent Ineza matches you with hosts who share your interests.</h2>
            <p>Pick your vibe and Ineza matches you with hosts and fellow travelers who love the same things. Follow them, then go together.</p>
          </div>
          {demoHost && (
            <div className="ineza-demo">
              <span className="ineza-demo__sample">Sample match</span>
              <Link to={`/hosts/${demoHost.slug || demoHost.id}`} className="ineza-demo__card">
                <Avatar src={demoHost.photo_url} name={demoHost.name} size="avatar--xl" />
                <span className="ineza-demo__who">
                  <strong>{demoHost.name}</strong>
                  <span className="small muted">Host · {hostPlace(demoHost)}</span>
                </span>
                <span className="match-badge"><span aria-hidden="true">✦</span><b>94%</b> Ineza match</span>
                {demoShared.length > 0 && <span className="small">You both love {demoShared.join(' / ')}</span>}
              </Link>
              <p className="small muted" style={{ margin: 0 }}>Sample match — yours is built from your vibe, towns, and dates.</p>
            </div>
          )}
        </div>
      </section>

      {/* 7. FAQ */}
      <section className="section" id="faq">
        <div className="container narrow">
          <div className="section-head section-head--center">
            <span className="kicker">FAQ</span>
            <h2>Questions, answered</h2>
          </div>
          <Faq />
        </div>
      </section>

      {/* 8. CLOSING LINE */}
      <section className="closing">
        <div className="container closing__inner">
          <h2>Travel with people, not crowds.</h2>
          <p>Join free — pick your vibe, get matched, and go together.</p>
          <div className="hero-ctas">
            <Link to="/join" className="btn btn--amber">Join free</Link>
            <Link to="/communities" className="btn btn--outline">See the communities</Link>
          </div>
        </div>
      </section>
    </>
  );
}
