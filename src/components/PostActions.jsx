import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { addComment, deleteComment, getComments, getMyPostState, getPostCounts, reportComment, setPostLike, setRepost } from '../lib/api';
import { track } from '../lib/track';
import { initials } from '../lib/format';
import { avatarSrc } from '../lib/avatars';
import ConfirmButton from './ConfirmButton';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');

// Likes, comments and reposts for every post in a list, loaded once. A like is only a like:
// it never books anything and never puts anyone on a host's list.
export function usePostState(postIds) {
  const { user } = useAuth();
  const key = (postIds || []).filter(Boolean).sort().join(',');
  const [counts, setCounts] = useState({});
  const [mine, setMine] = useState({ liked: new Set(), reposted: new Set() });
  useEffect(() => {
    const ids = key ? key.split(',') : [];
    if (!ids.length) return;
    getPostCounts(ids).then(setCounts).catch(() => {});
    if (user) getMyPostState(ids, user.id).then(setMine).catch(() => {});
  }, [key, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const bump = (id, field, d) => setCounts((c) => ({ ...c, [id]: { likes: 0, comments: 0, reposts: 0, ...c[id], [field]: Math.max(0, (c[id]?.[field] || 0) + d) } }));
  const flip = (id, set, on) => setMine((m) => { const s = new Set(m[set]); if (on) s.add(id); else s.delete(id); return { ...m, [set]: s }; });
  const like = useCallback(async (id) => {
    const on = !mine.liked.has(id);
    flip(id, 'liked', on); bump(id, 'likes', on ? 1 : -1);
    try { await setPostLike(id, user.id, on); } catch { flip(id, 'liked', !on); bump(id, 'likes', on ? -1 : 1); }
  }, [mine, user]);
  const repost = useCallback(async (id) => {
    const on = !mine.reposted.has(id);
    flip(id, 'reposted', on); bump(id, 'reposts', on ? 1 : -1);
    try { await setRepost(id, user.id, on); return true; } catch (x) { flip(id, 'reposted', !on); bump(id, 'reposts', on ? -1 : 1); throw x; }
  }, [mine, user]);
  return { counts, mine, like, repost, bump, signedIn: !!user };
}

const I = {
  heart: (on) => <svg width="21" height="21" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>,
  comment: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>,
  repost: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></svg>,
  share: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>,
};
export const CommentIcon = () => I.comment;

// The comment thread under a post
export function Comments({ postId, postAuthor, onCount }) {
  const { user, isStaff } = useAuth();
  const { pathname, search } = useLocation();
  const [list, setList] = useState(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [reported, setReported] = useState(new Set());
  const load = () => getComments(postId).then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, [postId]); // eslint-disable-line react-hooks/exhaustive-deps
  async function send(e) {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true); setErr('');
    try { await addComment(postId, user.id, body.trim()); setBody(''); onCount?.(1); await load(); } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return (
    <div className="comments">
      {list === null ? <p className="small muted">Loading…</p> : list.filter((c) => c.status === 'published' || c.author_id === user?.id).map((c) => (
        <div key={c.id} className="comment">
          {c.photo ? <img src={c.photo} alt="" width="32" height="32" /> : c.illustration ? <img src={avatarSrc(c.illustration)} alt="Illustrated avatar — not a photo" width="32" height="32" /> : <span className="comment__blank">{initials(c.name)}</span>}
          <div>
            <p><b>{c.href ? <Link to={c.href}>{c.name}</Link> : c.name}</b>{c.host && <span className="ev-badge ev-badge--host">Host</span>} {c.body}</p>
            <span className="comment__meta">
              {(user?.id === c.author_id || user?.id === postAuthor || isStaff) && <ConfirmButton question="Delete this comment?" yes="Delete" onConfirm={async () => { await deleteComment(c.id); onCount?.(-1); load(); }}>Delete</ConfirmButton>}
              {user && user.id !== c.author_id && (reported.has(c.id) ? <span className="small muted">Reported, thank you</span> : <button type="button" className="link-btn small" onClick={async () => { await reportComment(c.id).catch(() => {}); setReported((r) => new Set(r).add(c.id)); }}>Report</button>)}
            </span>
          </div>
        </div>
      ))}
      {user ? (
        <form className="comment-form" onSubmit={send}>
          <label className="sr-only" htmlFor={`c-${postId}`}>Write a comment</label>
          <input id={`c-${postId}`} value={body} maxLength={500} onChange={(e) => setBody(e.target.value)} placeholder="Write a comment…" />
          <button className="btn btn--amber btn--small" disabled={busy || !body.trim()}>{busy ? '…' : 'Send'}</button>
        </form>
      ) : <Link className="small" to={`/join?next=${encodeURIComponent(pathname + search)}`}>Join free to comment</Link>}
      {err && <p className="form-error" role="alert">{err}</p>}
    </div>
  );
}

// Heart, comment, repost and share under an ordinary post
export default function PostActions({ post, state, mine = false, shareCommunity }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const c = state.counts[post.id] || { likes: 0, comments: 0, reposts: 0 };
  const liked = state.mine.liked.has(post.id);
  const reposted = state.mine.reposted.has(post.id);
  const needSignIn = () => { if (state.signedIn) return false; navigate(`/join?next=${encodeURIComponent(pathname + search)}`); return true; };
  async function doRepost() {
    if (needSignIn()) return;
    setMsg('');
    try { await state.repost(post.id); setMsg(reposted ? 'Repost removed' : 'Reposted to your followers'); setTimeout(() => setMsg(''), 2200); } catch (x) { setMsg(x.message); }
  }
  const shareUrl = `${SITE}/feed?post=${post.id}`;
  async function copyLink() {
    try { await navigator.clipboard.writeText(shareUrl); setMsg('Link copied'); setTimeout(() => setMsg(''), 2000); } catch { /* clipboard blocked */ }
    setShareOpen(false);
  }
  async function doShare() {
    track('share', 'post', post.id);
    try {
      if (navigator.share) await navigator.share({ url: shareUrl, title: 'ZaNiheza' });
      else await copyLink();
    } catch { /* cancelled */ }
    setShareOpen(false);
  }
  return (
    <>
      <div className="post-act">
        <button type="button" className={`post-act__btn${liked ? ' is-liked' : ''}`} aria-pressed={liked} aria-label={liked ? 'Unlike' : 'Like'} onClick={() => { if (!needSignIn()) state.like(post.id); }}>{I.heart(liked)}<span>{c.likes || ''}</span></button>
        <button type="button" className="post-act__btn" aria-expanded={open} aria-label="Comments" onClick={() => setOpen((o) => !o)}>{I.comment}<span>{c.comments || ''}</span></button>
        {!mine && <button type="button" className={`post-act__btn${reposted ? ' is-reposted' : ''}`} aria-pressed={reposted} aria-label={reposted ? 'Undo repost' : 'Repost'} onClick={doRepost}>{I.repost}<span>{c.reposts || ''}</span></button>}
        <button type="button" className="post-act__btn" aria-label="Share" onClick={() => setShareOpen(true)}>{I.share}</button>
        {msg && <span className="post-act__msg" role="status">{msg}</span>}
      </div>
      {open && <Comments postId={post.id} postAuthor={post.author_id} onCount={(d) => state.bump(post.id, 'comments', d)} />}
      {shareOpen && (
        <div className="sheet" onClick={() => setShareOpen(false)}>
          <div className="sheet__panel share-preview" role="dialog" aria-modal="true" aria-label="Share preview" onClick={(e) => e.stopPropagation()}>
            <div className="sheet__head">
              <button type="button" className="sheet__x" aria-label="Close" onClick={() => setShareOpen(false)}>×</button>
              <strong>Share this post</strong>
              <span />
            </div>
            {shareCommunity?.cover && <img className="share-preview__img" src={shareCommunity.cover} alt={`${shareCommunity.name} — community cover`} />}
            <p style={{ margin: '.75rem 0 0' }}><b>{shareCommunity?.name || 'ZaNiheza'}</b>{shareCommunity?.members ? ` · ${shareCommunity.members} ${shareCommunity.members === 1 ? 'member' : 'members'}` : ''}</p>
            <p className="small muted" style={{ margin: '.25rem 0 0' }}>Shared posts preview with the {shareCommunity?.name || 'community'} cover image — never a photo from inside the post, never an avatar.</p>
            {post.body && <p className="share-preview__body">{post.body.slice(0, 140)}{post.body.length > 140 ? '…' : ''}</p>}
            <div style={{ display: 'flex', gap: '.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn btn--amber" onClick={doShare}>Share</button>
              <button type="button" className="btn btn--outline" onClick={copyLink}>Copy link</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
