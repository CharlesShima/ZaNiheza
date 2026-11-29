// POST /.netlify/functions/ai-match  (with the member's Supabase token)
// Asks Claude to match one traveller with upcoming Trips and approved hosts, then saves the results.
// Sends first names, towns, languages, interests and dates only. Never emails, phones or payments.
import { json, env, admin } from '../lib/shared.mjs';

const MODEL = (process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5').trim();
const clean = (v, n = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

const SYSTEM = `You match travellers with youth-hosted Trips and local hosts for ZaNiheza, Africa's Friendliest Travel Community, launching first in Rwanda.
Use ONLY the data given. Never invent facts about a Trip, host or traveller.
Return JSON only, no other text, in exactly this shape:
{"trips":[{"id":"<trip id>","score":0-100,"reasons":["...","..."]}],"hosts":[{"id":"<host id>","score":0-100,"reasons":["...","..."]}]}
Rules:
- Include at most 6 trips and 6 hosts, only those scoring 40 or more, best first.
- 2 or 3 reasons each, written to the traveller ("You..."), max 15 words, plain and specific, grounded in shared towns, dates, interests, languages, formats, places or content goals.
- Dates matter: a Trip outside the traveller's dates in Rwanda should score low unless they gave no dates.
- Warm, friendly tone. No emojis. No marketing exaggeration.`;

function extractJson(text) {
  const t = String(text || '').replace(/```json|```/g, '').trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('No JSON in AI reply');
  return JSON.parse(t.slice(start, end + 1));
}

function tidy(list, validIds) {
  return (Array.isArray(list) ? list : [])
    .filter((m) => m && validIds.has(m.id))
    .map((m) => ({
      id: m.id,
      score: Math.max(0, Math.min(100, Math.round(Number(m.score) || 0))),
      reasons: (Array.isArray(m.reasons) ? m.reasons : []).map((r) => clean(r, 140)).filter(Boolean).slice(0, 3),
    }))
    .filter((m) => m.score >= 40 && m.reasons.length)
    .slice(0, 6);
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
  const e = env();
  const apiKey = (process.env.ANTHROPIC_API_KEY || '').trim();
  if (!apiKey || !e.serviceKey || !e.supabaseUrl) return json(503, { error: 'AI matching is not switched on yet.' });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Please sign in.' });
  const db = admin(e);
  const { data: auth } = await db.auth.getUser(token);
  const user = auth?.user;
  if (!user) return json(401, { error: 'Please sign in again.' });

  const { data: p } = await db.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!p?.profile_done) return json(409, { error: 'Finish your profile first.' });
  if (p.ai_matched_at && Date.now() - new Date(p.ai_matched_at).getTime() < 60 * 1000) {
    return json(429, { error: 'Your matches were just updated. Try again in a minute.' });
  }

  const nowIso = new Date().toISOString();
  const [{ data: trips }, { data: hosts }] = await Promise.all([
    db.from('trips').select('id, title, town, theme, format, summary, starts_at, ends_at, duration_text, includes, interests, languages, capacity, seats_booked, host_id')
      .eq('status', 'approved').gte('starts_at', nowIso).order('starts_at').limit(40),
    db.from('hosts').select('id, name, town, languages, formats, three_places, availability, bio').eq('status', 'approved').limit(60),
  ]);
  const tripList = (trips || []).filter((t) => t.capacity > t.seats_booked);
  const hostList = hosts || [];
  if (!tripList.length && !hostList.length) return json(200, { trips: [], hosts: [], note: 'Nothing to match yet.' });

  const traveller = {
    first_name: clean(p.full_name, 60).split(' ')[0], home: [p.home_city, p.country].filter(Boolean).join(', '),
    languages: p.languages, interests: p.interests, towns_to_see: p.towns, travel_style: p.travel_style,
    dates_in_rwanda: p.rwanda_from ? { from: p.rwanda_from, to: p.rwanda_to || p.rwanda_from } : 'not given',
    wants_travel_buddy: p.buddy_matching, about: clean(p.bio, 300),
  };
  const payload = {
    traveller,
    trips: tripList.map((t) => ({
      id: t.id, title: t.title, town: t.town, theme: t.theme, format: t.format, summary: clean(t.summary),
      starts: t.starts_at, ends: t.ends_at, length: t.duration_text, includes: t.includes, good_for: t.interests,
      languages: t.languages, seats_left: t.capacity - t.seats_booked,
    })),
    hosts: hostList.map((h) => ({
      id: h.id, first_name: clean(h.name, 60).split(' ')[0], town: h.town, languages: h.languages, formats: h.formats,
      my_town_in_3_places: h.three_places, availability: clean(h.availability, 120), about: clean(h.bio, 300),
    })),
  };

  let parsed;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2000,
        system: SYSTEM,
        messages: [{ role: 'user', content: `Match this traveller.\n\n${JSON.stringify(payload)}` }],
      }),
    });
    const body = await res.json();
    if (!res.ok) return json(502, { error: `AI service error: ${body?.error?.message || res.status}` });
    const text = (body.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
    parsed = extractJson(text);
  } catch (err) {
    return json(502, { error: `AI matching failed: ${err.message}` });
  }

  const tripMatches = tidy(parsed.trips, new Set(tripList.map((t) => t.id)));
  const hostMatches = tidy(parsed.hosts, new Set(hostList.map((h) => h.id)));

  await db.from('ai_matches').delete().eq('user_id', user.id);
  const rows = [
    ...tripMatches.map((m) => ({ user_id: user.id, kind: 'trip', target_id: m.id, score: m.score, reasons: m.reasons, model: MODEL })),
    ...hostMatches.map((m) => ({ user_id: user.id, kind: 'host', target_id: m.id, score: m.score, reasons: m.reasons, model: MODEL })),
  ];
  if (rows.length) {
    const { error } = await db.from('ai_matches').insert(rows);
    if (error) return json(500, { error: `Could not save matches: ${error.message}` });
  }
  await db.from('profiles').update({ ai_matched_at: new Date().toISOString() }).eq('id', user.id);
  return json(200, { trips: tripMatches, hosts: hostMatches });
};
