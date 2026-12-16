// Runs after `vite build`: writes dist/sitemap.xml with every live Trip, host, public event and venue.
import { writeFileSync } from 'node:fs';

const site = (process.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
const url = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const key = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
const paths = ['/', '/trips', '/hosts', '/people', '/communities', '/feed', '/about', '/blog', '/help', '/contact', '/terms', '/privacy', '/safety'];
// One page per community — groups are the static list in src/lib/categories.js
['hikes', 'food', 'culture', 'posh', 'coffee', 'creators', 'nightlife'].forEach((g) => paths.push(`/communities/${g}`));

async function rows(query) {
  if (!url || !key) return [];
  try {
    const res = await fetch(`${url}/rest/v1/${query}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    return res.ok ? await res.json() : [];
  } catch { return []; }
}

(await rows('trips?select=slug&status=in.(approved,completed)')).forEach((r) => paths.push(`/trips/${r.slug}`));
(await rows('hosts?select=id,slug&status=eq.approved')).forEach((r) => paths.push(`/hosts/${r.slug || r.id}`));
(await rows(`events?select=slug&status=eq.approved&visibility=eq.public&starts_at=gte.${new Date().toISOString()}`)).forEach((r) => paths.push(`/events/${r.slug}`));
(await rows('organizers?select=slug&status=eq.approved')).forEach((r) => r.slug && paths.push(`/venues/${r.slug}`));
(await rows('blog_posts?select=slug&status=eq.published')).forEach((r) => paths.push(`/blog/${r.slug}`));
(await rows('public_members?select=slug')).forEach((r) => r.slug && paths.push(`/travelers/${r.slug}`));

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${site}${p}</loc></url>`).join('\n')}
</urlset>
`;
writeFileSync('dist/sitemap.xml', xml);
console.log(`sitemap.xml written with ${paths.length} URLs`);
