import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import ConfirmButton from '../components/ConfirmButton';
import { Loading } from '../components/Common';
import { EventCard, eventHref } from '../components/Events';
import { IconCamera, IconCup, IconFork, IconGem, IconLandmark, IconMoon, IconMountain, IconPin } from '../components/Icons';
import { useAsync } from '../lib/useAsync';
import { createPost, deletePost, getEvents, getGoGroups, getGroups, getMyGroups, getMyList, getPosts, hidePost, joinGroups, leaveGroup } from '../lib/api';
import { useReactions } from '../components/EventActions';
import Carousel from '../components/Carousel';
import PostActions, { usePostState } from '../components/PostActions';
import { useAuth } from '../lib/auth';
import { uploadImage } from '../lib/supabase';
import { TOWNS } from '../lib/content';
import { categoryByGroup, categoryCoverUrl } from '../lib/categories';
import { avatarSrc } from '../lib/avatars';
import { dayNum, formatDate, initials } from '../lib/format';

const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 60) return `${Math.max(1, m)}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  return formatDate(iso, { day: 'numeric', month: 'short' });
};
// Signed-out visitors see this many posts, then a card to join or sign in
const PREVIEW = 4;
const Plus = () => <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
const Close = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>;

// Community icons, same as the Communities page (Communities.jsx) and the
// community pages (CommunityPage.jsx), keyed by community key.
const COMMUNITY_ICONS = { hikers: <IconMountain />, foodies: <IconFork />, culture: <IconLandmark />, posh: <IconGem />, coffee: <IconCup />, content: <IconCamera />, nightlife: <IconMoon /> };
const communityIcon = (slug) => { const cat = categoryByGroup(slug); return cat ? COMMUNITY_ICONS[cat.key] : null; };

// The post sheet, opened from the + button. Hosts and the team add photos and group tags;
// everyone can share a thought or where they're going.
export function Composer({ groups, defaultTag, onPosted, onClose, lockedTag }) {
  const { user, host, isStaff } = useAuth();
  const media = isStaff || host?.status === 'approved';
  const [kind, setKind] = useState('text');
  const [body, setBody] = useState('');
  const [town, setTown] = useState(media ? '' : 'Kigali');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [photos, setPhotos] = useState([]);
  const [tags, setTags] = useState(defaultTag ? [defaultTag] : []);
  const [asTeam, setAsTeam] = useState(isStaff && !host);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const plan = kind === 'plan';
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);

  async function addPhotos(e) {
    const files = [...(e.target.files || [])].slice(0, 4 - photos.length);
    if (!files.length) return;
    setUploading(true); setError('');
    try {
      const urls = [];
      for (const f of files) urls.push(await uploadImage(f, `members/${user.id}`));
      setPhotos((p) => [...p, ...urls].slice(0, 4));
    } catch (x) { setError(`Upload failed: ${x.message}`); }
    setUploading(false); e.target.value = '';
  }
  const toggleTag = (slug) => setTags((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : t.length < 3 ? [...t, slug] : t));

  // Posting from a community page locks the post to that community: the tag
  // is forced on, so the post appears in that community's Activity right away.
  const lockedName = lockedTag ? (groups || []).find((g) => g.slug === lockedTag)?.name : null;
  const submitTags = lockedTag ? [lockedTag] : tags;
  async function submit(e) {
    e.preventDefault();
    if (!plan && !body.trim() && !photos.length) { setError('Write something or add a photo.'); return; }
    setBusy(true); setError('');
    try {
      await createPost(user.id, plan
        ? { kind: 'plan', town, date_from: from || null, date_to: to || null, body: body.trim() || null, ...(lockedTag ? { tags: submitTags } : {}) }
        : { kind: 'text', body: body.trim() || null, town: town || null, ...(media ? { photos, tags: submitTags, as_team: isStaff && asTeam } : lockedTag ? { tags: submitTags } : {}) });
      onPosted();
    } catch (err) { setError(err.message || 'Please try again.'); setBusy(false); }
  }

  return (
    <div className="sheet" onClick={onClose}>
      <form className="sheet__panel feed-compose" role="dialog" aria-modal="true" aria-label="New post" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <div className="sheet__head">
          <button type="button" className="sheet__x" aria-label="Close" onClick={onClose}><Close /></button>
          <strong>New post</strong>
          <button className="btn btn--amber btn--small" disabled={busy || uploading}>{busy ? 'Posting…' : 'Post'}</button>
        </div>
        {lockedTag && <p className="small" style={{ margin: 0 }}>Posting in <b>#{lockedName || lockedTag}</b> — it will appear in that community right away.</p>}
        {!media && (
          <div className="feed-compose__tabs" role="group" aria-label="What are you posting?">
            <button type="button" aria-pressed={!plan} className={!plan ? 'is-on' : ''} onClick={() => setKind('text')}>Post</button>
            <button type="button" aria-pressed={plan} className={plan ? 'is-on' : ''} onClick={() => setKind('plan')}><IconPin />I’m going to…</button>
          </div>
        )}
        {plan && (
          <div className="feed-compose__plan">
            <label>Where<select value={town} onChange={(e) => setTown(e.target.value)}>{TOWNS.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label>To<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
        )}
        <label className="sr-only" htmlFor="feed-body">Your post</label>
        <textarea id="feed-body" rows={media ? 4 : 3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} autoFocus
          placeholder={plan ? 'Anything to add? e.g. Hiker, looking for a travel buddy' : media ? 'What’s happening? A hike this Saturday, a new café, last night’s photos…' : 'Share something with travelers and hosts'} />
        {media && !plan && (
          <>
            <div className="feed-compose__photos">
              {photos.map((url) => (
                <figure key={url}><img src={url} alt="" /><button type="button" aria-label="Remove photo" onClick={() => setPhotos((p) => p.filter((u) => u !== url))}>×</button></figure>
              ))}
              {photos.length < 4 && (
                <label className="feed-compose__add">
                  <input type="file" accept="image/*" multiple onChange={addPhotos} className="sr-only" />
                  <span aria-hidden="true">+</span>{uploading ? 'Uploading…' : 'Photos'}
                </label>
              )}
            </div>
            {!lockedTag && (
              <fieldset className="feed-compose__tags">
                <legend>Communities <span className="hint">(up to 3)</span></legend>
                <div>{groups.map((g) => <button key={g.slug} type="button" aria-pressed={tags.includes(g.slug)} className={tags.includes(g.slug) ? 'is-on' : ''} onClick={() => toggleTag(g.slug)}>{communityIcon(g.slug)}#{g.name}</button>)}</div>
              </fieldset>
            )}
            <div className="feed-compose__row">
              <label>Town <span className="hint">(optional)</span><select value={town} onChange={(e) => setTown(e.target.value)}><option value="">Anywhere</option>{TOWNS.map((t) => <option key={t}>{t}</option>)}</select></label>
              {isStaff && <label className="check"><input type="checkbox" checked={asTeam} onChange={(e) => setAsTeam(e.target.checked)} /> Post as ZaNiheza</label>}
            </div>
          </>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </div>
  );
}

function Author({ post, shared = false }) {
  if (post.as_team) {
    return (
      <div className="feed-author">
        <img className="feed-face feed-face--team" src="/favicon/apple-touch-icon.png" alt="" width="44" height="44" />
        <span><span className="feed-author__name"><b>ZaNiheza</b><span className="ev-badge ev-badge--team">Team</span></span><span className="small muted">{[post.town, ago(post.created_at)].filter(Boolean).join(' · ')}</span></span>
      </div>
    );
  }
  const h = post.hostOf;
  const m = post.member;
  const name = h?.name || m?.first_name || 'A member';
  const photo = h?.photo_url || m?.avatar_url;
  const illustration = m?.avatar_illustration || null;
  const href = h?.slug ? `/hosts/${h.slug}` : m?.slug ? `/travelers/${m.slug}` : null;
  const where = post.town || (h ? h.town : [m?.home_city, m?.country].filter(Boolean).join(', '));
  const face = photo ? <img className="feed-face" src={photo} alt="" width="44" height="44" /> : illustration ? <img className="feed-face" src={avatarSrc(illustration)} alt="Illustrated avatar — not a photo" width="44" height="44" /> : <span className="feed-face feed-face--blank">{initials(name)}</span>;
  return (
    <div className="feed-author">
      {href ? <Link to={href} aria-hidden="true" tabIndex={-1}>{face}</Link> : face}
      <span>
        <span className="feed-author__name"><b>{href ? <Link to={href}>{name}</Link> : name}</b>{shared ? <span className="feed-author__did">shared an event</span> : h ? <span className="ev-badge ev-badge--host">Host</span> : <span className="ev-badge">Traveler</span>}</span>
        <span className="small muted">{[where, ago(post.created_at)].filter(Boolean).join(' · ')}</span>
      </span>
    </div>
  );
}

// "Reposted by Ana" / "Ana and 2 others shared this"
function Sharers({ list }) {
  if (!list?.length) return null;
  const first = list[0];
  const name = first.href ? <Link to={first.href}>{first.name}</Link> : first.name;
  return <p className="feed-sharers"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></svg>{name}{list.length > 1 ? ` and ${list.length - 1} other${list.length > 2 ? 's' : ''}` : ''} shared this</p>;
}

// Shared with the per-community pages (src/pages/CommunityPage.jsx), which
// render the same post cards for one community's Activity tab.
export function PostCard({ post, mine, canRemove, canHide, groupName, onTag, onDeleted, reactions, goGroups, postState, highlight, shareCommunity }) {
  async function remove() {
    await deletePost(post.id);
    onDeleted();
  }
  async function hide() {
    await hidePost(post.id);
    onDeleted();
  }
  const photos = post.photos || [];
  const ev = post.event_id ? post.event : null;
  return (
    <article className={`feed-post${highlight ? ' is-highlight' : ''}`} id={`post-${post.id}`}>
      <Sharers list={post.sharers} />
      <div className="feed-post__head">
        <Author post={post} shared={!!ev} />
        {ev && ev.runner_type === 'outside' && <span className="ev-badge">Shared event</span>}
        {(mine || canRemove) && <ConfirmButton question="Delete this post?" yes="Delete" onConfirm={remove}>Delete</ConfirmButton>}
        {canHide && !mine && !canRemove && <ConfirmButton question="Hide this post from the community?" yes="Hide" onConfirm={hide}>Hide</ConfirmButton>}
      </div>
      {post.kind === 'plan' && (
        <div className="feed-plan">
          <IconPin />
          <span><b>Going to {post.town}</b>{post.date_from && <span className="small">{formatDate(post.date_from, { day: 'numeric', month: 'short' })}{post.date_to ? ` – ${formatDate(post.date_to, { day: 'numeric', month: 'short' })}` : ''}</span>}</span>
          <Link className="btn btn--outline btn--small" to={`/hosts?town=${encodeURIComponent(post.town || '')}`}>{post.town} hosts</Link>
        </div>
      )}
      {post.body && <p className="feed-post__body">{post.body}</p>}
      {photos.length > 0 && <Carousel photos={photos} label="Post photos" />}
      {ev && <EventCard event={ev} reactions={reactions} groups={goGroups?.[ev.id] || []} source="feed" variant="feed" post={post} postState={postState} />}
      {post.kind === 'trip_share' && post.trip && <Link className="chip" to={`/trips/${post.trip.slug}`}>Trip: {post.trip.title}</Link>}
      {(post.tags || []).length > 0 && (
        <div className="feed-tags">{post.tags.map((t) => <button key={t} type="button" onClick={() => onTag(t)}>{communityIcon(t)}#{groupName(t)}</button>)}</div>
      )}
      {!ev && <PostActions post={post} state={postState} mine={mine} shareCommunity={shareCommunity} />}
    </article>
  );
}

export default function Feed() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = params.get('g') || 'all';
  const city = params.get('city') || 'all';
  const [tick, setTick] = useState(0);
  const [mineTick, setMineTick] = useState(0);
  const [composing, setComposing] = useState(false);
  const groups = useAsync(() => getGroups().catch(() => []), [mineTick]);
  const mine = useAsync(() => getMyGroups(user?.id), [user?.id, mineTick]);
  const myGroups = mine.data || [];
  const opts = filter === 'events' ? { kind: 'event_share' } : filter === 'mine' ? { tags: myGroups.length ? myGroups : ['-'] } : filter !== 'all' ? { tags: [filter] } : {};
  const myList = filter === 'mylist';
  const posts = useAsync(() => (myList ? Promise.resolve([]) : getPosts(60, opts)), [tick, filter, myGroups.join()]);
  const saved = useAsync(() => (myList && user ? getMyList(user.id) : Promise.resolve([])), [filter, user?.id]);
  const focusId = params.get('post');
  const focus = useAsync(() => (focusId ? getPosts(1, { id: focusId }).then((r) => r[0] || null).catch(() => null) : Promise.resolve(null)), [focusId]);
  const eventIds = [...(posts.data || []).map((p) => p.event?.id), ...(saved.data || []).map((e) => e.id), focus.data?.event?.id].filter(Boolean);
  const reactions = useReactions(eventIds);
  const postIds = [...(posts.data || []).map((p) => p.id), focus.data?.id].filter(Boolean);
  const postState = usePostState(postIds);
  const goGroups = useAsync(() => getGoGroups(eventIds).catch(() => ({})), [eventIds.join()]);
  const events = useAsync(() => getEvents({ limit: 5 }), []);
  const refresh = () => setTick((t) => t + 1);
  const list = groups.data || [];
  const group = list.find((g) => g.slug === filter);
  const groupName = (slug) => list.find((g) => g.slug === slug)?.name || slug;
  // Share rule: a post's share preview always shows its community's main cover image —
  // never an avatar, never a photo from inside the post, never a screenshot.
  const communityOf = (post) => {
    const cat = categoryByGroup((post.tags || [])[0]);
    if (!cat) return null;
    const g = list.find((x) => x.slug === cat.group);
    return { name: cat.label, cover: cat.cover, members: g?.members || null };
  };
  // The Feed's own share image: the focused post's community cover, else the open group's cover.
  const shareImage = categoryCoverUrl((focus.data && categoryByGroup((focus.data.tags || [])[0])) || (group && categoryByGroup(group.slug)));
  const show = (k) => { const next = {}; if (k !== 'all') next.g = k; if (city !== 'all') next.city = city; setParams(next); window.scrollTo(0, 0); };
  const showCity = (c) => { const next = {}; if (filter !== 'all') next.g = filter; if (c !== 'all') next.city = c; setParams(next); window.scrollTo(0, 0); };
  const inCity = (p) => city === 'all' || [p.town, p.body, p.event?.town, p.event?.place, p.event?.title].filter(Boolean).join(' ').toLowerCase().includes(city.toLowerCase());
  const joined = group && myGroups.includes(group.slug);

  async function toggleJoin() {
    if (!user) { navigate(`/join?next=${encodeURIComponent(`/feed?g=${group.slug}`)}`); return; }
    try {
      if (joined) await leaveGroup(user.id, group.slug); else await joinGroups(user.id, [group.slug]);
      setMineTick((t) => t + 1);
    } catch { /* try again */ }
  }
  function compose() {
    if (!user) { navigate('/join?next=/feed'); return; }
    setComposing(true);
  }

  const chips = [['all', 'For you'], ...(user ? [['mylist', 'My List']] : []), ...(myGroups.length ? [['mine', 'My communities']] : []), ['events', 'Events'], ...list.map((g) => [g.slug, g.name])];

  return (
    <>
      <Seo title={group ? `${group.name} on the Feed` : 'Feed'} description={group?.description || 'What’s on with ZaNiheza: events, hikes, food and plans from hosts and travelers in Rwanda.'} image={shareImage || undefined} />
      <section className="feed">
        <h1 className="sr-only">Feed</h1>
        <div className="feed-chips" role="group" aria-label="Show">
          <div className="container feed-chips__row">
            {[['all', 'All locations'], ['Lagos', 'Lagos'], ['Kigali', 'Kigali']].map(([k, label]) => (
              <button key={k} type="button" aria-pressed={city === k} className={city === k ? 'is-on' : ''} onClick={() => showCity(k)}>{label}</button>
            ))}
            {chips.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={filter === k} className={filter === k ? 'is-on' : ''} onClick={() => show(k)}>{['all', 'mine', 'events', 'mylist'].includes(k) ? label : `#${label}`}</button>
            ))}
          </div>
        </div>
        <div className="container feed-grid">
          <div className="feed-list">
            {group && (
              <div className="feed-group">
                <span><b>#{group.name}</b><span className="small">{group.description}{group.members ? ` · ${group.members} ${group.members === 1 ? 'member' : 'members'}` : ''}</span></span>
                <button type="button" className={joined ? 'btn btn--outline btn--small' : 'btn btn--amber btn--small'} aria-pressed={joined} onClick={toggleJoin}>{joined ? 'Joined' : 'Join'}</button>
              </div>
            )}
            {focus.data && !myList && <PostCard post={focus.data} highlight mine={user?.id === focus.data.author_id} canRemove={isAdmin} groupName={groupName} onTag={show} onDeleted={refresh} reactions={reactions} goGroups={goGroups.data} postState={postState} shareCommunity={communityOf(focus.data)} />}
            {myList ? (saved.loading ? <Loading /> : (saved.data || []).length ? (saved.data || []).map((e) => {
              const past = new Date(e.ends_at || e.starts_at).getTime() < Date.now() - 86400000;
              return <div key={e.id} className={past || e.status === 'cancelled' ? 'feed-saved is-past' : 'feed-saved'}>{(past || e.status === 'cancelled') && <span className="feed-saved__tag">{e.status === 'cancelled' ? 'Cancelled' : 'Past'}</span>}<EventCard event={e} reactions={reactions} groups={goGroups.data?.[e.id] || []} source="my_list" /></div>;
            }) : <div className="empty"><strong>Your list is empty</strong>Tap My List on any event to keep it here. Only you can see your list.</div>) : posts.loading ? <Loading /> : (posts.data || []).length
              ? (user ? posts.data : posts.data.slice(0, PREVIEW)).filter(inCity).filter((p) => p.id !== focus.data?.id).map((p) => <PostCard key={p.id} post={p} mine={user?.id === p.author_id} canRemove={isAdmin} groupName={groupName} onTag={show} onDeleted={refresh} reactions={reactions} goGroups={goGroups.data} postState={postState} shareCommunity={communityOf(p)} />)
              : <div className="empty"><strong>{group ? `Nothing in #${group.name} yet` : 'Nothing here yet'}</strong></div>}
            {!user && !posts.loading && !myList && (
              <div className="feed-gate">
                <strong>{(posts.data || []).length > PREVIEW ? 'There’s more on the Feed' : 'Join the conversation'}</strong>
                <span>Join free to see every post, join groups and share your own plans.</span>
                <div className="feed-gate__ctas">
                  <Link to={`/join?next=${encodeURIComponent(`/feed${group ? `?g=${group.slug}` : ''}`)}`} className="btn btn--amber">Join free</Link>
                  <Link to={`/login?next=${encodeURIComponent('/feed')}`} className="btn btn--outline">Sign in</Link>
                </div>
              </div>
            )}
          </div>
          <aside className="feed-side">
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
          </aside>
        </div>
        <button type="button" className="feed-fab" aria-label="New post" onClick={compose}><Plus /></button>
      </section>
      {composing && <Composer groups={list} defaultTag={group?.slug} onClose={() => setComposing(false)} onPosted={() => { setComposing(false); refresh(); }} />}
    </>
  );
}
