import { useEffect, useState } from 'react';
import { IconLandmark, IconMountain, IconUsers } from './Icons';

const CARDS = [
  { src: '/media/hosts-adventure.webp', alt: 'A smiling woman on a zipline among the trees', caption: 'Adventure days', icon: <IconMountain /> },
  { src: '/media/hosts-art.webp', alt: 'A smiling woman holding a painted Imigongo-style art piece in a craft studio', caption: 'Art & culture', icon: <IconLandmark /> },
  { src: '/media/hero-kigali-mobile.webp', alt: 'Young women walking and laughing together in Kigali', caption: 'Friends in the city', icon: <IconUsers /> },
];

// Tilted photo cards that take turns at the front. Pauses on hover and for people who prefer less motion.
export default function HostCardStack() {
  const [front, setFront] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || paused) return undefined;
    const t = setInterval(() => setFront((f) => (f + 1) % CARDS.length), 3800);
    return () => { clearInterval(t); };
  }, [paused]);

  return (
    <div className="card-stack" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <span className="card-stack__blob" aria-hidden="true" />
      <span className="card-stack__zigzag" aria-hidden="true" />
      {CARDS.map((c, i) => {
        const pos = (i - front + CARDS.length) % CARDS.length;
        return (
          <button key={c.src} type="button" className={`stack-card stack-card--${pos}`} onClick={() => setFront(i)} aria-label={`Show photo: ${c.caption}`} tabIndex={pos === 0 ? -1 : 0}>
            <img src={c.src} alt={c.alt} loading={i === 0 ? 'eager' : 'lazy'} />
            <span className="stack-card__caption">{c.icon}{c.caption}</span>
          </button>
        );
      })}
      <div className="card-stack__dots" role="group" aria-label="Choose a photo">
        {CARDS.map((c, i) => <button key={c.src} type="button" aria-label={c.caption} aria-pressed={front === i} onClick={() => setFront(i)} />)}
      </div>
    </div>
  );
}
