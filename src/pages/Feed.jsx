import { useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import { EventCard, eventHref } from '../components/Events';
import { IconPin } from '../components/Icons';
import { useAsync } from '../lib/useAsync';
import { createPost, deletePost, getEvents, getPosts } from '../lib/api';
import { useAuth } from '../lib/auth';
import { TOWNS } from '../lib/content';
import { dayNum, formatDate, initials } from '../lib/format';

const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 60) return `${Math.max(1, m)}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  return formatDate(iso, { day: 'numeric', month: 'short' });
};

function Composer({ onPosted }) {
  const { user } = useAuth();
  const [kind, setKind] = useState('text');
  const [body, setBody] = useState('');
  const [town, setTown] = useState('Kigali');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!user) {
    return (
      <div className="feed-compose feed-compose--out">
        <span>Going somewhere, or hosting something? Share it with the community.</span>
        <Link className="btn btn--amber btn--small" to="/join?next=/feed">Join free to post</Link>
      </div>
    );
  }
  const plan = kind === 'plan';
  async function submit(e) {
    e.preventDefault();
    if (!plan && !body.trim()) return;
    setBusy(true); setError('');
    try {
      await createPost(user.id, plan
        ? { kind: 'plan', town, date_from: from || null, date_to: to || null, body: body.trim() || null }
        : { kind: 'text', body: body.trim() });
      setBody(''); setFrom(''); setTo(''); onPosted();
    } catch (err) { setError(err.message || 'Please try again.'); }
    setBusy(false);
  }
  return (
    <form className="feed-compose" onSubmit={submit}>
      <div className="feed-compose__tabs" role="group" aria-label="What are you posting?">
        <button type="button" aria-pressed={!plan} className={!plan ? 'is-on' : ''} onClick={() => setKind('text')}>Post</button>
        <button type="button" aria-pressed={plan} className={plan ? 'is-on' : ''} onClick={() => setKind('plan')}><IconPin />I’m going to…</button>
      </div>
      {plan && (
        <div className="feed-compose__plan">
          <label>Where<select value={town} onChange={(e) => setTown(e.target.value)}>{TOWNS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>To<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
      )}
      <label className="sr-only" htmlFor="feed-body">Your post</label>
      <textarea id="feed-body" rows={2} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)}
        placeholder={plan ? 'Anything to add? e.g. Hiker, looking for a travel buddy' : 'Share something with travelers and hosts'} />
      <div className="feed-compose__foot">
        <span className="small muted">No comment threads here. People follow you, tap I’m in, or book.</span>
        <button className="btn btn--amber btn--small" disabled={busy}>{busy ? 'Posting…' : 'Post'}</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}

function Author({ post }) {
  const h = post.hostOf;
  const m = post.member;
  const name = h?.name || m?.first_name || 'A member';
  const photo = h?.photo_url || m?.avatar_url;
  const href = h?.slug ? `/hosts/${h.slug}` : m?.slug ? `/travelers/${m.slug}` : null;
  const where = h ? h.town : [m?.home_city, m?.country].filter(Boolean).join(', ');
  const face = photo ? <img className="feed-face" src={photo} alt="" width="44" height="44" /> : <span className="feed-face feed-face--blank">{initials(name)}</span>;
  return (
    <div className="feed-author">
      {href ? <Link to={href} aria-hidden="true" tabIndex={-1}>{face}</Link> : face}
      <span>
        <b>{href ? <Link to={href}>{name}</Link> : name}</b>{h ? <span className="ev-badge ev-badge--host">Host</span> : <span className="ev-badge">Traveler</span>}
        <span className="small muted">{[where, ago(post.created_at)].filter(Boolean).join(' · ')}</span>
      </span>
    </div>
  );
}

function PostCard({ post, mine, onDeleted }) {
  async function remove() {
    if (!window.confirm('Delete this post?')) return;
    await deletePost(post.id).catch(() => {});
    onDeleted();
  }
  return (
    <article className="feed-post card">
      <div className="feed-post__head">
        <Author post={post} />
        {mine && <button type="button" className="link-btn small" onClick={remove}>Delete</button>}
      </div>
      {post.kind === 'plan' && (
        <div className="feed-plan">
          <IconPin />
          <span><b>Going to {post.town}</b>{post.date_from && <span className="small">{formatDate(post.date_from, { day: 'numeric', month: 'short' })}{post.date_to ? ` – ${formatDate(post.date_to, { day: 'numeric', month: 'short' })}` : ''}</span>}</span>
          <Link className="btn btn--outline btn--small" to={`/hosts?town=${encodeURIComponent(post.town || '')}`}>{post.town} hosts</Link>
        </div>
      )}
      {post.body && <p className="feed-post__body">{post.body}</p>}
      {post.kind === 'event_share' && post.event && <EventCard event={post.event} />}
      {post.kind === 'trip_share' && post.trip && <Link className="chip" to={`/trips/${post.trip.slug}`}>Trip: {post.trip.title}</Link>}
    </article>
  );
}

export default function Feed() {
  const { user } = useAuth();
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState('all');
  const posts = useAsync(() => getPosts(60), [tick]);
  const events = useAsync(() => getEvents({ limit: 5 }), [tick]);
  const refresh = () => setTick((t) => t + 1);

  const list = (posts.data || []).filter((p) => {
    if (filter === 'events') return p.kind === 'event_share';
    if (filter === 'plans') return p.kind === 'plan';
    if (TOWNS.includes(filter)) return p.town === filter || p.event?.town === filter;
    return true;
  });

  return (
    <>
      <Seo title="Feed: events, Trips and plans" description="What’s on with ZaNiheza: events from hosts and venues, and travelers sharing where they’re going." />
      <section className="section container feed">
        <div className="feed-head">
          <h1>Feed</h1>
          <Link className="btn btn--outline btn--small" to="/community">Meet people in Community →</Link>
        </div>
        <div className="feed-grid">
          <div className="stack">
            <Composer onPosted={refresh} />
            <div className="feed-filters" role="group" aria-label="Show">
              {[['all', 'For you'], ['events', 'Events'], ['plans', 'Plans'], ...TOWNS.slice(0, 3).map((t) => [t, t])].map(([k, label]) => (
                <button key={k} type="button" aria-pressed={filter === k} className={filter === k ? 'is-on' : ''} onClick={() => setFilter(k)}>{label}</button>
              ))}
            </div>
            {posts.loading ? <Loading /> : list.length
              ? list.map((p) => <PostCard key={p.id} post={p} mine={user?.id === p.author_id} onDeleted={refresh} />)
              : <div className="empty"><strong>Nothing here yet</strong>{user ? 'Be the first: share where you’re going, or what you’re up to.' : 'Join free and be the first to post.'}</div>}
          </div>
          <aside className="stack feed-side">
            <div className="feed-upcoming">
              <h2>Upcoming events</h2>
              {(events.data || []).length ? (
                <ul>
                  {events.data.map((e) => (
                    <li key={e.id}>
                      <Link to={eventHref(e)}>
                        <span className="feed-upcoming__date"><b>{dayNum(e.starts_at)}</b>{formatDate(e.starts_at, { month: 'short' })}</span>
                        <span><b>{e.title}</b><span className="small">{[e.town, e.posted_by === 'organizer' ? 'Venue' : 'Host event'].filter(Boolean).join(' · ')}</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="small">New events from hosts and venues appear here.</p>}
            </div>
            <div className="card">
              <h2 className="h3" style={{ marginTop: 0 }}>How the feed works</h2>
              <p className="small muted" style={{ margin: 0 }}>No comment threads. Tap I’m in, follow, or book. Chat opens only inside a booked Trip or event.</p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
