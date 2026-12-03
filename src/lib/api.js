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
const EVENT_FIELDS = '*, host:hosts!events_host_id_fkey(id, slug, name, photo_url, town, user_id), organizer:organizers!events_organizer_id_fkey(id, slug, name, logo_url, town)';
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
  return e;
}
export const getMyEventBooking = (eventId, userId) =>
  run(supabase.from('bookings').select('id, status, seats').eq('event_id', eventId).eq('user_id', userId)
    .in('status', ['going', 'requested', 'confirmed', 'paid']).maybeSingle());
export const joinEvent = (eventId, people = 1, token = null) =>
  run(supabase.rpc('join_event', { p_event: eventId, p_people: people, p_token: token }));
export const requestTrip = (tripId, seats, note = null) =>
  run(supabase.rpc('request_trip', { p_trip: tripId, p_seats: seats, p_note: note }));
export const cancelMyBooking = (bookingId) => run(supabase.rpc('cancel_my_booking', { p_booking: bookingId }));

// Feed posts, with each author's public card (first name, photo) and whether they host
// `tags`: only posts in these groups. `kind`: only events or plans.
export async function getPosts(limit = 40, { tags, kind } = {}) {
  if (!isConfigured) return [];
  let q = supabase.from('posts')
    .select(`*, event:events!posts_event_id_fkey(${EVENT_FIELDS}), trip:trips!posts_trip_id_fkey(slug, title, town, starts_at)`)
    .eq('status', 'published').order('created_at', { ascending: false }).limit(limit);
  if (tags?.length) q = q.overlaps('tags', tags);
  if (kind) q = q.eq('kind', kind);
  const posts = await run(q);
  const ids = [...new Set(posts.map((p) => p.author_id))];
  if (!ids.length) return posts;
  const [members, hosts] = await Promise.all([
    run(supabase.from('public_members').select('id, first_name, avatar_url, slug, home_city, country').in('id', ids)).catch(() => []),
    run(supabase.from('hosts').select('user_id, name, slug, photo_url, town').eq('status', 'approved').in('user_id', ids)).catch(() => []),
  ]);
  const m = Object.fromEntries(members.map((x) => [x.id, x]));
  const h = Object.fromEntries(hosts.map((x) => [x.user_id, x]));
  return posts.filter((p) => p.kind !== 'event_share' || p.event).map((p) => ({ ...p, member: m[p.author_id] || null, hostOf: h[p.author_id] || null }));
}
export async function createPost(userId, values) {
  const { error } = await supabase.from('posts').insert({ author_id: userId, ...values });
  if (error) throw error;
}
export async function deletePost(id) {
  const { error } = await supabase.from('posts').delete().eq('id', id);
  if (error) throw error;
}

// Groups (Hikes, Posh, Food...): anyone can join; hosts and staff tag posts with them
export async function getGroups() {
  if (!isConfigured) return [];
  const [groups, counts] = await Promise.all([
    run(supabase.from('groups').select('slug, name, description, sort_order').eq('is_active', true).order('sort_order')),
    run(supabase.from('group_counts').select('slug, members')).catch(() => []),
  ]);
  const n = Object.fromEntries(counts.map((c) => [c.slug, c.members]));
  return groups.map((g) => ({ ...g, members: n[g.slug] || 0 }));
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
export const getMembers = (limit) => {
  let q = supabase.from('public_members').select('*').order('created_at', { ascending: false });
  if (limit) q = q.limit(limit);
  return run(q);
};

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
  const { error } = await supabase.from('events').update({ status: 'cancelled' }).eq('id', id);
  if (error) throw error;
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
