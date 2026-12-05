import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getMyReactions, getReactionCounts, setReaction } from '../lib/api';
import { track } from '../lib/track';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');

// Likes, saves and "I'm going" for a list of events, loaded once for the whole list.
// Taps show straight away and are sent in the background.
export function useReactions(eventIds) {
  const { user } = useAuth();
  const key = (eventIds || []).filter(Boolean).sort().join(',');
  const [counts, setCounts] = useState({});
  const [mine, setMine] = useState({});
  useEffect(() => {
    const ids = key ? key.split(',') : [];
    if (!ids.length) return;
    getReactionCounts(ids).then(setCounts).catch(() => {});
    if (user) getMyReactions(ids, user.id).then(setMine).catch(() => {}); else setMine({});
  }, [key, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback(async (eventId, kind) => {
    if (!user) return false;
    const on = !mine[eventId]?.has(kind);
    const field = kind === 'like' ? 'likes' : kind === 'save' ? 'saves' : 'going';
    const bump = (d) => setCounts((c) => ({ ...c, [eventId]: { likes: 0, saves: 0, going: 0, ...c[eventId], [field]: Math.max(0, (c[eventId]?.[field] || 0) + d) } }));
    const flip = (v) => setMine((m) => { const s = new Set(m[eventId] || []); if (v) s.add(kind); else s.delete(kind); return { ...m, [eventId]: s }; });
    flip(on); bump(on ? 1 : -1);
    try { await setReaction(eventId, user.id, kind, on); } catch { flip(!on); bump(on ? -1 : 1); }
    return true;
  }, [user, mine]);

  return { counts, mine, toggle, signedIn: !!user };
}

const Heart = ({ on }) => <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>;
const Mark = ({ on }) => <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z" /></svg>;
const Share = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>;

// The row under an event: heart, My List, share. "I'm going" sits above it for events someone else runs.
export default function EventActions({ event, reactions, outside, groups = 0, showGoing = true, compact = false }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [shared, setShared] = useState('');
  const c = reactions.counts[event.id] || { likes: 0, saves: 0, going: 0 };
  const m = reactions.mine[event.id] || new Set();
  const past = event.starts_at && new Date(event.ends_at || event.starts_at) < new Date(Date.now() - 3 * 3600000);
  const tap = (kind) => async () => {
    if (!reactions.signedIn) { navigate(`/join?next=${encodeURIComponent(pathname + search)}`); return; }
    await reactions.toggle(event.id, kind);
  };
  async function share() {
    const url = `${SITE}/events/${event.slug}`;
    track('share', 'event', event.id);
    try {
      if (navigator.share) await navigator.share({ title: event.title, url });
      else { await navigator.clipboard.writeText(url); setShared('Link copied'); setTimeout(() => setShared(''), 2000); }
    } catch { /* cancelled */ }
  }
  const going = m.has('going');
  return (
    <div className={`ev-act${compact ? ' ev-act--compact' : ''}`}>
      {outside && showGoing && !past && (
        <button type="button" className={going ? 'btn btn--outline btn--block ev-act__go is-on' : 'btn btn--amber btn--block ev-act__go'} aria-pressed={going} onClick={tap('going')}>
          {going ? 'You’re going ✓' : 'I’m going'}
        </button>
      )}
      <div className="ev-act__row">
        <button type="button" className={`ev-act__btn${m.has('like') ? ' is-liked' : ''}`} aria-pressed={m.has('like')} aria-label={m.has('like') ? 'Unlike' : 'Like'} onClick={tap('like')}>
          <Heart on={m.has('like')} /><span>{c.likes || ''}</span>
        </button>
        <button type="button" className={`ev-act__btn${m.has('save') ? ' is-saved' : ''}`} aria-pressed={m.has('save')} onClick={tap('save')}>
          <Mark on={m.has('save')} /><span>{m.has('save') ? 'In My List' : 'My List'}</span>
        </button>
        <button type="button" className="ev-act__btn" aria-label="Share" onClick={share}><Share /><span>{shared}</span></button>
        <span className="ev-act__count">{outside && c.going ? `${c.going} going` : ''}</span>
        {outside && !past && <Link className="ev-act__gt" to={`/events/${event.slug}#go-together`}>{groups ? `Go together · ${groups}` : 'Go together'}</Link>}
      </div>
    </div>
  );
}
