import { useEffect, useRef, useState } from 'react';

// Full-screen photo slider: arrows, swipe on phones, arrow keys, thumbnails. Tap outside or × to close.
export function Lightbox({ photos, captions = [], start = 0, onClose, label = 'Photos' }) {
  const [i, setI] = useState(start);
  const touch = useRef(null);
  const n = photos.length;
  const go = (d) => setI((x) => (x + d + n) % n);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  // Load the next and previous photos ahead, so sliding feels instant
  useEffect(() => { [1, -1].forEach((d) => { const img = new Image(); img.src = photos[(i + d + n) % n]; }); }, [i, n, photos]);
  const onStart = (e) => { touch.current = e.touches[0].clientX; };
  const onEnd = (e) => {
    if (touch.current === null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (Math.abs(dx) > 40 && n > 1) go(dx < 0 ? 1 : -1);
  };
  return (
    <div className="pgal-view" role="dialog" aria-modal="true" aria-label={label} onClick={onClose} onTouchStart={onStart} onTouchEnd={onEnd}>
      <img key={photos[i]} className="pgal-view__img" src={photos[i]} alt={`Photo ${i + 1} of ${n}`} onClick={(e) => e.stopPropagation()} />
      {captions[i] && <p className="pgal-view__caption" onClick={(e) => e.stopPropagation()}>{captions[i]}</p>}
      <button type="button" className="pgal-view__close" onClick={onClose} aria-label="Close">×</button>
      {n > 1 && (
        <>
          <button type="button" className="pgal-view__nav pgal-view__nav--prev" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); go(-1); }}>‹</button>
          <button type="button" className="pgal-view__nav pgal-view__nav--next" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); go(1); }}>›</button>
          <div className="pgal-view__strip" onClick={(e) => e.stopPropagation()}>
            {photos.map((url, k) => (
              <button key={url} type="button" className={k === i ? 'is-on' : ''} aria-label={`Photo ${k + 1}`} aria-current={k === i} onClick={() => setI(k)}><img src={url} alt="" loading="lazy" /></button>
            ))}
          </div>
          <span className="pgal-view__count" aria-live="polite">{i + 1} / {n}</span>
        </>
      )}
    </div>
  );
}

// A person's photos: the featured one large, then the rest. Tap any photo to open the slider.
export default function PhotoGallery({ photos = [], featured, name }) {
  const list = [...new Set([featured, ...photos].filter(Boolean))];
  const [open, setOpen] = useState(null);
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
      {open !== null && <Lightbox photos={list} start={open} onClose={() => setOpen(null)} label={`${name}’s photos`} />}
    </section>
  );
}
