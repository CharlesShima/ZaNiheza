import { useEffect, useRef } from 'react';
import { orgPath } from '../lib/organizerSite';

const Plane = () => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" /></svg>;
const Home = () => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>;
const Ticket = () => <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" /><path d="M10 7v10" /></svg>;

export const JOIN_AS_KEY = 'zn-join-as';

// Shown when someone taps "Join free": what brings you here? Travelers and hosts carry on here;
// organizers go to organizer.zaniheza.com, which has its own sign-up.
export default function JoinChooser({ onPick, onClose }) {
  const box = useRef(null);
  useEffect(() => {
    box.current?.querySelector('button')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);
  const pick = (role) => { try { localStorage.setItem(JOIN_AS_KEY, role); } catch { /* private mode */ } onPick(role); };
  return (
    <div className="join-pop" onClick={onClose}>
      <div ref={box} className="join-pop__box" role="dialog" aria-modal="true" aria-labelledby="join-pop-title" onClick={(e) => e.stopPropagation()}>
        {onClose && <button type="button" className="join-pop__x" aria-label="Close" onClick={onClose}>×</button>}
        <p className="role-pop__kicker">Join ZaNiheza free</p>
        <h2 id="join-pop-title">What brings you here?</h2>
        <div className="join-pop__cards">
          <button type="button" onClick={() => pick('traveler')}>
            <span className="join-pop__icon"><Plane /></span>
            <span className="join-pop__text"><strong>I’m traveling</strong><span>Meet locals who share your interests, go together on small-group Trips and events, find travel buddies on your dates.</span></span>
            <span className="role-pop__tag">Free</span>
          </button>
          <button type="button" onClick={() => pick('host')}>
            <span className="join-pop__icon join-pop__icon--amber"><Home /></span>
            <span className="join-pop__text"><strong>I want to host</strong><span>Show travelers the town you love. Trips, events or book-me by the hour; your own page and reviews.</span></span>
            <span className="role-pop__tag role-pop__tag--earn">Earn</span>
          </button>
          <a href={orgPath('/join')}>
            <span className="join-pop__icon join-pop__icon--navy"><Ticket /></span>
            <span className="join-pop__text"><strong>I run a venue or events</strong><span>Cafés, bars, hotels, galleries and groups: post your events where travelers will see them.</span></span>
            <span className="role-pop__tag role-pop__tag--org">Organizers</span>
          </a>
        </div>
        <p className="small muted" style={{ margin: 0 }}>Many hosts travel too. You can add the other anytime.</p>
      </div>
    </div>
  );
}
