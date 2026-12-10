import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { Avatar, Loading, TripCard } from '../components/Common';
import PeopleGrid from '../components/PeopleGrid';
import { IconCamera, IconCup, IconFork, IconGem, IconLandmark, IconMoon, IconMountain } from '../components/Icons';
import { useAsync } from '../lib/useAsync';
import { getGoGroups, getGroupMemberIds, getGroups, getHosts, getMembers, getMyGroups, getPosts, getTrips, joinGroups, leaveGroup } from '../lib/api';
import { usePostState } from '../components/PostActions';
import { useReactions } from '../components/EventActions';
import { useAuth } from '../lib/auth';
import { categoryByGroup, categoryCoverUrl, SITE_URL } from '../lib/categories';
import { buildPeople } from './Community';
import { Composer, PostCard } from './Feed';
import NotFound from './NotFound';

const CAT_ICONS = { hikers: <IconMountain />, foodies: <IconFork />, culture: <IconLandmark />, posh: <IconGem />, coffee: <IconCup />, content: <IconCamera />, nightlife: <IconMoon /> };

// One full page per community: cover, name + member count, Join + Share,
// Activity / Plans / People tabs, and an interest-only About panel.
// Data is real throughout: members from profiles/hosts, plans from Trips and
// plan posts in the group, posts from the Feed group. Nothing here is copied
// from the mockup — where nothing exists yet, the page says so.
export default function CommunityPage() {
  const { group } = useParams();
  const cat = categoryByGroup(group);
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('activity');
  const [shareOpen, setShareOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const [shareMsg, setShareMsg] = useState('');
  const [mineTick, setMineTick] = useState(0);
  const [tick, setTick] = useState(0);

  // Hooks run unconditionally (cat may be null for an unknown group slug).
  const hosts = useAsync(() => getHosts().catch(() => []), []);
  const members = useAsync(() => getMembers(200).catch(() => []), []);
  const trips = useAsync(() => getTrips().catch(() => []), []);
  const posts = useAsync(() => getPosts(60, { tags: [cat ? cat.group : '-'] }).catch(() => []), [cat?.group, tick]);
  const groups = useAsync(() => getGroups().catch(() => []), []);
  const mine = useAsync(() => getMyGroups(user?.id), [user?.id, mineTick]);
  const myGroups = mine.data || [];
  const postIds = [...(posts.data || []).map((p) => p.id)].filter(Boolean);
  const postState = usePostState(postIds);
  const eventIds = [...(posts.data || []).map((p) => p.event?.id)].filter(Boolean);
  const reactions = useReactions(eventIds);
  const goGroups = useAsync(() => getGoGroups(eventIds).catch(() => ({})), [eventIds.join()]);

  // Members of this community = the people who JOINED it (group_members).
  // The old code listed everyone whose vibe interests matched — that is
  // discovery, not membership, and it is why the counts disagreed (3 joined
  // vs 17 interested). The joined list below is what the People tab shows.
  const joinedIds = useAsync(() => getGroupMemberIds(cat?.group), [cat?.group]);
  const interestPeople = useMemo(
    () => (cat ? buildPeople(hosts.data || [], members.data || [], trips.data || []).filter((p) => p.cats.includes(cat.key)) : []),
    [hosts.data, members.data, trips.data, cat],
  );
  const joinedPeople = useMemo(() => {
    if (!cat || !joinedIds.data) return null;
    const ids = new Set(joinedIds.data);
    return buildPeople(
      (hosts.data || []).filter((h) => ids.has(h.user_id)),
      (members.data || []).filter((m) => ids.has(m.id)),
      trips.data || [],
    );
  }, [cat, joinedIds.data, hosts.data, members.data, trips.data]);
  // Until the group_member_ids function is deployed (see api.js), joinedIds
  // is null and the tab falls back to interest-matched people. The COUNT below
  // is always the joined count, never the interest count.
  const people = joinedPeople ?? interestPeople;
  const groupRow = (groups.data || []).find((g) => g.slug === cat?.group);
  // The community's moderator, picked from hosts in Admin > Communities.
  // Nothing is invented: no row, no moderator shown.
  const moderator = useMemo(() => {
    if (!groupRow?.moderator_host_id) return null;
    return (hosts.data || []).find((h) => h.id === groupRow.moderator_host_id) || null;
  }, [groupRow, hosts.data]);
  const isModerator = !!user && !!moderator && moderator.user_id === user.id;
  // ONE true member count everywhere: the joined-member count from getGroups
  // (the group_counts view over group_members). Never the interest-matched
  // people length. `??` (not `||`) so a real 0 stays 0. Falls back to the
  // joined list length once that has loaded; null (shown as …) while loading.
  const memberCount = groupRow?.members ?? joinedPeople?.length ?? null;
  const groupName = (slug) => (groups.data || []).find((g) => g.slug === slug)?.name || slug;
  const communityOf = (post) => {
    const c = categoryByGroup((post.tags || [])[0]);
    if (!c) return null;
    const g = (groups.data || []).find((x) => x.slug === c.group);
    return { name: c.label, cover: c.cover, members: g?.members ?? null };
  };

  // Plans: Trips whose interests match this community, upcoming first, then
  // past ones; plus plan posts ("I'm going to…") from the Feed group.
  const plans = useMemo(() => {
    if (!cat) return { upcoming: [], past: [] };
    const now = Date.now();
    const matching = (trips.data || []).filter((t) => (t.interests || []).some((i) => cat.interests.includes(i)));
    const upcoming = matching.filter((t) => !t.starts_at || new Date(t.starts_at).getTime() >= now);
    const past = matching.filter((t) => t.starts_at && new Date(t.starts_at).getTime() < now);
    return { upcoming, past };
  }, [trips.data, cat]);
  const planPosts = (posts.data || []).filter((p) => p.kind === 'plan');

  const joined = cat ? myGroups.includes(cat.group) : false;
  async function toggleJoin() {
    if (!cat) return;
    if (!user) { navigate(`/join?next=${encodeURIComponent(`/communities/${cat.group}`)}`); return; }
    try {
      if (joined) await leaveGroup(user.id, cat.group); else await joinGroups(user.id, [cat.group]);
      setMineTick((t) => t + 1);
    } catch { /* try again */ }
  }

  const pageUrl = cat ? `${SITE_URL}/communities/${cat.group}` : SITE_URL;
  async function copyLink() {
    try { await navigator.clipboard.writeText(pageUrl); setShareMsg('Link copied'); setTimeout(() => setShareMsg(''), 2000); } catch { /* clipboard blocked */ }
    setShareOpen(false);
  }
  async function doShare() {
    try {
      if (navigator.share) await navigator.share({ url: pageUrl, title: `${cat?.label} | ZaNiheza` });
      else await copyLink();
    } catch { /* cancelled */ }
    setShareOpen(false);
  }

  if (!cat) return <NotFound />;

  const loading = hosts.loading || members.loading;
  const tabs = [
    ['activity', 'Activity'],
    ['plans', `Plans${plans.upcoming.length ? ` (${plans.upcoming.length})` : ''}`],
    ['people', `People${memberCount === null ? '' : ` (${memberCount})`}`],
  ];
  return (
    <>
      <Seo
        title={`${cat.label} — Communities`}
        description={cat.about}
        image={categoryCoverUrl(cat) || undefined}
      />
      <article className="comm-page">
        <div className="container">
          <Link to="/communities" className="comm-back">&larr; All communities</Link>
        </div>
        <div className="comm-cover" style={cat.cover ? { backgroundImage: `url(${cat.cover})` } : undefined}>
          {cat.cover ? <img src={cat.cover} alt={`${cat.label} — community cover`} /> : <span className="comm-cover__icon">{CAT_ICONS[cat.key]}</span>}
          {cat.cover && <span className="comm-cover__badge" style={{ background: cat.accent, color: cat.accentInk }} aria-hidden="true">{CAT_ICONS[cat.key]}</span>}
        </div>
        <div className="container">
          <header className="comm-head">
            <div>
              <h1>{cat.label}</h1>
              <p className="comm-head__meta">{memberCount === null ? '…' : memberCount} {memberCount === 1 ? 'member' : 'members'} · {cat.line}</p>
            </div>
            <div className="comm-head__actions">
              <button type="button" className={joined ? 'btn btn--outline' : 'btn btn--amber'} aria-pressed={joined} onClick={toggleJoin}>{joined ? 'Joined' : 'Join'}</button>
              <button type="button" className="btn btn--outline" onClick={() => setShareOpen(true)}>Share</button>
              {shareMsg && <span className="post-act__msg" role="status">{shareMsg}</span>}
            </div>
          </header>

          {moderator && (
            <p className="comm-mod">
              <span className="comm-mod__label">Moderated by</span>
              <Link to={`/hosts/${moderator.slug || moderator.id}`} className="comm-mod__who">
                <Avatar src={moderator.photo_url} illustration={moderator.avatar_illustration} name={moderator.name} size="avatar--sm" />
                <b>{moderator.name}</b>
              </Link>
            </p>
          )}

          <section className="comm-about" aria-label={`About ${cat.label}`}>
            <h2>About {cat.label}</h2>
            <p>{cat.about}</p>
          </section>

          <div className="tabs" role="group" aria-label="Community sections">
            {tabs.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={tab === key} className={tab === key ? 'is-on' : ''} onClick={() => setTab(key)}>{label}</button>
            ))}
          </div>

          {tab === 'activity' && (
            <>
              {user && (
                <div className="comm-post">
                  <button type="button" className="btn btn--outline" onClick={() => setComposing(true)}>+ Post in {cat.label}</button>
                  <span className="small muted">Posts appear here right away. {moderator ? `${moderator.name} moderates this community.` : 'The ZaNiheza team moderates this community.'}</span>
                </div>
              )}
              <div className="feed-list">
              {posts.loading ? <Loading /> : (posts.data || []).length ? (
                (user ? posts.data : posts.data.slice(0, 4)).map((p) => (
                  <PostCard key={p.id} post={p} mine={user?.id === p.author_id} canRemove={isAdmin} canHide={isModerator} groupName={groupName} onTag={() => navigate(`/feed?g=${cat.group}`)} onDeleted={() => setTick((t) => t + 1)} reactions={reactions} goGroups={goGroups.data} postState={postState} shareCommunity={communityOf(p)} />
                ))
              ) : (
                <div className="empty"><strong>Nothing in {cat.label} yet</strong>Be the first to share something with this community.</div>
              )}
              {!user && !posts.loading && (posts.data || []).length > 0 && (
                <div className="feed-gate">
                  <strong>Join the conversation</strong>
                  <span>Join free to see every post, join groups and share your own plans.</span>
                  <div className="feed-gate__ctas">
                    <Link to={`/join?next=${encodeURIComponent(`/communities/${cat.group}`)}`} className="btn btn--amber">Join free</Link>
                    <Link to={`/login?next=${encodeURIComponent(`/communities/${cat.group}`)}`} className="btn btn--outline">Sign in</Link>
                  </div>
                </div>
              )}
              </div>
            </>
          )}

          {tab === 'plans' && (
            <div>
              {trips.loading ? <Loading /> : plans.upcoming.length ? (
                <div className="comm-trips">
                  {plans.upcoming.map((t) => <TripCard key={t.id} trip={t} />)}
                </div>
              ) : (
                <div className="empty"><strong>No upcoming Trips in {cat.label} yet</strong>Hosts in this community haven’t published a Trip here yet.</div>
              )}
              {plans.past.length > 0 && (
                <>
                  <h3 style={{ marginTop: '1.5rem' }}>Past Trips</h3>
                  <div className="comm-trips">
                    {plans.past.map((t) => <TripCard key={t.id} trip={t} />)}
                  </div>
                </>
              )}
              {planPosts.length > 0 && (
                <>
                  <h3 style={{ marginTop: '1.5rem' }}>Plans from members</h3>
                  <div className="feed-list">
                    {planPosts.map((p) => (
                      <PostCard key={p.id} post={p} mine={user?.id === p.author_id} canRemove={isAdmin} canHide={isModerator} groupName={groupName} onTag={() => navigate(`/feed?g=${cat.group}`)} onDeleted={() => setTick((t) => t + 1)} reactions={reactions} goGroups={goGroups.data} postState={postState} shareCommunity={communityOf(p)} />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'people' && (
            <div>
              {loading ? <Loading /> : people.length ? (
                <>
                  <PeopleGrid people={people} />
                  <p className="small muted" style={{ marginTop: '1rem' }}>Members with a real photo show first. The featured member changes daily, so different members are featured over time.</p>
                </>
              ) : (
                <div className="empty"><strong>No members in {cat.label} yet</strong>Join this community and your card appears here.</div>
              )}
            </div>
          )}
        </div>
      </article>

      {composing && <Composer groups={groups.data || []} defaultTag={cat.group} lockedTag={cat.group} onClose={() => setComposing(false)} onPosted={() => { setComposing(false); setTick((t) => t + 1); }} />}

      {shareOpen && (
        <div className="sheet" onClick={() => setShareOpen(false)}>
          <div className="sheet__panel share-preview" role="dialog" aria-modal="true" aria-label="Share preview" onClick={(e) => e.stopPropagation()}>
            <div className="sheet__head">
              <button type="button" className="sheet__x" aria-label="Close" onClick={() => setShareOpen(false)}>×</button>
              <strong>Share {cat.label}</strong>
              <span />
            </div>
            {cat.cover && <img className="share-preview__img" src={cat.cover} alt={`${cat.label} — community cover`} />}
            <p style={{ margin: '.75rem 0 0' }}><b>{cat.label}</b>{` · ${memberCount === null ? '…' : memberCount} ${memberCount === 1 ? 'member' : 'members'}`}</p>
            <p className="small muted" style={{ margin: '.25rem 0 0' }}>Shared communities preview with the {cat.label} cover image — never an avatar, never a screenshot.</p>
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
