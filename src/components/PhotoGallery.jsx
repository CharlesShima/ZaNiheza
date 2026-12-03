import { useEffect, useState } from 'react';

// A person's photos: the featured one large, then the rest. Tap any photo to see it big.
export default function PhotoGallery({ photos = [], featured, name }) {
  const list = [...new Set([featured, ...photos].filter(Boolean))];
  const [open, setOpen] = useState(null);
  useEffect(() => {
    if (open === null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % list.length);
      if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + list.length) % list.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, list.length]);
  if (!list.length) return null;
  return (
    <section aria-label={`${name}’s photos`}>
      <h2 style={{ fontSize: '1.5rem' }}>{name}’s photos</h2>
      <div className={`pgal pgal--${Math.min(list.length, 5)}`}>
        {list.slice(0, 5).map((url, i) => (
          <button key={url} type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1} of ${list.length}`}>
            <img src={url} alt="" loading="lazy" />
            {i === 4 && list.length > 5 && <span className="pgal__more">+{list.length - 5}</span>}
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="pgal-view" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setOpen(null)}>
          <img src={list[open]} alt="" onClick={(e) => e.stopPropagation()} />
          <button type="button" className="pgal-view__close" onClick={() => setOpen(null)} aria-label="Close">×</button>
          {list.length > 1 && <span className="pgal-view__count">{open + 1} / {list.length}</span>}
        </div>
      )}
    </section>
  );
}
