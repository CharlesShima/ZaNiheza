// POST /.netlify/functions/submit-inquiry
// The only way inquiries reach the database: checks the captcha, a hidden bot trap,
// sensible values and a per-email limit, then saves with the server key.
import { json, env, admin } from '../lib/shared.mjs';

const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

async function turnstileOk(secret, token, ip) {
  const body = new URLSearchParams({ secret, response: token || '' });
  if (ip) body.set('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  return data.success === true;
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
  const e = env();
  if (!e.serviceKey || !e.supabaseUrl) return json(503, { error: 'The form is not set up yet. Please email muraho@zaniheza.com.' });

  let b;
  try { b = await req.json(); } catch { return json(400, { error: 'Invalid request.' }); }

  // Bot trap: humans never see or fill the "website" field. Pretend success so bots don't adapt.
  if (b.website) return json(200, { ok: true });
  // Bots submit instantly; people take a few seconds
  if (Number(b.elapsed_ms) > 0 && Number(b.elapsed_ms) < 2500) return json(200, { ok: true });

  const secret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (secret) {
    const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for')?.split(',')[0];
    if (!(await turnstileOk(secret, b.token, ip))) return json(400, { error: 'Please complete the “I’m human” check and try again.' });
  }

  const v = b.values || {};
  const full_name = str(v.full_name, 80);
  const email = str(v.email, 160).toLowerCase();
  const travelers = Math.floor(Number(v.travelers));
  const today = new Date().toISOString().slice(0, 10);
  const travel_date = /^\d{4}-\d{2}-\d{2}$/.test(String(v.travel_date || '')) ? v.travel_date : null;

  if (full_name.length < 2) return json(400, { error: 'Please add your name.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(400, { error: 'Please add a valid email address.' });
  if (!(travelers >= 1 && travelers <= 60)) return json(400, { error: 'Please enter between 1 and 60 travellers.' });
  if (travel_date && (travel_date < today || travel_date > `${Number(today.slice(0, 4)) + 3}${today.slice(4)}`)) {
    return json(400, { error: 'Please choose a start date in the next three years.' });
  }

  const db = admin(e);
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db.from('inquiries').select('id', { count: 'exact', head: true }).eq('email', email).gte('created_at', hourAgo);
  if ((count || 0) >= 3) return json(429, { error: 'We already have your request. We’ll reply by email soon.' });

  const row = {
    kind: 'inquiry', status: 'new', full_name, email, travelers, travel_date,
    phone: str(v.phone, 40) || null, country: str(v.country, 80) || null,
    budget: str(v.budget, 60) || null, message: str(v.message, 3000) || null,
  };
  const { error } = await db.from('inquiries').insert(row);
  if (error) return json(500, { error: 'We couldn’t save your request. Please email muraho@zaniheza.com.' });
  return json(200, { ok: true });
};
