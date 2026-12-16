import { useRef, useState } from 'react';
import { connectionInfo } from '../lib/offline';
import { Link } from 'react-router-dom';
import { avatarSrc } from '../lib/avatars';
import { CATEGORIES } from '../lib/categories';
import { initials } from '../lib/format';
import { PictoSpeaker } from './Icons';
import { badgeForHref } from '../lib/badges';
import { HostBadgeDisc, HostBadgePill } from './HostBadge';

// People, redesigned: photo-led, as slides.
// One person at a time, on phones and on computers — no grid, no sliding
// track. Moving to the next person swaps the card in place with a quick
// fade; the card never glides across the screen or in from the other side.
// Swipe, arrow buttons or keyboard arrows move between people. The order is
// whatever the caller passed in: callers run orderPeople (real photo, then
// illustrated avatar, then initials) before rendering, so good pictures
// always lead.
function PersonPhoto({ p, className, muted = true }) {
  if (p.video) return <video className={className} src={p.video} muted={muted} loop autoPlay={!connectionInfo().slow && connectionInfo().online} controls={connectionInfo().slow} playsInline preload="metadata" />;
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
  return <span className={`role-pill role-pill--${p.role}`}>{p.role === 'host' ? 'Host' : 'Member'}</span>;
}

export default function PeopleGrid({ people }) {
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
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
        
        <div className="people-single">
          <article className={`person-photo-card person-photo-card--fade person-photo-card--shade${index % 3}`} key={current.key}>
            <Link to={current.href} className="person-photo-card__media" aria-label={`${current.name} — view profile`}>
              <PersonPhoto p={current} className="person-photo-card__img" muted={muted} />
              <span className="person-photo-card__shade" aria-hidden="true" />
              <span className="person-photo-card__over">
                {badgeForHref(current.href) ? (
                  <span className="person-photo-card__badgerow">
                    <HostBadgeDisc badge={badgeForHref(current.href)} size={76} />
                    <span className="person-photo-card__badgename">
                      <b>{current.name}</b>
                      <HostBadgePill badge={badgeForHref(current.href)} />
                    </span>
                  </span>
                ) : <b>{current.name}</b>}
                <RolePill p={current} />
              </span>
            </Link>
            {current.video && <button type="button" className="people-speaker" aria-label={muted ? 'Unmute video' : 'Mute video'} aria-pressed={!muted} onClick={() => setMuted(!muted)}><PictoSpeaker muted={muted} /></button>}
            <button type="button" className="people-arrow people-arrow--prev" aria-label="Previous person" onClick={() => go(-1)}>‹</button><button type="button" className="people-arrow people-arrow--next" aria-label="Next person" onClick={() => go(1)}>›</button>
            <div className="person-photo-card__body">
              <VibeChips cats={current.cats} max={2} />
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
