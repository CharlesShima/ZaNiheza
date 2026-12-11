import { supabase, run, isConfigured, demoCheckout, demoAiMatch } from './supabase';

const TRIP_FIELDS = '*, host:hosts(id, slug, name, photo_url, town, home_country, languages, formats)';

export async function getTrips({ pilotsOnly = false, town, theme } = {}) {
  if (!isConfigured) return [];
  let q = supabase.from('trips').select(TRIP_FIELDS).in('status', ['approved', 'completed']).order('starts_at', { ascending: true });
  if (pilotsOnly) q = q.eq('is_pilot', true);
  if (town) q = q.eq('town', town);
  if (theme) q = q.eq('theme', theme);
  return run(q);
}
export const getTrip = (slug) => run(supabase.from('trips').select(TRIP_FIELDS).eq('slug', slug).maybeSingle());

export const getHosts = () => run(supabase.from('hosts').select('*').eq('status', 'approved').order('created_at'));
export const getHost = (slugOrId) => run(supabase.from('hosts').select('*').eq(/^[0-9a-f-]{36}$/i.test(slugOrId || '') ? 'id' : 'slug', slugOrId).maybeSingle());
export const getHostTrips = (hostId) =>
  run(supabase.from('trips').select('*').eq('host_id', hostId).in('status', ['approved', 'completed']).order('starts_at'));

export function getReviews({ hostId, limit, withPhotos } = {}) {
  let q = supabase.from('reviews').select('*, trip:trips(title, slug, town)').eq('status', 'published').order('created_at', { ascending: false });
  if (hostId) q = q.eq('host_id', hostId);
  if (limit) q = q.limit(limit);
  return run(q).then((rows) => (withPhotos ? rows.filter((r) => r.photos?.length) : rows));
}

// ---------- Events and the Feed ----------
const EVENT_FIELDS = '*, host:hosts!events_host_id_fkey(id, slug, name, photo_url, town, user_id), organizer:organizers!events_organizer_id_fkey(id, slug, name, logo_url, town), partner:partners!events_partner_id_fkey(id, name, logo_url, website)';
export function getEvents({ limit } = {}) {
  if (!isConfigured) return Promise.resolve([]);
  let q = supabase.from('events').select(EVENT_FIELDS).eq('status', 'approved').eq('visibility', 'public')
    .gte('starts_at', new Date().toISOString()).order('starts_at', { ascending: true });
  if (limit) q = q.limit(limit);
  return run(q);
}
export const getEvent = (slug) => run(supabase.from('events').select(EVENT_FIELDS).eq('slug', slug).maybeSingle());
// A link-only event, opened with its invite code. Adds the host or organizer details.
export async function getEventByInvite(slug, token) {
  const rows = await run(supabase.rpc('event_by_invite', { p_slug: slug, p_token: token }));
  const e = rows?.[0];
  if (!e) return null;
  if (e.host_id) e.host = await run(supabase.from('hosts').select('id, slug, name, photo_url, town, user_id').eq('id', e.host_id).maybeSingle()).catch(() => null);
  if (e.organizer_id) e.organizer = await run(supabase.from('organizers').select('id, slug, name, logo_url, town').eq('id', e.organizer_id).maybeSingle()).catch(() => null);
  if (e.partner_id) e.partner = await run(supabase.from('partners').select('id, name, logo_url, website').eq('id', e.partner_id).maybeSingle()).catch(() => null);
  return e;
}
export const getMyEventBooking = (eventId, userId) =>
  run(supabase.from('bookings').select('id, status, seats').eq('event_id', eventId).eq('user_id', userId)
    .in('status', ['going', 'requested', 'confirmed', 'paid']).maybeSingle());
export const joinEvent = (eventId, people = 1, token = null) =>
  run(supabase.rpc('join_event', { p_event: eventId, p_people: people, p_token: token }));
// Flutterwave — DESIGN ONLY (P0 live, Dec 11, 2026). Charles has not signed
// up for Flutterwave yet, so there is no live checkout. This stub throws so
// no code path can accidentally mark a booking paid. Real integration needs
// Flutterwave keys, a server-side create/verify, and a webhook.
export function startFlutterwaveCheckout() {
  throw new Error('Not connected — design only');
}

export const requestTrip = (tripId, seats, note = null) =>
  run(supabase.rpc('request_trip', { p_trip: tripId, p_seats: seats, p_note: note }));
export const cancelMyBooking = (bookingId) => run(supabase.rpc('cancel_my_booking', { p_booking: bookingId }));

// Feed items, newest first. Reposts and repeat shares of the same post or event collapse into one card
// that says who shared it ("Charles and 2 others"). Each item: { ...post, member, hostOf, sharers: [{name, href}] }
const POST_SELECT = `*, event:events!posts_event_id_fkey(${EVENT_FIELDS}), trip:trips!posts_trip_id_fkey(slug, title, town, starts_at)`;
export async function getPosts(limit = 40, { tags, kind, id } = {}) {
  if (!isConfigured) return [];
  let q = supabase.from('posts').select(POST_SELECT).eq('status', 'published').order('created_at', { ascending: false }).limit(limit);
  if (tags?.length) q = q.overlaps('tags', tags);
  if (kind === 'event_share') q = q.not('event_id', 'is', null);
  else if (kind) q = q.eq('kind', kind);
  if (id) q = q.eq('id', id);
  const posts = await run(q);
  // the originals behind reposts
  const missing = [...new Set(posts.filter((p) => p.repost_of).map((p) => p.repost_of))].filter((x) => !posts.some((p) => p.id === x));
  const originals = missing.length ? await run(supabase.from('posts').select(POST_SELECT).eq('status', 'published').in('id', missing)).catch(() => []) : [];
  const byId = Object.fromEntries([...posts, ...originals].map((p) => [p.id, p]));
  const ids = [...new Set([...posts, ...originals].map((p) => p.author_id))];
  if (!ids.length) return [];
  const [members, hosts, illus] = await Promise.all([
    run(supabase.from('public_members').select('id, first_name, avatar_url, slug, home_city, country').in('id', ids)).catch(() => []),
    run(supabase.from('hosts').select('user_id, name, slug, photo_url, town').eq('status', 'approved').in('user_id', ids)).catch(() => []),
    getIllustrations(ids),
  ]);
  const illusById = Object.fromEntries((illus || []).map((x) => [x.id, x.avatar_illustration]));
  const m = Object.fromEntries(members.map((x) => [x.id, { ...x, avatar_illustration: illusById[x.id] || null }]));
  const h = Object.fromEntries(hosts.map((x) => [x.user_id, x]));
  const who = (uid, team) => (team ? { name: 'ZaNiheza', href: null } : h[uid] ? { name: h[uid].name, href: `/hosts/${h[uid].slug}` } : m[uid] ? { name: m[uid].first_name, href: m[uid].slug ? `/travelers/${m[uid].slug}` : null } : { name: 'A member', href: null });
  // A shared event leaves the Feed the day after it happens
  const dayAgo = Date.now() - 86400000;
  const live = (e) => e && e.status !== 'cancelled' && new Date(e.ends_at || e.starts_at).getTime() > dayAgo;
  const items = []; const seen = {};
  posts.forEach((p) => {
    const base = p.repost_of ? byId[p.repost_of] : p;
    if (!base) return;
    if (base.event_id && !live(base.event)) return;
    const key = base.event_id ? `e:${base.event_id}` : `p:${base.id}`;
    const sharer = p.repost_of || (seen[key] && p.id !== seen[key].id) ? who(p.author_id, p.as_team) : null;
    if (seen[key]) { if (sharer && !seen[key].sharers.some((x) => x.name === sharer.name)) seen[key].sharers.push(sharer); return; }
    const item = { ...base, member: m[base.author_id] || null, hostOf: h[base.author_id] || null, sharers: sharer ? [sharer] : [] };
    seen[key] = item; items.push(item);
  });
  return items;
}
export async function createPost(userId, values) {
  const { error } = await supabase.from('posts').insert({ author_id: userId, ...values });
  if (error) throw error;
}
export async function deletePost(id) {
  const { data, error } = await supabase.from('posts').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('You can’t delete this post (only its author or an admin can).');
}
// A community moderator hides a post in their community: it leaves the Feed
// and the community Activity, but it is not deleted — an admin can unhide it.
// Needs supabase/migration-2026-12-moderator-hide.sql run first; until then
// the database refuses the update and this throws a plain-English error.
export async function hidePost(id) {
  const { data, error } = await supabase.from('posts').update({ status: 'hidden' }).eq('id', id).eq('status', 'published').select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Couldn’t hide this post. The moderator update (supabase/migration-2026-12-moderator-hide.sql) may not be run yet.');
}

// Groups (Hikes, Posh, Food...): anyone can join; hosts and staff tag posts with them
export async function getGroups() {
  if (!isConfigured) return [];
  const [groups, counts] = await Promise.all([
    run(supabase.from('groups').select('slug, name, description, sort_order, moderator_host_id').eq('is_active', true).order('sort_order')),
    run(supabase.from('group_counts').select('slug, members')).catch(() => []),
  ]);
  const n = Object.fromEntries(counts.map((c) => [c.slug, c.members]));
  return groups.map((g) => ({ ...g, members: n[g.slug] || 0 }));
}
// Who joined a group (user ids only). The group_members table's RLS only lets
// a member see their own rows, so the public site cannot list joiners from the
// table directly — the group_member_ids function (supabase/
// migration-2026-12-group-member-ids.sql) returns ids only, and profiles are
// then read from the already-public public_members/hosts. Returns null when
// the function isn't deployed yet; callers fall back to interest-matched
// people until Charles runs the migration.
export async function getGroupMemberIds(slug) {
  if (!isConfigured || !slug) return null;
  try {
    const { data, error } = await supabase.rpc('group_member_ids', { p_slug: slug });
    if (error) throw error;
    return (data || []).map((r) => (typeof r === 'string' ? r : r.user_id)).filter(Boolean);
  } catch { return null; }
}

export async function getMyGroups(userId) {
  if (!isConfigured || !userId) return [];
  const rows = await run(supabase.from('group_members').select('group_slug').eq('user_id', userId)).catch(() => []);
  return rows.map((r) => r.group_slug);
}
export async function joinGroups(userId, slugs) {
  if (!slugs.length) return;
  const { error } = await supabase.from('group_members').upsert(slugs.map((g) => ({ group_slug: g, user_id: userId })), { onConflict: 'group_slug,user_id', ignoreDuplicates: true });
  if (error) throw error;
}
export async function leaveGroup(userId, slug) {
  const { error } = await supabase.from('group_members').delete().eq('group_slug', slug).eq('user_id', userId);
  if (error) throw error;
}

export const getFaqs = () => run(supabase.from('faqs').select('*').eq('is_published', true).order('sort_order'));
export const getHomepageVideos = () => run(supabase.from('homepage_videos').select('*').eq('is_published', true).order('sort_order'));

// ---------- Blog ----------
// Editorial only: admin, internal and guest writers. Not for sharing meetups.
// The table only exists once supabase/migration-2026-12-blog.sql is run, so a
// missing table reads as "no posts yet" instead of breaking the page.
export const BLOG_TOPICS = ["What's new", 'Stories', 'Tips', 'Hidden gems'];
export async function getBlogPosts({ topic } = {}) {
  if (!isConfigured) return [];
  let q = supabase.from('blog_posts').select('*').eq('status', 'published').order('created_at', { ascending: false });
  if (topic) q = q.eq('topic', topic);
  return run(q).catch(() => []);
}
export const getBlogPost = (slug) =>
  run(supabase.from('blog_posts').select('*').eq('slug', slug).eq('status', 'published').maybeSingle()).catch(() => null);
export const getMembers = (limit) => {
  let q = supabase.from('public_members').select('*').order('created_at', { ascending: false });
  if (limit) q = q.limit(limit);
  return run(q);
};

// Best-effort: avatar_illustration only exists on public_members once the avatars
// update is applied to that view (see NEEDS-CHARLES). A missing column must never
// break names or photos, so this fails silently and callers treat it as "none".
const getIllustrations = (ids) => run(supabase.from('public_members').select('id, avatar_illustration').in('id', ids)).catch(() => []);

export const getMyBookings = (userId) =>
  run(supabase.from('bookings')
    .select('*, trip:trips(id, slug, title, town, starts_at, ends_at), event:events!bookings_event_id_fkey(id, slug, title, town, place, starts_at), host:hosts!bookings_host_id_fkey(id, slug, name)')
    .eq('user_id', userId).order('created_at', { ascending: false }));
export const getMyReviews = (userId) => run(supabase.from('reviews').select('trip_id').eq('user_id', userId));
export const getHostBookings = () =>
  run(supabase.from('host_trip_bookings').select('*').order('starts_at', { ascending: true }));
export const getChatLink = (tripId) => run(supabase.from('trip_private').select('chat_link').eq('trip_id', tripId).maybeSingle());

// Inquiries go through the submit-inquiry function (captcha + bot checks), never straight to the database
export async function sendInquiry(values, { token = '', website = '', elapsedMs = 0 } = {}) {
  if (demoCheckout) {
    const { error } = await supabase.from('inquiries').insert({ ...values, status: 'new' });
    if (error) throw error;
    return;
  }
  const res = await fetch('/.netlify/functions/submit-inquiry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ values, token, website, elapsed_ms: elapsedMs }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Please try again.');
  const key = import.meta.env.VITE_WEB3FORMS_KEY;
  if (key && !website) {
    try {
      await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: key, subject: `New ${values.kind} from ${values.full_name}`, from_name: 'ZaNiheza website', ...values }),
      });
    } catch { /* email copy is optional */ }
  }
}


// ---------- AI matching ----------
export const getAiMatches = (userId) => run(supabase.from('ai_matches').select('*').eq('user_id', userId).order('score', { ascending: false }));

export async function requestAiMatches() {
  if (demoAiMatch) return demoAiMatch();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please sign in.');
  const res = await fetch('/.netlify/functions/ai-match', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(body.error || 'AI matching is unavailable right now.'); err.status = res.status; throw err; }
  return body;
}

// ---------- Social: follows, traveler pages, "Going on" ----------
export const getFollowCounts = (userId) =>
  run(supabase.from('follow_counts').select('*').eq('user_id', userId).maybeSingle()).then((r) => r || { followers: 0, following: 0 });
export const getMyFollowees = (userId) =>
  run(supabase.from('follows').select('followee_id').eq('follower_id', userId)).then((rows) => new Set(rows.map((r) => r.followee_id)));
export async function setFollow(me, target, on) {
  const q = on
    ? supabase.from('follows').insert({ follower_id: me, followee_id: target })
    : supabase.from('follows').delete().eq('follower_id', me).eq('followee_id', target);
  const { error } = await q;
  if (error) throw error;
}
export const getTraveler = (slug) => run(supabase.from('public_members').select('*').eq('slug', slug).maybeSingle());
export const getGoing = (userId) => run(supabase.from('public_going').select('*').eq('user_id', userId).order('starts_at'));
export const getFollowedHosts = async (userId) => {
  const ids = await run(supabase.from('follows').select('followee_id').eq('follower_id', userId));
  if (!ids.length) return [];
  return run(supabase.from('hosts').select('id, slug, name, photo_url, town, area, district').eq('status', 'approved').in('user_id', ids.map((r) => r.followee_id)));
};
export const getReviewsBy = (userId) =>
  run(supabase.from('reviews').select('*, trip:trips(title, slug, town)').eq('user_id', userId).eq('status', 'published').order('created_at', { ascending: false }));

// ---------- Hosts: events, Book-me rates, bookings ----------
export const getHostEvents = (hostId) =>
  run(supabase.from('events').select('*').eq('host_id', hostId).order('starts_at', { ascending: false }));
export const getHostPublicEvents = (hostId) =>
  run(supabase.from('events').select('*').eq('host_id', hostId).eq('status', 'approved').eq('visibility', 'public')
    .gte('starts_at', new Date().toISOString()).order('starts_at'));
export const getHostRates = (hostId) => run(supabase.from('host_rates').select('*').eq('host_id', hostId).maybeSingle());
export async function saveHostRates(hostId, values) {
  const { error } = await supabase.from('host_rates').upsert({ host_id: hostId, ...values }, { onConflict: 'host_id' });
  if (error) throw error;
}
export const requestHostTime = ({ hostId, unit, hours, startsAt, people, note }) =>
  run(supabase.rpc('request_host_time', { p_host: hostId, p_unit: unit, p_hours: hours, p_starts_at: startsAt, p_people: people, p_note: note || null }));
export const getAllHostBookings = () => run(supabase.from('host_bookings').select('*').order('happens_at', { ascending: true }));

// Events created by a host or an organizer. Returns the new event (with its invite code).
export async function createEvent(values) {
  const { data, error } = await supabase.from('events').insert(values).select('id, slug, status, visibility, link_token').single();
  if (error) throw error;
  return data;
}
export async function cancelEvent(id) {
  const { data, error } = await supabase.from('events').update({ status: 'cancelled' }).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('You can’t cancel this event.');
}

// ---------- Organizers (venues, cafés, hotels, groups) ----------
export const getMyOrganizer = (userId) => run(supabase.from('organizers').select('*').eq('owner_id', userId).maybeSingle());
export async function saveOrganizer(userId, values, id) {
  const q = id
    ? supabase.from('organizers').update(values).eq('id', id).select('*').single()
    : supabase.from('organizers').insert({ ...values, owner_id: userId }).select('*').single();
  const { data, error } = await q;
  if (error) throw error;
  return data;
}
export const getOrganizer = (slug) => run(supabase.from('organizers').select('*').eq('slug', slug).maybeSingle());
export const getOrganizerEvents = (orgId, { publicOnly = false } = {}) => {
  let q = supabase.from('events').select('*').eq('organizer_id', orgId).order('starts_at', { ascending: !publicOnly ? false : true });
  if (publicOnly) q = q.eq('status', 'approved').eq('visibility', 'public').gte('starts_at', new Date().toISOString());
  return run(q);
};
export const getOrganizerBookings = () => run(supabase.from('organizer_bookings').select('*').order('starts_at', { ascending: true }));

// ---------- Go together: a host leads a small group to an event ----------
const GROUP_FIELDS = 'id, event_id, host_id, price, currency, max_group, meeting_point, meets_at, note, status, host:hosts!event_hosts_host_id_fkey(id, slug, name, photo_url, town)';
// Active groups for these events, each with places taken: { [eventId]: [group, ...] }
export async function getGoGroups(eventIds) {
  if (!isConfigured || !eventIds?.length) return {};
  const groups = await run(supabase.from('event_hosts').select(GROUP_FIELDS).eq('role', 'go_together').eq('status', 'active').in('event_id', eventIds).order('price')).catch(() => []);
  if (!groups.length) return {};
  const counts = await run(supabase.from('event_group_counts').select('*').in('event_host_id', groups.map((g) => g.id))).catch(() => []);
  const taken = Object.fromEntries(counts.map((c) => [c.event_host_id, c.taken]));
  const out = {};
  groups.forEach((g) => { (out[g.event_id] ||= []).push({ ...g, taken: taken[g.id] || 0 }); });
  return out;
}
export const getMyOffer = (eventId, hostId) =>
  run(supabase.from('event_hosts').select(GROUP_FIELDS).eq('event_id', eventId).eq('host_id', hostId).maybeSingle());
export const getMyHostGroups = (hostId) =>
  run(supabase.from('event_hosts').select(`${GROUP_FIELDS}, event:events!event_hosts_event_id_fkey(id, slug, title, starts_at, status)`).eq('host_id', hostId).eq('role', 'go_together').order('created_at', { ascending: false }));
export async function offerGroup(row) {
  const { data, error } = await supabase.from('event_hosts').upsert({ ...row, role: 'go_together' }, { onConflict: 'event_id,host_id' }).select('id, status').single();
  if (error) throw error;
  return data;
}
export async function stopGroup(id) {
  const { data, error } = await supabase.from('event_hosts').update({ status: 'cancelled' }).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('You can’t change this group.');
}
export async function joinGroup(groupId, people = 1) {
  const { data, error } = await supabase.rpc('join_group', { p_group: groupId, p_people: people });
  if (error) throw error;
  return data;
}
export const getMyGroupBookings = (eventId, userId) =>
  run(supabase.from('bookings').select('id, status, seats, event_host_id').eq('event_id', eventId).eq('user_id', userId).eq('kind', 'go_together').in('status', ['going', 'requested', 'confirmed', 'paid']));
// "I'd like company": people who'd join a group if a host led one
export async function getInterest(eventId, userId) {
  const [count, mine] = await Promise.all([
    run(supabase.from('event_interest_counts').select('people').eq('event_id', eventId).maybeSingle()).catch(() => null),
    userId ? run(supabase.from('event_interest').select('event_id').eq('event_id', eventId).eq('user_id', userId).maybeSingle()).catch(() => null) : null,
  ]);
  return { people: count?.people || 0, mine: !!mine };
}
export async function setInterest(eventId, userId, on) {
  const q = on
    ? supabase.from('event_interest').insert({ event_id: eventId, user_id: userId })
    : supabase.from('event_interest').delete().eq('event_id', eventId).eq('user_id', userId);
  const { error } = await q;
  if (error && !/duplicate/.test(error.message)) throw error;
}
// Upcoming public events someone could join, for "Is it already on ZaNiheza?"
export const searchEvents = (text) =>
  run(supabase.from('events').select('id, slug, title, starts_at, town, place, runner_type, runner_name, posted_by').eq('status', 'approved').eq('visibility', 'public')
    .gte('starts_at', new Date().toISOString()).ilike('title', `%${text.replace(/[%_,()]/g, ' ').trim()}%`).order('starts_at').limit(6));

// ---------- Likes, My List and "I'm going" ----------
// Counts for these events: { [eventId]: { likes, saves, going } }
export async function getReactionCounts(eventIds) {
  if (!isConfigured || !eventIds?.length) return {};
  const rows = await run(supabase.from('event_reaction_counts').select('*').in('event_id', eventIds)).catch(() => []);
  return Object.fromEntries(rows.map((r) => [r.event_id, { likes: Number(r.likes) || 0, saves: Number(r.saves) || 0, going: Number(r.going) || 0 }]));
}
// What I've tapped on these events: { [eventId]: Set('like', 'save', 'going') }
export async function getMyReactions(eventIds, userId) {
  if (!isConfigured || !userId || !eventIds?.length) return {};
  const rows = await run(supabase.from('event_reactions').select('event_id, kind').eq('user_id', userId).in('event_id', eventIds)).catch(() => []);
  const out = {};
  rows.forEach((r) => { (out[r.event_id] ||= new Set()).add(r.kind); });
  return out;
}
export async function setReaction(eventId, userId, kind, on) {
  const q = on
    ? supabase.from('event_reactions').insert({ event_id: eventId, user_id: userId, kind })
    : supabase.from('event_reactions').delete().eq('event_id', eventId).eq('user_id', userId).eq('kind', kind);
  const { error } = await q;
  if (error && !/duplicate/.test(error.message)) throw error;
}
// My List: the events I saved, newest first (past ones too, marked on the page)
export async function getMyList(userId) {
  if (!isConfigured || !userId) return [];
  const rows = await run(supabase.from('event_reactions').select(`created_at, event:events!event_reactions_event_id_fkey(${EVENT_FIELDS})`)
    .eq('user_id', userId).eq('kind', 'save').order('created_at', { ascending: false })).catch(() => []);
  return rows.map((r) => r.event).filter((e) => e && e.status !== 'rejected');
}
export async function getMyListCount(userId) {
  if (!isConfigured || !userId) return 0;
  const { count } = await supabase.from('event_reactions').select('event_id', { count: 'exact', head: true }).eq('user_id', userId).eq('kind', 'save');
  return count || 0;
}
export const getEventGoing = (eventId) => run(supabase.from('events').select('going_count, capacity').eq('id', eventId).maybeSingle());

// ---------- Host and organizer tools ----------
export const removeJoiner = (bookingId) => run(supabase.rpc('remove_joiner', { p_booking: bookingId }));
export const deleteMyEvent = (eventId) => run(supabase.rpc('delete_my_event', { p_event: eventId }));
export const deleteMyTrip = (tripId) => run(supabase.rpc('delete_my_trip', { p_trip: tripId }));

// ---------- Analytics ----------
export const getOrganizerAnalytics = (days = 30, orgId = null) => run(supabase.rpc('organizer_analytics', { p_days: days, p_org: orgId }));
export const getHostAnalytics = (days = 30, hostId = null) => run(supabase.rpc('host_analytics', { p_days: days, p_host: hostId }));
export const getAdminAnalytics = (days = 30) => run(supabase.rpc('admin_analytics', { p_days: days }));
// Events a host leads a group to (someone else's event), for their public page
export async function getHostGroupEvents(hostId) {
  if (!isConfigured) return [];
  const rows = await run(supabase.from('event_hosts').select(`${GROUP_FIELDS}, event:events!event_hosts_event_id_fkey(${EVENT_FIELDS})`)
    .eq('host_id', hostId).eq('role', 'go_together').eq('status', 'active')).catch(() => []);
  const now = Date.now();
  return rows.filter((g) => g.event && g.event.status === 'approved' && g.event.visibility === 'public' && new Date(g.event.starts_at).getTime() > now);
}
export async function getHostPastEventCount(hostId) {
  if (!isConfigured) return 0;
  const { count } = await supabase.from('events').select('id', { count: 'exact', head: true }).eq('host_id', hostId).eq('status', 'approved').lt('starts_at', new Date().toISOString());
  return count || 0;
}

// ---------- Notifications ----------
export const getNotifications = (limit = 50) =>
  run(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(limit));
export async function getUnreadCount(userId) {
  if (!isConfigured || !userId) return 0;
  const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('read_at', null);
  return count || 0;
}
export const markNotificationsRead = () => run(supabase.rpc('mark_notifications_read'));

// ---------- Followers: who follows this person (public profiles only, newest first) ----------
export async function getFollowers(userId) {
  if (!isConfigured || !userId) return { people: [], hidden: 0 };
  const rows = await run(supabase.from('follows').select('follower_id, created_at').eq('followee_id', userId).order('created_at', { ascending: false }));
  if (!rows.length) return { people: [], hidden: 0 };
  const ids = rows.map((r) => r.follower_id);
  const [members, hosts, illus] = await Promise.all([
    run(supabase.from('public_members').select('id, slug, first_name, avatar_url, home_city, country').in('id', ids)).catch(() => []),
    run(supabase.from('hosts').select('user_id, slug, name, photo_url, town').eq('status', 'approved').in('user_id', ids)).catch(() => []),
    getIllustrations(ids),
  ]);
  const illusById = Object.fromEntries((illus || []).map((x) => [x.id, x.avatar_illustration]));
  const m = Object.fromEntries(members.map((x) => [x.id, { ...x, avatar_illustration: illusById[x.id] || null }]));
  const h = Object.fromEntries(hosts.map((x) => [x.user_id, x]));
  const people = rows.map((r) => {
    const host = h[r.follower_id]; const mem = m[r.follower_id];
    if (host) return { id: r.follower_id, name: host.name, photo: host.photo_url, place: host.town, href: `/hosts/${host.slug}`, host: true };
    if (mem) return { id: r.follower_id, name: mem.first_name, photo: mem.avatar_url, illustration: mem.avatar_illustration || null, place: [mem.home_city, mem.country].filter(Boolean).join(', '), href: mem.slug ? `/travelers/${mem.slug}` : null };
    return null;
  }).filter(Boolean);
  return { people, hidden: rows.length - people.length };
}

// ---------- Following: who this person follows (public profiles only, newest first) ----------
export async function getFollowing(userId) {
  if (!isConfigured || !userId) return { people: [], hidden: 0 };
  const rows = await run(supabase.from('follows').select('followee_id, created_at').eq('follower_id', userId).order('created_at', { ascending: false }));
  if (!rows.length) return { people: [], hidden: 0 };
  const ids = rows.map((r) => r.followee_id);
  const [members, hosts, illus] = await Promise.all([
    run(supabase.from('public_members').select('id, slug, first_name, avatar_url, home_city, country').in('id', ids)).catch(() => []),
    run(supabase.from('hosts').select('user_id, slug, name, photo_url, town').eq('status', 'approved').in('user_id', ids)).catch(() => []),
    getIllustrations(ids),
  ]);
  const illusById = Object.fromEntries((illus || []).map((x) => [x.id, x.avatar_illustration]));
  const m = Object.fromEntries(members.map((x) => [x.id, { ...x, avatar_illustration: illusById[x.id] || null }]));
  const h = Object.fromEntries(hosts.map((x) => [x.user_id, x]));
  const people = rows.map((r) => {
    const host = h[r.followee_id]; const mem = m[r.followee_id];
    if (host) return { id: r.followee_id, name: host.name, photo: host.photo_url, place: host.town, href: `/hosts/${host.slug}`, host: true };
    if (mem) return { id: r.followee_id, name: mem.first_name, photo: mem.avatar_url, illustration: mem.avatar_illustration || null, place: [mem.home_city, mem.country].filter(Boolean).join(', '), href: mem.slug ? `/travelers/${mem.slug}` : null };
    return null;
  }).filter(Boolean);
  return { people, hidden: rows.length - people.length };
}

// ---------- Posts: likes, comments, reposts ----------
export async function getPostCounts(postIds) {
  if (!isConfigured || !postIds?.length) return {};
  const rows = await run(supabase.from('post_counts').select('*').in('post_id', postIds)).catch(() => []);
  return Object.fromEntries(rows.map((r) => [r.post_id, { likes: Number(r.likes) || 0, comments: Number(r.comments) || 0, reposts: Number(r.reposts) || 0 }]));
}
export async function getMyPostState(postIds, userId) {
  if (!isConfigured || !userId || !postIds?.length) return { liked: new Set(), reposted: new Set() };
  const [likes, reposts] = await Promise.all([
    run(supabase.from('post_likes').select('post_id').eq('user_id', userId).in('post_id', postIds)).catch(() => []),
    run(supabase.from('posts').select('repost_of').eq('author_id', userId).in('repost_of', postIds)).catch(() => []),
  ]);
  return { liked: new Set(likes.map((r) => r.post_id)), reposted: new Set(reposts.map((r) => r.repost_of)) };
}
export async function setPostLike(postId, userId, on) {
  const q = on ? supabase.from('post_likes').insert({ post_id: postId, user_id: userId }) : supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', userId);
  const { error } = await q;
  if (error && !/duplicate/.test(error.message)) throw error;
}
export async function setRepost(postId, userId, on) {
  const q = on ? supabase.from('posts').insert({ author_id: userId, kind: 'repost', repost_of: postId }) : supabase.from('posts').delete().eq('author_id', userId).eq('repost_of', postId);
  const { error } = await q;
  if (error && !/duplicate|posts_one_repost_each/.test(error.message)) throw error;
}
export async function getComments(postId) {
  const rows = await run(supabase.from('post_comments').select('id, post_id, author_id, body, created_at, status').eq('post_id', postId).order('created_at'));
  const ids = [...new Set(rows.map((r) => r.author_id))];
  if (!ids.length) return rows;
  const [members, hosts, illus] = await Promise.all([
    run(supabase.from('public_members').select('id, first_name, avatar_url, slug').in('id', ids)).catch(() => []),
    run(supabase.from('hosts').select('user_id, name, slug, photo_url').eq('status', 'approved').in('user_id', ids)).catch(() => []),
    getIllustrations(ids),
  ]);
  const illusById = Object.fromEntries((illus || []).map((x) => [x.id, x.avatar_illustration]));
  const m = Object.fromEntries(members.map((x) => [x.id, { ...x, avatar_illustration: illusById[x.id] || null }]));
  const h = Object.fromEntries(hosts.map((x) => [x.user_id, x]));
  return rows.map((r) => {
    const host = h[r.author_id]; const mem = m[r.author_id];
    return { ...r, name: host?.name || mem?.first_name || 'Member', photo: host?.photo_url || mem?.avatar_url, illustration: mem?.avatar_illustration || null, href: host ? `/hosts/${host.slug}` : mem?.slug ? `/travelers/${mem.slug}` : null, host: !!host };
  });
}
export async function addComment(postId, userId, body) {
  const { error } = await supabase.from('post_comments').insert({ post_id: postId, author_id: userId, body });
  if (error) throw error;
}
export async function deleteComment(id) {
  const { error } = await supabase.from('post_comments').delete().eq('id', id);
  if (error) throw error;
}
export const reportComment = (id) => run(supabase.rpc('report_comment', { p_comment: id }));
export const getMyPostStats = (days = 30) => run(supabase.rpc('my_post_stats', { p_days: days }));

// ---------- Saved signal and the "connect with others" pool ----------
export async function getPoolCounts(eventIds) {
  if (!isConfigured || !eventIds?.length) return {};
  const rows = await run(supabase.from('event_pool_counts').select('*').in('event_id', eventIds)).catch(() => []);
  return Object.fromEntries(rows.map((r) => [r.event_id, { saves: Number(r.saves) || 0, pool: Number(r.pool) || 0 }]));
}
export async function getMyPools(eventIds, userId) {
  if (!isConfigured || !userId || !eventIds?.length) return new Set();
  const rows = await run(supabase.from('event_interest').select('event_id').eq('user_id', userId).in('event_id', eventIds)).catch(() => []);
  return new Set(rows.map((r) => r.event_id));
}
export const openPool = (eventId) => run(supabase.rpc('pool_conversation', { p_event: eventId }));

// ---------- Messages ----------
export const startDirect = (otherUserId) => run(supabase.rpc('start_direct', { p_other: otherUserId }));
export const sendMessage = (convId, body) => run(supabase.rpc('send_message', { p_conv: convId, p_body: body }));
export const getConversations = () => run(supabase.rpc('my_conversations'));
export const getConversation = (convId) => run(supabase.rpc('conversation_view', { p_conv: convId }));
export async function getUnreadMessages() {
  if (!isConfigured) return 0;
  return run(supabase.rpc('unread_messages')).catch(() => 0);
}

// ---------- What's new since your last visit ----------
export const getWhatsNew = () => run(supabase.rpc('whats_new')).catch(() => null);
export const markEventsSeen = () => run(supabase.rpc('mark_events_seen')).catch(() => {});

// ---------- Profiles: albums, public My List, cover ----------
export const getAlbums = (ownerId) => run(supabase.from('albums').select('*').eq('owner_id', ownerId).order('sort_order').order('created_at'));
export async function saveAlbum(album) {
  const row = { title: album.title.trim(), photos: album.photos, sort_order: album.sort_order || 0 };
  const q = album.id ? supabase.from('albums').update(row).eq('id', album.id).select('*').single() : supabase.from('albums').insert({ ...row, owner_id: album.owner_id }).select('*').single();
  const { data, error } = await q;
  if (error) throw error;
  return data;
}
export async function deleteAlbum(id) {
  const { error } = await supabase.from('albums').delete().eq('id', id);
  if (error) throw error;
}
// Keep the older gallery and Community-card photo in step with the albums (first 6 photos, and the starred one)
export async function syncGallery(userId, hostId, photos, featured) {
  const gallery = photos.slice(0, 6);
  const values = { gallery, featured_photo: featured || gallery[0] || null };
  await supabase.from('profiles').update(values).eq('id', userId);
  if (hostId) await supabase.from('hosts').update(values).eq('id', hostId);
}
export const getPublicList = (userId) => run(supabase.rpc('public_list', { p_user: userId })).catch(() => null);
export const getSavedCount = (userId) => run(supabase.rpc('saved_count', { p_user: userId })).catch(() => null);
export const getHostActionPhoto = (hostId) => run(supabase.rpc('host_action_photo', { p_host: hostId })).catch(() => null);
export async function getLatestFollower(userId) {
  if (!isConfigured || !userId) return null;
  const rows = await run(supabase.from('notifications').select('title, created_at, link').eq('user_id', userId).eq('kind', 'follow').order('created_at', { ascending: false }).limit(1)).catch(() => []);
  return rows[0] || null;
}
