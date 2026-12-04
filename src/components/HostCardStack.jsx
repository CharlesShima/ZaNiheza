import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconLandmark, IconMountain, IconPin, IconUsers } from './Icons';

const STOCK = [
  { key: 'a', src: '/media/hosts-adventure.webp', alt: 'A smiling woman on a zipline among the trees', caption: 'Adventure days', icon: <IconMountain /> },
  { key: 'b', src: '/media/hosts-art.webp', alt: 'A smiling woman holding a painted Imigongo-style art piece in a craft studio', caption: 'Art & culture', icon: <IconLandmark /> },
  { key: 'c', src: '/media/hero-kigali-mobile.webp', alt: 'Young women walking and laughing together in Kigali', caption: 'Friends in the city', icon: <IconUsers /> },
];

// Featured hosts (Admin > Hosts > "Featured on Become a host") as cards; stock photos until there are any
export const hostCards = (hosts) => hosts
  .filter((h) => h.featured_photo || h.photo_url)
  .slice(0, 3)
  .map((h) => ({
    key: h.id,
    src: h.featured_photo || h.photo_url,
    alt: `${h.name}, ZaNiheza host`,
    caption: <><b>{h.name.split(' ')[0]}</b>{h.town ? <span className="stack-card__town"><IconPin />{h.town}</span> : null}</>,
    label: h.name,
    href: `/hosts/${h.slug || h.id}`,
  }));

// Tilted photo cards that take turns at the front. Pauses on hover and for people who prefer less motion.
export default function HostCardStack({ cards }) {
  const list = cards?.length ? cards : STOCK;
  const [front, setFront] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => { setFront(0); }, [list.length]);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || paused || list.length < 2) return undefined;
    const t = setInterval(() => setFront((f) => (f + 1) % list.length), 3800);
    return () => { clearInterval(t); };
  }, [paused, list.length]);

  return (
    <div className="card-stack" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <span className="card-stack__blob" aria-hidden="true" />
      <span className="card-stack__zigzag" aria-hidden="true" />
      {list.map((c, i) => {
        const pos = (i - front + list.length) % list.length;
        const inner = <><img src={c.src} alt={c.alt} loading={i === 0 ? 'eager' : 'lazy'} /><span className="stack-card__caption">{c.icon}{c.caption}</span></>;
        // The front card opens the host's page; the others come to the front
        return pos === 0 && c.href
          ? <Link key={c.key} to={c.href} className="stack-card stack-card--0" aria-label={`See ${c.label}’s page`}>{inner}</Link>
          : <button key={c.key} type="button" className={`stack-card stack-card--${pos}`} onClick={() => setFront(i)} aria-label={`Show ${c.label || c.caption}`} tabIndex={pos === 0 ? -1 : 0}>{inner}</button>;
      })}
      {list.length > 1 && (
        <div className="card-stack__dots" role="group" aria-label="Choose a host">
          {list.map((c, i) => <button key={c.key} type="button" aria-label={c.label || c.caption} aria-pressed={front === i} onClick={() => setFront(i)} />)}
        </div>
      )}
    </div>
  );
}
