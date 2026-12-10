import { useRef } from 'react';
import { Link } from 'react-router-dom';
import FollowButton from './FollowButton';
import { avatarSrc } from '../lib/avatars';
import { CATEGORIES } from '../lib/categories';
import { initials } from '../lib/format';

// People, redesigned: photo-led, as slides.
// The day's first person (orderPeople already put them first, and the rotation
// changes who that is daily) gets a big featured hero; everyone else is a
// swipeable slide — one person card at a time on phones (Tinder-style, like the
// Communities slider), a swipeable row with arrows on computers. The order is
// whatever the caller passed in: callers run orderPeople (real photo, then
// illustrated avatar, then initials) before rendering, so good pictures
// always lead.
function PersonPhoto({ p, className }) {
  if (p.photo) return <img className={className} src={p.photo} alt="" loading="lazy" />;
  if (p.illustration) return <img className={`${className} ${className}--illustration`} src={avatarSrc(p.illustration)} alt="Illustrated avatar — not a photo" loading="lazy" />;
  return <span className={`${className} ${className}--empty`} aria-hidden="true">{initials(p.name)}</span>;
}

function VibeChips({ cats, max = 3 }) {
  const labels = (cats || []).map((c) => CATEGORIES.find((x) => x.key === c)?.tag).filter(Boolean).slice(0, max);
  if (!labels.length) return null;
  return <span className="people-chips">{labels.map((t) => <span key={t} className="chip">{t}</span>)}</span>;
}

function RolePill({ p }) {
  return <span className={`role-pill role-pill--${p.role}`}>{p.role === 'host' ? (p.alsoTravels ? 'Host & Traveler' : 'Host') : 'Traveler'}</span>;
}

export default function PeopleGrid({ people }) {
  if (!people?.length) return null;
  const [first, ...rest] = people;
  const trackRef = useRef(null);
  const slide = (dir) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector('.person-photo-card');
    const step = card ? card.offsetWidth + 16 : track.clientWidth;
    track.scrollBy({ left: dir * step, behavior: 'smooth' });
  };
  return (
    <div className="people">
      <article className="people-hero">
        <Link to={first.href} className="people-hero__photo" aria-label={`${first.name} — view profile`}>
          <PersonPhoto p={first} className="people-hero__img" />
          <span className="people-hero__shade" aria-hidden="true" />
        </Link>
        <div className="people-hero__body">
          <span className="people-hero__flag">Featured today</span>
          <h2>{first.name}</h2>
          <div className="people-hero__row"><RolePill p={first} /><span className="people-hero__place">{first.place}</span></div>
          <VibeChips cats={first.cats} />
          {first.extra && <p className="people-hero__extra">{first.extra}</p>}
          <div className="people-hero__actions">
            <FollowButton userId={first.userId} className="follow-btn--big" />
            {first.cta !== 'View profile' && <Link to={first.href} className="btn btn--amber">{first.cta}</Link>}
          </div>
        </div>
      </article>

      {rest.length > 0 && (
        <div className="people-slider">
          <p className="people-slider__hint" aria-hidden="true">Swipe to meet everyone &rarr;</p>
          <div className="people-cards" ref={trackRef}>
            {rest.map((p) => (
              <article className="person-photo-card" key={p.key}>
                <Link to={p.href} className="person-photo-card__media" aria-label={`${p.name} — view profile`}>
                  <PersonPhoto p={p} className="person-photo-card__img" />
                  <span className="person-photo-card__shade" aria-hidden="true" />
                  <span className="person-photo-card__over">
                    <b>{p.name}</b>
                    <RolePill p={p} />
                  </span>
                </Link>
                <div className="person-photo-card__body">
                  <span className="person-photo-card__place">{p.place}</span>
                  <VibeChips cats={p.cats} max={2} />
                  {p.extra && <span className="person-photo-card__extra">{p.extra}</span>}
                  <div className="person-photo-card__actions">
                    <FollowButton userId={p.userId} />
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="people-slider__nav">
            <button type="button" aria-label="Previous people" onClick={() => slide(-1)}>&larr;</button>
            <button type="button" aria-label="Next people" onClick={() => slide(1)}>&rarr;</button>
          </div>
        </div>
      )}
    </div>
  );
}
