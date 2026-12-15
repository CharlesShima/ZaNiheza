import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import FollowButton from './FollowButton';
import { avatarSrc } from '../lib/avatars';
import { CATEGORIES } from '../lib/categories';
import { initials } from '../lib/format';

// People, redesigned: photo-led, as slides.
// One person at a time, on phones and on computers — no grid, no sliding
// track. Moving to the next person swaps the card in place with a quick
// fade; the card never glides across the screen or in from the other side.
// Swipe, arrow buttons or keyboard arrows move between people. The order is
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
  const [index, setIndex] = useState(0);
  const touchX = useRef(null);
  if (!people?.length) return null;
  const current = people[index % people.length];
  const go = (dir) => setIndex((i) => (i + dir + people.length) % people.length);
  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  };
  return (
    <div className="people">
      <div className="people-slider" tabIndex={0} onKeyDown={onKeyDown} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <p className="people-slider__hint" aria-hidden="true">Swipe to meet everyone &rarr;</p>
        <div className="people-single">
          <article className="person-photo-card person-photo-card--fade" key={current.key}>
            <Link to={current.href} className="person-photo-card__media" aria-label={`${current.name} — view profile`}>
              <PersonPhoto p={current} className="person-photo-card__img" />
              <span className="person-photo-card__shade" aria-hidden="true" />
              <span className="person-photo-card__over">
                <b>{current.name}</b>
                <RolePill p={current} />
              </span>
            </Link>
            <div className="person-photo-card__body">
              <span className="person-photo-card__place">{current.place}</span>
              <VibeChips cats={current.cats} max={2} />
              {current.extra && <span className="person-photo-card__extra">{current.extra}</span>}
              <div className="person-photo-card__actions">
                <span style={{display:'flex',gap:'.5rem',alignItems:'center',flexWrap:'wrap'}}><FollowButton userId={current.userId} /><Link className="btn btn--amber btn--small" to={current.href}>View full profile</Link></span>
                <span className="person-photo-card__arrows">
                  <button type="button" aria-label="Previous people" onClick={() => go(-1)}>&larr;</button>
                  <button type="button" aria-label="Next people" onClick={() => go(1)}>&rarr;</button>
                </span>
              </div>
            </div>
          </article>
        </div>
        <div className="people-slider__nav">
          <button type="button" aria-label="Previous people" onClick={() => go(-1)}>&larr;</button>
          <button type="button" aria-label="Next people" onClick={() => go(1)}>&rarr;</button>
        </div>
      </div>
    </div>
  );
}
