import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getMyPools, getMyReactions, getPoolCounts, getReactionCounts, openPool, setInterest, setReaction } from '../lib/api';
import { Comments, CommentIcon } from './PostActions';
import { track } from '../lib/track';
import { enqueue } from '../lib/offline';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');

// Likes, saves and "I'm going" for a list of events, loaded once for the whole list.
// Taps show straight away and are sent in the background.
export function useReactions(eventIds) {
  const { user } = useAuth();
  const key = (eventIds || []).filter(Boolean).sort().join(',');
  const [counts, setCounts] = useState({});
  const [mine, setMine] = useState({});
  const [pools, setPools] = useState({});
  const [myPools, setMyPools] = useState(new Set());
  useEffect(() => {
    const ids = key ? key.split(',') : [];
    if (!ids.length) return;
    getReactionCounts(ids).then(setCounts).catch(() => {});
    getPoolCounts(ids).then(setPools).catch(() => {});
    if (user) { getMyReactions(ids, user.id).then(setMine).catch(() => {}); getMyPools(ids, user.id).then(setMyPools).catch(() => {}); } else setMine({});
  }, [key, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Connect with others who saved this": join the event's pool and open its group chat
  const joinPool = useCallback(async (eventId) => {
    if (!user) return null;
    if (!myPools.has(eventId)) {
      await setInterest(eventId, user.id, true);
      setMyPools((s) => new Set(s).add(eventId));
      setPools((p) => ({ ...p, [eventId]: { saves: 0, ...p[eventId], pool: (p[eventId]?.pool || 0) + 1 } }));
    }
    return openPool(eventId);
  }, [user, myPools]);

  const toggle = useCallback(async (eventId, kind) => {
    if (!user) return false;
    const on = !mine[eventId]?.has(kind);
    const field = kind === 'like' ? 'likes' : kind === 'save' ? 'saves' : 'going';
    const bump = (d) => setCounts((c) => ({ ...c, [eventId]: { likes: 0, saves: 0, going: 0, ...c[eventId], [field]: Math.max(0, (c[eventId]?.[field] || 0) + d) } }));
    const flip = (v) => setMine((m) => { const s = new Set(m[eventId] || []); if (v) s.add(kind); else s.delete(kind); return { ...m, [eventId]: s }; });
    flip(on); bump(on ? 1 : -1);
    try { await setReaction(eventId, user.id, kind, on); } catch { if (!navigator.onLine) enqueue({ kind: 'reaction', eventId, userId: user.id, reaction: kind, on }); else { flip(!on); bump(on ? -1 : 1); } }
    return true;
  }, [user, mine]);

  return { counts, mine, toggle, pools, myPools, joinPool, signedIn: !!user };
}

const Heart = ({ on }) => <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>;
const Mark = ({ on }) => <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z" /></svg>;
const Share = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>;

// The bottom of an event card or page: the saved signal, the main button, and the row of icons.
// Three states: saved (anonymous count), connected (people who opted in chat as a group), hosted (a host's group replaces the pool).
export default function EventActions({ event, reactions, outside, groups = [], showGoing = true, compact = false, post = null, postState = null }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [shared, setShared] = useState('');
  const [comments, setComments] = useState(false);
  const [busy, setBusy] = useState(false);
  const c = reactions.counts[event.id] || { likes: 0, saves: 0, going: 0 };
  const m = reactions.mine[event.id] || new Set();
  const pool = reactions.pools?.[event.id] || { saves: 0, pool: 0 };
  const inPool = reactions.myPools?.has(event.id);
  const past = event.starts_at && new Date(event.ends_at || event.starts_at) < new Date(Date.now() - 3 * 3600000);
  const host = groups.find((g) => g.host)?.host;
  const signIn = () => navigate(`/join?next=${encodeURIComponent(pathname + search)}`);
  const tap = (kind) => async () => {
    if (!reactions.signedIn) { signIn(); return; }
    await reactions.toggle(event.id, kind);
  };
  async function connect() {
    if (!reactions.signedIn) { signIn(); return; }
    setBusy(true);
    try { const cid = await reactions.joinPool(event.id); if (cid) navigate(`/messages/${cid}`); } catch { /* try again */ }
    setBusy(false);
  }
  async function share() {
    const url = `${SITE}/events/${event.slug}`;
    track('share', 'event', event.id);
    try {
      if (navigator.share) await navigator.share({ title: event.title, url });
      else { await navigator.clipboard.writeText(url); setShared('Link copied'); setTimeout(() => setShared(''), 2000); }
    } catch { /* cancelled */ }
  }
  const going = m.has('going');
  const saves = Math.max(c.saves || 0, pool.saves || 0);
  const pc = post && postState ? postState.counts[post.id] || { comments: 0 } : null;
  return (
    <div className={`ev-act${compact ? ' ev-act--compact' : ''}`}>
      {(saves >= 2 || host) && (
        <div className="ev-act__signal">
          {saves >= 2 && <span>{saves} members saved this</span>}
          {host && <Link className="ev-act__hosted" to={`/events/${event.slug}#go-together`}>Hosted by {host.name?.split(' ')[0]}</Link>}
        </div>
      )}
      {!past && host && outside && <Link className="btn btn--amber btn--block ev-act__go" to={`/events/${event.slug}#go-together`}>Join {host.name?.split(' ')[0]}’s group</Link>}
      {!past && !host && outside && showGoing && (
        <button type="button" className={going ? 'btn btn--outline btn--block ev-act__go is-on' : 'btn btn--amber btn--block ev-act__go'} aria-pressed={going} onClick={tap('going')}>
          {going ? 'You’re going ✓' : 'I’m going'}
        </button>
      )}
      {!past && !host && outside && (m.has('save') || inPool || pool.pool > 0) && (
        <button type="button" className="ev-act__pool" onClick={connect} disabled={busy}>
          {inPool ? `Open the group chat${pool.pool > 1 ? ` (${pool.pool} people)` : ''}` : `Connect with others who saved this${pool.pool ? ` · ${pool.pool} in` : ''}`}
        </button>
      )}
      <div className="ev-act__row">
        <button type="button" className={`ev-act__btn${m.has('like') ? ' is-liked' : ''}`} aria-pressed={m.has('like')} aria-label={m.has('like') ? 'Unlike' : 'Like'} onClick={tap('like')}>
          <Heart on={m.has('like')} /><span>{c.likes || ''}</span>
        </button>
        <button type="button" className={`ev-act__btn${m.has('save') ? ' is-saved' : ''}`} aria-pressed={m.has('save')} onClick={tap('save')}>
          <Mark on={m.has('save')} /><span>{m.has('save') ? 'In My List' : 'My List'}</span>
        </button>
        {post && pc && <button type="button" className="ev-act__btn" aria-expanded={comments} aria-label="Comments" onClick={() => setComments((o) => !o)}><CommentIcon /><span>{pc.comments || ''}</span></button>}
        <button type="button" className="ev-act__btn" aria-label="Share" onClick={share}><Share /><span>{shared}</span></button>
        <span className="ev-act__count">{outside && c.going ? `${c.going} going` : ''}</span>
        {outside && !past && !host && <Link className="ev-act__gt" to={`/events/${event.slug}#go-together`}>Go together</Link>}
      </div>
      {comments && post && <Comments postId={post.id} postAuthor={post.author_id} onCount={(d) => postState.bump(post.id, 'comments', d)} />}
    </div>
  );
}
