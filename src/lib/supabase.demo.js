// PREVIEW ONLY (npm run build:demo): an in-browser stand-in for Supabase with the real starting content.
// No fake hosts, prices, reviews or members. Edits stay in this browser.
import { FAQ_DEFAULTS } from './content';

const KEY = 'zaniheza-demo-v2';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const now = () => new Date().toISOString();

function seed() {
  const pilot = (o) => ({
    id: uid(), status: 'approved', is_pilot: true, capacity: 15, seats_booked: 0, price: null, currency: 'USD', price_suggestion: null,
    cover_image: null, gallery: [], host_id: null, host_label: 'Host to be confirmed', difficulty: 'Easy', meeting_point: 'Confirmed in the community',
    description: '', host_payout: 'not_due', submitted_by: null, seo_title: '', seo_description: '', created_at: now(), updated_at: now(), ...o,
  });
  const trips = [
    pilot({ slug: 'kigali-yacu-night', title: 'Kigali Yacu Night', theme: 'kigali-yacu', town: 'Kigali', format: 'Walking tour',
      summary: 'An evening walk and a youth-hosted dinner: the Kigali locals actually live.', starts_at: '2026-12-05T15:00:00Z', ends_at: '2026-12-05T19:30:00Z',
      duration_text: 'Saturday evening', includes: ['Evening walk with a Kigali host', 'Dinner hosted by a local youth host', 'Content buddy for photos & Stories', 'Trip chat link after booking'],
      interests: ['Food', 'Walking', 'Photography & content', 'Music'], languages: ['English', 'Kinyarwanda'] }),
    pilot({ slug: 'nyanza-small-town-saturday', title: 'Nyanza Small-Town Saturday', theme: 'umwami', town: 'Nyanza', format: 'Walking tour',
      summary: 'King’s Palace Museum, the Inyambo cows and a heritage lunch with a local host.', starts_at: '2026-12-12T05:00:00Z', ends_at: '2026-12-12T17:00:00Z',
      duration_text: 'Saturday day trip from Kigali', includes: ['Return transport from Kigali', 'King’s Palace entry and Nyanza host', 'Heritage lunch host', 'Translator / culture buddy'],
      interests: ['History', 'Food', 'Photography & content'], languages: ['English', 'Kinyarwanda', 'French'] }),
    pilot({ slug: 'musanze-thousand-hills-weekend', title: 'Musanze Thousand Hills Weekend', theme: 'sura-ahandi', town: 'Musanze', format: 'Walking tour',
      summary: 'Volcano views, the market, coffee, a youth dinner and a morning walk under the hills.', starts_at: '2027-01-09T05:00:00Z', ends_at: '2027-01-10T16:00:00Z',
      duration_text: 'Saturday–Sunday overnight', includes: ['Transport and 1 night stay', 'Meals and Musanze host', 'Youth dinner and content buddy', 'Morning walk before heading back'],
      interests: ['Nature', 'Coffee', 'Walking', 'Food', 'Photography & content'], languages: ['English', 'Kinyarwanda'] }),
  ];
  const stories = trips.map((t, i) => ({
    id: uid(), slug: t.slug, title: t.title, trip_id: t.id, town: t.town, story_date: t.starts_at.slice(0, 10), host_label: 'Host to be confirmed',
    summary: 'Coming soon — first Stories from our pilots.', cover_image: null, photos: [], video_url: '', body: '', included: [], quote: '', quote_by: '',
    status: 'coming_soon', sort_order: i + 1, created_at: now(),
  }));
  const admin = { id: uid(), email: 'muraho@zaniheza.com', full_name: 'ZaNiheza Admin', role: 'admin', profile_done: false, is_public: false, languages: [], interests: [], towns: [], created_at: now() };
  const traveller = { id: uid(), email: 'you@example.com', full_name: 'You (preview)', role: 'traveler', avatar_url: null, profile_done: false, is_public: true,
    languages: [], interests: [], towns: [], created_at: now() };
  return {
    site_settings: [{ id: 1, content: {}, whatsapp_community_url: null, instagram_url: 'https://www.instagram.com/zaniheza_travel', instagram_handle: '@zaniheza_travel', email: 'muraho@zaniheza.com' }],
    trips, stories, trip_private: [], hosts: [], bookings: [], reviews: [], inquiries: [], ai_matches: [],
    faqs: FAQ_DEFAULTS.map((f, i) => ({ id: uid(), question: f.question, answer: f.answer, sort_order: i + 1, is_published: true, created_at: now() })),
    profiles: [admin, traveller],
    packages: [], departures: [], experiences: [], hotels: [], cars: [], attractions: [],
    _who: { admin: admin.id, traveller: traveller.id },
  };
}

let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* full */ } };
export function resetDemo() { db = seed(); session = null; persist(); location.reload(); }

const rowsOf = (table) => {
  if (table === 'public_members') {
    return db.profiles.filter((p) => p.is_public && p.profile_done).map((p) => ({
      id: p.id, first_name: (p.full_name || '').split(' ')[0], avatar_url: p.avatar_url, home_city: p.home_city, country: p.country,
      languages: p.languages, interests: p.interests, towns: p.towns, travel_style: p.travel_style, created_at: p.created_at,
    }));
  }
  if (table === 'host_trip_bookings') {
    const me = db.hosts.find((h) => h.user_id === session?.user?.id);
    if (!me) return [];
    return db.bookings.filter((b) => ['paid', 'refunded'].includes(b.status)).map((b) => {
      const t = db.trips.find((x) => x.id === b.trip_id);
      if (!t || t.host_id !== me.id) return null;
      return { id: b.id, trip_id: t.id, trip_title: t.title, starts_at: t.starts_at, first_name: (b.name || '').split(' ')[0], seats: b.seats, status: b.status, created_at: b.created_at };
    }).filter(Boolean);
  }
  return (db[table] ||= []);
};

class Query {
  constructor(table) { Object.assign(this, { table, op: 'select', filters: [], cols: '*', opts: {} }); }
  select(cols = '*', opts = {}) { if (this.op === 'select') { this.cols = cols; this.opts = opts; } else this.returning = true; return this; }
  insert(v) { this.op = 'insert'; this.payload = v; return this; }
  update(v) { this.op = 'update'; this.payload = v; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(k, v) { this.filters.push((r) => r[k] === v); return this; }
  neq(k, v) { this.filters.push((r) => r[k] !== v); return this; }
  in(k, a) { this.filters.push((r) => a.includes(r[k])); return this; }
  gte(k, v) { this.filters.push((r) => r[k] >= v); return this; }
  lte(k, v) { this.filters.push((r) => r[k] <= v); return this; }
  order(k, { ascending = true } = {}) { this.ord = [k, ascending]; return this; }
  limit(n) { this.lim = n; return this; }
  maybeSingle() { this.one = true; return this; }
  single() { this.one = true; return this; }
  then(res, rej) { return Promise.resolve().then(() => this.exec()).then(res, rej); }
  matched() { return rowsOf(this.table).filter((r) => this.filters.every((f) => f(r))); }
  join(rows) {
    const joins = [...this.cols.matchAll(/(\w+):(\w+)\(/g)].map((m) => [m[1], m[2]]);
    return rows.map((r) => {
      const out = { ...r };
      for (const [alias, table] of joins) out[alias] = rowsOf(table).find((x) => x.id === r[`${alias}_id`]) || null;
      return JSON.parse(JSON.stringify(out));
    });
  }
  exec() {
    const t = rowsOf(this.table);
    if (this.op === 'insert') {
      const list = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((p) => {
        const row = { id: uid(), created_at: now(), ...p };
        if (this.table === 'hosts') {
          Object.assign(row, { vet_application: true, vet_call: false, vet_id: false, vet_safety: false, vet_cohost: false, ...p });
          if (!row.slug) {
            const base = String(row.name || 'host').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'host';
            let slug = base; let i = 1;
            while (t.some((h) => h.slug === slug)) { i += 1; slug = `${base}-${i}`; }
            row.slug = slug;
          }
        }
        return row;
      });
      t.push(...list); persist();
      const data = this.returning ? (this.one ? list[0] : list) : null;
      return { data, error: null };
    }
    if (this.op === 'update') { this.matched().forEach((r) => Object.assign(r, this.payload)); persist(); return { data: null, error: null }; }
    if (this.op === 'delete') { const kill = new Set(this.matched()); db[this.table] = t.filter((r) => !kill.has(r)); persist(); return { data: null, error: null }; }
    let rows = this.matched();
    if (this.opts.head) return { data: null, count: rows.length, error: null };
    if (this.ord) {
      const [k, asc] = this.ord;
      rows = [...rows].sort((a, b) => {
        const x = a[k], y = b[k];
        if (x == null) return 1; if (y == null) return -1;
        const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
        return asc ? c : -c;
      });
    }
    if (this.lim) rows = rows.slice(0, this.lim);
    rows = this.join(rows);
    return { data: this.one ? rows[0] || null : rows, error: null };
  }
}

const listeners = new Set();
let session = null;
const emit = () => listeners.forEach((fn) => fn(session ? 'SIGNED_IN' : 'SIGNED_OUT', session));
export async function demoSignIn(who) {
  const id = who ? db._who[who] : null;
  const p = db.profiles.find((x) => x.id === id);
  session = p ? { user: { id: p.id, email: p.email }, access_token: 'demo' } : null;
  emit();
}

export const isConfigured = true;
export const supabase = {
  from: (table) => new Query(table),
  auth: {
    getSession: async () => ({ data: { session } }),
    onAuthStateChange: (fn) => { listeners.add(fn); return { data: { subscription: { unsubscribe: () => listeners.delete(fn) } } }; },
    signInWithOAuth: async () => { await demoSignIn('traveller'); return { error: null }; },
    signInWithOtp: async () => { await demoSignIn('traveller'); return { error: null }; },
    signInWithPassword: async () => { await demoSignIn('admin'); return { error: null }; },
    signOut: async () => { session = null; emit(); return { error: null }; },
    updateUser: async () => ({ error: null }),
    resetPasswordForEmail: async () => ({ error: null }),
  },
};

export async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// Pretend Stripe: marks the booking paid straight away, then opens the confirmation page
export async function demoCheckout(tripId, seats) {
  if (!session) throw new Error('Please join or sign in to book.');
  const trip = db.trips.find((t) => t.id === tripId);
  if (!trip?.price) throw new Error('The price for this Trip is not confirmed yet.');
  const sid = `demo_${uid()}`;
  db.bookings.push({ id: uid(), created_at: now(), trip_id: trip.id, user_id: session.user.id, name: db.profiles.find((p) => p.id === session.user.id)?.full_name,
    email: session.user.email, seats, unit_amount: trip.price, amount_total: trip.price * seats, currency: trip.currency, status: 'paid', stripe_session_id: sid, paid_at: now() });
  trip.seats_booked += seats;
  persist();
  window.dispatchEvent(new CustomEvent('demo-nav', { detail: `/booking/success?session_id=${sid}` }));
}

// Preview only: imitates the AI using the simple rules, so you can see where AI matches appear
export async function demoAiMatch() {
  if (!session) throw new Error('Please sign in.');
  const p = db.profiles.find((x) => x.id === session.user.id);
  const { matchTrip } = await import('./match');
  db.ai_matches = (db.ai_matches || []).filter((r) => r.user_id !== p.id);
  db.trips.filter((t) => t.status === 'approved').forEach((t) => {
    const m = matchTrip(p, t);
    if (m && m.score >= 40) db.ai_matches.push({ user_id: p.id, kind: 'trip', target_id: t.id, score: Math.min(99, m.score + 5), reasons: m.reasons, model: 'preview-simulation', created_at: now() });
  });
  db.hosts.filter((h) => h.status === 'approved').forEach((h) => {
    const shared = (h.languages || []).filter((l) => (p.languages || []).includes(l));
    if ((p.towns || []).includes(h.town) || shared.length) {
      db.ai_matches.push({ user_id: p.id, kind: 'host', target_id: h.id, score: 70 + shared.length * 5, reasons: [`You want to see ${h.town}, where ${h.name.split(' ')[0]} hosts`, shared.length ? `You both speak ${shared[0]}` : 'Hosts the kind of Trips you like'].slice(0, 2), model: 'preview-simulation', created_at: now() });
    }
  });
  persist();
  return { ok: true };
}

export function uploadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1200 / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => reject(new Error('That file is not an image this browser can read.'));
    img.src = url;
  });
}
