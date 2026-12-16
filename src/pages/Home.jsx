import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { Avatar } from '../components/Common';
import {
  PictoEvents, PictoHeart, PictoLinkUp, PictoPeople, PictoVideo,
  PictoVibeCoffee, PictoVibeCreators, PictoVibeCulture, PictoVibeFood,
  PictoVibeHiking, PictoVibeNightlife, PictoVibePosh,
} from '../components/Icons';
import FollowButton from '../components/FollowButton';
import { useSettings } from '../lib/settings';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { getEvents, getHosts } from '../lib/api';
import { dayNum, formatDate, formatTime } from '../lib/format';
import { CATEGORIES, categoriesOf, categoryByKey } from '../lib/categories';
import { SEO } from '../lib/content';

const VIBE_ICONS = {
  hikers: <PictoVibeHiking />, foodies: <PictoVibeFood />, culture: <PictoVibeCulture />,
  posh: <PictoVibePosh />, coffee: <PictoVibeCoffee />, content: <PictoVibeCreators />,
  nightlife: <PictoVibeNightlife />,
};
const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
const vibeLabel = (cat) => (cat.label === 'Cultural enthusiasts' ? 'Culture' : cat.label === 'Coffee mates' ? 'Coffee' : cat.label);

// Our circle (Charles, 15 Dec 2026): the seven vibe photos orbit, connected
// by a dashed ring, with Link Up in the MIDDLE. Tiles counter-rotate so
// photos stay upright; hovering or tabbing pauses the ring.
function HeroRing({ user }) {
  return (
    <div className="hero-ring home-ring" role="group" aria-label="Our seven vibes, Link Up in the middle">
      <span className="home-ring__orbit" aria-hidden="true" />
      <div className="hero-ring__tiles">
        {CATEGORIES.map((cat, i) => {
          const angle = -90 + (i * 360) / CATEGORIES.length;
          return (
            <span key={cat.key} className="hero-ring__tile" style={{ '--a': `${angle}deg`, '--a-neg': `${-angle}deg`, '--i': i, '--accent': cat.accent }}>
              <span className="hero-ring__spin">
                <span className="hero-ring__spot">
                  <Link to={user ? `/communities/${cat.group}` : `/join?next=${encodeURIComponent(`/communities/${cat.group}`)}`} className="hero-ring__link" aria-label={`${vibeLabel(cat)} community`}>
                    <span className="hero-ring__photo" style={{ borderColor: cat.accent }}>
                      <img src={cat.cover} alt="" loading="lazy" />
                      <span className="hero-ring__icon home-ring__vibe" style={{ background: cat.accent, color: cat.accentInk }}>{VIBE_ICONS[cat.key]}</span>
                    </span>
                  </Link>
                </span>
              </span>
            </span>
          );
        })}
      </div>
      <Link to="/link-up" className="home-ring__center" aria-label="Explore Link Up">
        <PictoLinkUp />
        <b>Link Up</b>
      </Link>
    </div>
  );
}

function WhatsOnStrip() {
  const { data } = useAsync(() => getEvents({ limit: 4 }).catch(() => []), []);
  if (!data?.length) return null;
  return (
    <section className="section wo-strip" aria-labelledby="wo-title">
      <div className="container">
        <div className="section-head section-head--row">
          <h2 id="wo-title" style={{ margin: 0 }}>What&rsquo;s on</h2>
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

const SOCIAL_CARDS = [
  { icon: <PictoEvents />, title: 'Discover', text: 'Find events, activities and exciting things to do in your feed.', to: '/feed' },
  { icon: <PictoPeople />, title: 'Connect', text: 'Find people who share your passions and interests.', to: '/people' },
  { icon: <PictoVideo />, title: 'Share', text: "Post videos on your profile and show the world what you're into.", to: '/join' },
  { icon: <PictoHeart />, title: 'Belong', text: 'Join communities built around the things you love.', to: '/communities' },
];

export default function Home() {
  const { settings } = useSettings();
  const { user, profile } = useAuth();
  const hosts = useAsync(getHosts, []);
  // Ineza sample match: labeled sample, no fake percentage. Rukundo is the
  // mockup's example host; fall back to the first approved host with a photo.
  const demoHost = (hosts.data || []).find((h) => (h.name || '').startsWith('Rukundo')) || (hosts.data || []).find((h) => h.photo_url) || null;
  const hostCats = categoriesOf(demoHost || {}).map((k) => categoryByKey(k)).filter(Boolean).map(vibeLabel);
  const userCats = categoriesOf(profile || {}).map((k) => categoryByKey(k)).filter(Boolean).map(vibeLabel);
  const sharedCats = userCats.filter((l) => hostCats.includes(l));
  const loveChips = (sharedCats.length ? sharedCats : hostCats.length ? hostCats : ['Hiking', 'Food', 'Culture']).slice(0, 3);
  const demoName = demoHost ? demoHost.name.split(' ')[0] : 'Rukundo';

  return (
    <>
      <Seo
        jsonLd={{
          '@context': 'https://schema.org', '@type': 'Organization', name: 'ZaNiheza', url: SITE,
          logo: `${SITE}/favicon/web-app-manifest-512x512.png`, description: SEO.description,
          sameAs: [settings.instagram_url, settings.tiktok_url, settings.linkedin_url].filter(Boolean),
        }}
      />

      {/* HERO — navy, life happens together, our circle with Link Up middle */}
      <section className="hero home-hero" aria-labelledby="hero-title">
        <div className="container home-hero__inner">
          <p className="home-hero__pill">The social planning app</p>
          <h1 id="hero-title">Life happens <em>together.</em></h1>
          <p className="hero-sub home-hero__sub">Find people who share your vibe, discover what&rsquo;s happening, share your moments and link up in real life.</p>
          <div className="hero-ctas home-hero__ctas">
            <Link to="/join" className="btn btn--amber">Join free</Link>
            <Link to="/link-up" className="btn btn--ghost-light">Explore Link Up</Link>
          </div>
          <HeroRing user={user} />
        </div>
      </section>

      {/* YOUR KIND OF SOCIAL */}
      <section className="section" aria-labelledby="social-title">
        <div className="container">
          <div className="section-head section-head--center">
            <h2 id="social-title">Your kind of social.</h2>
            <p>More than connections. Moments worth sharing.</p>
          </div>
          <div className="home-social">
            {SOCIAL_CARDS.map((c) => (
              <Link key={c.title} to={c.to} className="card home-social__card">
                <span className="home-social__icon">{c.icon}</span>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
              </Link>
            ))}
            <Link to="/link-up" className="card home-social__card home-social__card--wide">
              <span className="home-social__icon">{<PictoLinkUp />}</span>
              <span>
                <h3>Link Up</h3>
                <p>See who&rsquo;s at events and join them in real time.</p>
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* MEET INEZA */}
      <section className="section section--navy ai-showcase" id="ineza" aria-labelledby="ineza-title">
        <div className="container ai-showcase__grid">
          <div className="ai-showcase__copy">
            <img className="ineza-avatar ineza-avatar--lg" src="/media/ineza-avatar.jpg" alt="Ineza, ZaNiheza's AI connection guide" loading="lazy" />
            <p className="ineza-label">Meet Ineza · Your AI connection guide</p>
            <h2 id="ineza-title">Find people who get you.</h2>
            <p>Tell Ineza what you love, and she&rsquo;ll help you discover people who share your vibe.</p>
            <div className="ai-showcase__vibes" aria-label="Vibes Ineza matches on">
              {CATEGORIES.map((cat) => (
                <span key={cat.key} className="ai-vibe" style={{ background: cat.accent, color: cat.accentInk }}>{vibeLabel(cat)}</span>
              ))}
            </div>
            <p className="small" style={{ marginTop: '1rem', color: '#c6d2e3' }}>Ineza means goodness in Kinyarwanda.</p>
          </div>
          <div className="match-card">
            <div className="match-card__head">
              <span className="match-card__title"><span aria-hidden="true">✦</span> Matched by Ineza</span>
            </div>
            <div className="match-card__pair">
              <span className="match-person">
                <span className="match-person__photo match-person__photo--you" aria-hidden="true">You</span>
                <b>You</b>
                <span>Member</span>
              </span>
              <span className="match-card__connector" aria-hidden="true"><i />Shared interests<i /></span>
              <span className="match-person">
                {demoHost ? (
                  <Link to={`/hosts/${demoHost.slug || demoHost.id}`} className="match-person__photo" aria-label={`${demoHost.name}, host profile`}>
                    <Avatar src={demoHost.photo_url} name={demoHost.name} />
                  </Link>
                ) : (
                  <span className="match-person__photo match-person__photo--you" aria-hidden="true">R</span>
                )}
                <b>{demoName}</b>
                <span>Host</span>
              </span>
            </div>
            <div className="match-card__loves">
              <p>You both love</p>
              <div className="chips">{loveChips.map((l) => <span key={l} className="chip">{l}</span>)}</div>
            </div>
            {demoHost?.user_id && (
              <div className="match-card__actions">
                <FollowButton userId={demoHost.user_id} label={`+ Follow ${demoName}`} />
                <Link to="/join" className="btn btn--amber">Join free</Link>
              </div>
            )}
            <p className="match-card__foot">Sample match — yours is built from your vibe.</p>
          </div>
        </div>
      </section>

      {/* MAKE MEMORIES TOGETHER */}
      <section className="section" aria-labelledby="memories-title">
        <div className="container">
          <div className="section-head section-head--center">
            <h2 id="memories-title">Make memories together.</h2>
            <p>Great experiences are even better with great company.</p>
          </div>
          <div className="product-grid home-memories">
            <Link to="/trips" className="card product-card">
              <img src="/media/community-hikers.jpg" alt="Members on a hiking trip together" loading="lazy" />
              <span className="product-card__body">
                <h3>Trips</h3>
                <p>Go together.</p>
              </span>
            </Link>
            <Link to="/events" className="card product-card">
              <img src="/media/home-events.jpg" alt="Friends dancing and laughing at a night event" loading="lazy" />
              <span className="product-card__body">
                <h3>Events</h3>
                <p>Join the fun.</p>
              </span>
            </Link>
            <Link to="/hosts" className="card product-card">
              <img src="/media/hosts-art.webp" className="product-card__img--top" alt="A youth local host with members" loading="lazy" />
              <span className="product-card__body">
                <h3>Hosts</h3>
                <p>Book an experience.</p>
              </span>
            </Link>
          </div>
        </div>
      </section>

      <WhatsOnStrip />

      {/* AMBER CTA */}
      <section className="home-cta" aria-labelledby="cta-title">
        <div className="container home-cta__inner">
          <h2 id="cta-title">Your people are out there.</h2>
          <p>It&rsquo;s time to link up.</p>
          <Link to="/join" className="btn btn--navy home-cta__btn">Join free</Link>
        </div>
      </section>
    </>
  );
}
