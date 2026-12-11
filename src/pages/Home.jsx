import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import Imigongo from '../components/Imigongo';
import { Avatar } from '../components/Common';
import { IconCamera, IconCup, IconFork, IconGem, IconLandmark, IconMoon, IconMountain } from '../components/Icons';
import FollowButton from '../components/FollowButton';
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

// Hero ring (P0 live, Dec 11): the seven communities orbit in the hero —
// bigger, animated, the hero visual. No center button, no connecting lines.
// The ring turns once every 40s; each tile counter-rotates so its photo and
// label stay upright. A spotlight travels around the ring: each tile in turn
// zooms forward with a halo in its own color, then settles as the next one
// comes forth. Hovering or tabbing to the ring pauses it.
function HeroRing({ user }) {
  return (
    <div className="hero-ring" role="group" aria-label="Our seven communities">
      <div className="hero-ring__tiles">
        {CATEGORIES.map((cat, i) => {
          const angle = -90 + (i * 360) / CATEGORIES.length;
          const label = cat.label === 'Cultural enthusiasts' ? 'Culture' : cat.label === 'Coffee mates' ? 'Coffee' : cat.label;
          return (
            <span key={cat.key} className="hero-ring__tile" style={{ '--a': `${angle}deg`, '--a-neg': `${-angle}deg`, '--i': i, '--accent': cat.accent }}>
              <span className="hero-ring__spin">
                <span className="hero-ring__spot">
                  <Link to={user ? `/communities/${cat.group}` : `/join?next=${encodeURIComponent(`/communities/${cat.group}`)}`} className="hero-ring__link">
                    <span className="hero-ring__photo" style={{ borderColor: cat.accent }}>
                      <img src={cat.cover} alt={`${cat.label} — community cover`} loading="lazy" />
                      <span className="hero-ring__icon" style={{ background: cat.accent, color: cat.accentInk }}>{VIBE_ICONS[cat.key]}</span>
                    </span>
                    <span className="hero-ring__name">{label}</span>
                  </Link>
                </span>
              </span>
            </span>
          );
        })}
      </div>
    </div>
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
  // Reason chips for the sample match card: shared vibes when both sides have
  // them, else the host's own, else the traveler's. Real data only, never invented.
  const hostCats = categoriesOf(demoHost || {}).map((k) => categoryByKey(k)?.label).filter(Boolean);
  const userCats = categoriesOf(profile || {}).map((k) => categoryByKey(k)?.label).filter(Boolean);
  const sharedCats = userCats.filter((l) => hostCats.includes(l));
  const loveChips = (sharedCats.length ? sharedCats : hostCats.length ? hostCats : userCats).slice(0, 3);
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

  return (
    <>
      <Seo
        jsonLd={{
          '@context': 'https://schema.org', '@type': 'Organization', name: 'ZaNiheza', url: SITE,
          logo: `${SITE}/favicon/web-app-manifest-512x512.png`, description: SEO.description,
          sameAs: [settings.instagram_url, settings.tiktok_url, settings.linkedin_url].filter(Boolean),
        }}
      />

      {/* 1. HERO — two-column: text left, animated community ring right.
          No background picture (P0 live, Dec 11): the ring is the visual. */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="container hero-grid" id="hero-title">
          <div className="hero-copy">
            <HeroTitle text={settings.hero_title} />
            <p className="hero-sub">{settings.hero_subtitle}</p>
            <div className="hero-ctas">
              <Link to="/join" className="btn btn--amber">Join free</Link>
              <a href="#how" className="btn btn--ghost-light">How it works</a>
            </div>
          </div>
          <HeroRing user={user} />
          {monthPeople.length > 0 && (
            <div className="hero-faces-block">
              <div className="hero-faces">
                {monthPeople.map((x) => (
                  <Link key={x.key} to={x.href} className="hero-face">
                    <Avatar src={x.photo} name={x.name} />
                    <span><b>{x.name}</b><span>{x.role} · {x.place}</span></span>
                  </Link>
                ))}
              </div>
              <p className="hero-faces__cap">Real faces first — hosts &amp; travelers you could meet this week.</p>
            </div>
          )}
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
          {/* Product links off (P0 live, Dec 11): the "Find your trip / people /
              host" lines are hidden until those pages are ready — flip
              data-product-links to "on" to bring them back. */}
          <div className="product-grid" data-product-links="off">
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
            <h2>Find your vibe</h2>
            <p>Make New Friends In Our Communities</p>
            <p>Seven communities, each with its own color, its own people, and plans that turn posts into trips, events, and meeting up.</p>
          </div>
          {/* The community ring moved into the hero (P0 live, Dec 11) — the
              Communities section keeps the month card and videos below. */}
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

      {/* 6. INEZA — a labeled sample match, not live matching.
          Live AI matching needs trips to match and the ai-match function
          switched on (ANTHROPIC_API_KEY in Netlify); until then this card
          is the sample, and the dashboard falls back to the rule matcher. */}
      <section className="section section--navy ai-showcase" id="ineza-demo" aria-labelledby="ineza-demo-title">
        <div className="container ai-showcase__grid">
          <div className="ai-showcase__copy">
            <img className="ineza-avatar ineza-avatar--lg" src="/media/ineza-avatar.jpg" alt="Ineza, ZaNiheza's AI agent" loading="lazy" />
            <p className="ineza-label">Ineza · AI agent</p>
            <h2 id="ineza-demo-title">Ineza matches you with hosts who share your interests.</h2>
            <p>Pick your vibe and Ineza matches you with hosts and fellow travelers who love the same things. Follow them, then go together.</p>
            <div className="ai-showcase__vibes" aria-label="Vibes Ineza matches on">
              {CATEGORIES.map((cat) => {
                const label = cat.label === 'Cultural enthusiasts' ? 'Culture' : cat.label === 'Coffee mates' ? 'Coffee' : cat.label;
                return <span key={cat.key} className="ai-vibe" style={{ background: cat.accent, color: cat.accentInk }}>{label}</span>;
              })}
            </div>
          </div>
          {demoHost && (
            <div className="match-card">
              <div className="match-card__head">
                <span className="match-card__title"><span aria-hidden="true">✦</span> Matched by Ineza</span>
                <span className="match-card__score">94% match</span>
              </div>
              <div className="match-card__pair">
                <span className="match-person">
                  <span className="match-person__photo match-person__photo--you" aria-hidden="true">You</span>
                  <b>You</b>
                  <span>Traveler</span>
                </span>
                <span className="match-card__connector" aria-hidden="true"><i />Matched by Ineza<i /></span>
                <span className="match-person">
                  <Link to={`/hosts/${demoHost.slug || demoHost.id}`} className="match-person__photo" aria-label={`${demoHost.name}, host profile`}>
                    <Avatar src={demoHost.photo_url} name={demoHost.name} />
                  </Link>
                  <b>{demoHost.name.split(' ')[0]}</b>
                  <span>Host · ✓ Verified</span>
                </span>
              </div>
              {loveChips.length > 0 && (
                <div className="match-card__loves">
                  <p>You both love</p>
                  <div className="chips">{loveChips.map((l) => <span key={l} className="chip">{l}</span>)}</div>
                </div>
              )}
              <div className="match-card__trip">
                <p><strong>The trip you&rsquo;d go on together</strong></p>
                <p>Imigongo morning + Nyanza palace day · Sat · Small group · Max 15</p>
              </div>
              <div className="match-card__actions">
                <FollowButton userId={demoHost.user_id} label={`+ Follow ${demoHost.name.split(' ')[0]}`} />
                <Link to="/trips" className="btn btn--amber">See the trip →</Link>
              </div>
              <p className="match-card__foot">Sample match — yours is built from your vibe, towns, and dates.</p>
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
