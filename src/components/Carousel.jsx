import { useRef, useState } from 'react';
import { Lightbox } from './PhotoGallery';

// Photos in a post, one at a time: swipe (or tap the arrows) to see the next one. Each photo shows whole,
// so posters are never cropped; a soft blurred copy fills the space around it. Tap to open full screen.
// No gliding: the photo swaps in place with a quick fade, the same as the People cards.
export default function Carousel({ photos = [], label = 'Photos' }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(null);
  const touchX = useRef(null);
  if (!photos.length) return null;
  const go = (k) => setI(Math.max(0, Math.min(photos.length - 1, k)));
  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 50) return;
    if (dx < 0) go(i + 1);
    else go(i - 1);
  };
  const url = photos[i];
  return (
    <div className="carousel" aria-roledescription="carousel" aria-label={label}>
      <div className="carousel__track" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <button key={url} type="button" className="carousel__slide" aria-label={`Open photo ${i + 1} of ${photos.length}`} onClick={() => setOpen(i)}>
          <span className="carousel__bg" style={{ backgroundImage: `url("${url}")` }} aria-hidden="true" />
          <img src={url} alt="" loading="eager" />
        </button>
      </div>
      {photos.length > 1 && (
        <>
          {i > 0 && <button type="button" className="carousel__nav carousel__nav--prev" aria-label="Previous photo" onClick={() => go(i - 1)}>‹</button>}
          {i < photos.length - 1 && <button type="button" className="carousel__nav carousel__nav--next" aria-label="Next photo" onClick={() => go(i + 1)}>›</button>}
          <span className="carousel__count">{i + 1} / {photos.length}</span>
          <div className="carousel__dots" aria-hidden="true">{photos.map((u, k) => <span key={u} className={k === i ? 'is-on' : ''} />)}</div>
        </>
      )}
      {open !== null && <Lightbox photos={photos} start={open} onClose={() => setOpen(null)} label={label} />}
    </div>
  );
}
