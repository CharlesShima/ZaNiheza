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

export const getStories = () => run(supabase.from('stories').select('*').in('status', ['coming_soon', 'published']).order('sort_order'));
export const getStory = (slug) => run(supabase.from('stories').select('*, trip:trips(slug, title, theme)').eq('slug', slug).maybeSingle());

export const getFaqs = () => run(supabase.from('faqs').select('*').eq('is_published', true).order('sort_order'));
export const getMembers = (limit) => {
  let q = supabase.from('public_members').select('*').order('created_at', { ascending: false });
  if (limit) q = q.limit(limit);
  return run(q);
};

export const getMyBookings = (userId) =>
  run(supabase.from('bookings').select('*, trip:trips(id, slug, title, town, starts_at, ends_at)').eq('user_id', userId).order('created_at', { ascending: false }));
export const getMyReviews = (userId) => run(supabase.from('reviews').select('trip_id').eq('user_id', userId));
export const getHostBookings = () =>
  run(supabase.from('host_trip_bookings').select('*').order('starts_at', { ascending: true }));
export const getChatLink = (tripId) => run(supabase.from('trip_private').select('chat_link').eq('trip_id', tripId).maybeSingle());

export async function startCheckout(tripId, seats) {
  if (demoCheckout) return demoCheckout(tripId, seats);
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please join or sign in to book.');
  const res = await fetch('/.netlify/functions/create-checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ tripId, seats }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.url) throw new Error(body.error || 'Checkout could not start. Please try again.');
  window.location.href = body.url;
}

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

export const STRIPE_ON = import.meta.env.VITE_STRIPE_ENABLED === 'true' || Boolean(demoCheckout);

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
