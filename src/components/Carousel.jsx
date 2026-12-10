import { useRef, useState } from 'react';
import { Lightbox } from './PhotoGallery';

// Photos in a post, one at a time: swipe (or tap the arrows) to see the next one. Each photo shows whole,
// so posters are never cropped; a soft blurred copy fills the space around it. Tap to open full screen.
export default function Carousel({ photos = [], label = 'Photos' }) {
  const ref = useRef(null);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(null);
  if (!photos.length) return null;
  const go = (k) => { const el = ref.current; if (el) el.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' }); };
  const onScroll = () => { const el = ref.current; if (el) setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); };
  return (
    <div className="carousel" aria-roledescription="carousel" aria-label={label}>
      <div className="carousel__track" ref={ref} onScroll={onScroll}>
        {photos.map((url, k) => (
          <button key={url} type="button" className="carousel__slide" aria-label={`Open photo ${k + 1} of ${photos.length}`} onClick={() => setOpen(k)}>
            <span className="carousel__bg" style={{ backgroundImage: `url("${url}")` }} aria-hidden="true" />
            <img src={url} alt="" loading={k ? 'lazy' : 'eager'} />
          </button>
        ))}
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
