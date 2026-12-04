// Link previews for WhatsApp, Instagram, Facebook, LinkedIn and X.
// Those apps don't run the website's JavaScript, so without this every shared link shows the
// main ZaNiheza picture. This swaps in the host's featured photo (or the event, Trip or venue's
// own photo, name and description) before the page leaves Netlify.
// Uses the public Supabase address and public key (the same VITE_ ones the site uses; not secret).

const SITE = 'https://zaniheza.com';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const abs = (u) => (u && !/^https?:\/\//.test(u) ? `${SITE}${u.startsWith('/') ? '' : '/'}${u}` : u);
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

const LOOKUPS = {
  hosts: {
    query: (slug) => `hosts?slug=eq.${slug}&status=eq.approved&select=name,bio,featured_photo,photo_url,town,district&limit=1`,
    card: (r) => ({
      title: `${r.name}, host in ${r.town || r.district || 'Rwanda'} | ZaNiheza`,
      description: r.bio || `${r.name} hosts youth-led ZaNiheza Trips and events in ${r.town || 'Rwanda'}.`,
      image: r.featured_photo || r.photo_url,
      type: 'profile',
    }),
  },
  events: {
    // Public, approved events only: link-only events never show their details to a preview bot
    query: (slug) => `events?slug=eq.${slug}&status=eq.approved&visibility=eq.public&select=title,description,cover_image,town,starts_at&limit=1`,
    card: (r) => ({
      title: `${r.title} | ZaNiheza`,
      description: r.description || `${r.title}${r.town ? ` in ${r.town}` : ''}.`,
      image: r.cover_image,
      type: 'article',
    }),
  },
  trips: {
    query: (slug) => `trips?slug=eq.${slug}&status=in.(approved,completed)&select=title,seo_title,summary,seo_description,cover_image,town&limit=1`,
    card: (r) => ({
      title: `${r.seo_title || `${r.title}, ${r.town}`} | ZaNiheza`,
      description: r.seo_description || r.summary,
      image: r.cover_image,
      type: 'article',
    }),
  },
  venues: {
    query: (slug) => `organizers?slug=eq.${slug}&status=eq.approved&select=name,about,cover_url,logo_url,town&limit=1`,
    card: (r) => ({
      title: `${r.name} | ZaNiheza`,
      description: r.about || `${r.name}: events in ${r.town || 'Rwanda'}.`,
      image: r.cover_url || r.logo_url,
      type: 'website',
    }),
  },
};

function setMeta(html, attr, key, value) {
  const re = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/?>`, 'i');
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

// Main pages get their own title and address too (search engines and link previews read the raw page)
const PAGES = {
  '/': ['ZaNiheza | Africa’s Friendliest Travel Community', null],
  '/trips': ['Trips | ZaNiheza', 'Small-group Trips hosted by young locals in Rwanda: Kigali, Nyanza, Musanze and more.'],
  '/hosts': ['Become a host | ZaNiheza', 'Show travelers the town you love. Earn on paid Trips, with your own page and reviews.'],
  '/community': ['Community | ZaNiheza', 'Meet the travelers and young local hosts of ZaNiheza.'],
  '/feed': ['Feed | ZaNiheza', 'What’s on: events, hikes, food and plans from hosts and travelers in Rwanda.'],
  '/about': ['About us | ZaNiheza', 'An in-person social travel app where AI matches travelers with young local hosts and each other across Africa.'],
  '/help': ['Help Center | ZaNiheza', 'Answers about joining, Trips, events, hosting, verification and payments.'],
  '/contact': ['Contact us | ZaNiheza', 'Get in touch with the ZaNiheza team.'],
};

function setCanonical(html, href) {
  const tag = `<link rel="canonical" href="${esc(href)}" />`;
  return /<link\s+rel="canonical"[^>]*>/i.test(html) ? html.replace(/<link\s+rel="canonical"[^>]*>/i, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

async function staticPage(response, path) {
  const [title, description] = PAGES[path];
  let html = await response.text();
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(title)}</title>`);
  html = setCanonical(html, `${SITE}${path === '/' ? '/' : path}`);
  html = setMeta(html, 'property', 'og:url', `${SITE}${path}`);
  html = setMeta(html, 'property', 'og:title', title);
  if (description) { html = setMeta(html, 'name', 'description', description); html = setMeta(html, 'property', 'og:description', description); }
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(html, { status: response.status, headers });
}

export default async (request, context) => {
  const response = await context.next();
  try {
    const url = new URL(request.url);
    if (!(response.headers.get('content-type') || '').includes('text/html')) return response;
    // Only zaniheza.com pages (organizer.zaniheza.com has its own)
    if (url.hostname.startsWith('organizer.')) return response;
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (PAGES[path]) return await staticPage(response, path);
    const [, section, rawSlug] = url.pathname.match(/^\/(hosts|events|trips|venues)\/([^/]+)\/?$/) || [];
    const lookup = LOOKUPS[section];
    if (!lookup) return response;
    const slug = encodeURIComponent(decodeURIComponent(rawSlug));
    const base = (Netlify.env.get('VITE_SUPABASE_URL') || '').trim().replace(/\/$/, '').replace(/\/rest\/v1$/, '');
    const key = (Netlify.env.get('VITE_SUPABASE_ANON_KEY') || '').trim();
    if (!base || !key) return response;

    const res = await fetch(`${base}/rest/v1/${lookup.query(slug)}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) return response;
    const [row] = await res.json();
    if (!row) return response;

    const card = lookup.card(row);
    card.image = abs(card.image);
    const pageUrl = `${SITE}${url.pathname}`;
    const desc = cut(card.description, 200);
    let html = await response.text();
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(card.title)}</title>`);
    html = setCanonical(html, pageUrl);
    html = setMeta(html, 'name', 'description', desc);
    html = setMeta(html, 'property', 'og:type', card.type);
    html = setMeta(html, 'property', 'og:url', pageUrl);
    html = setMeta(html, 'property', 'og:title', card.title);
    html = setMeta(html, 'property', 'og:description', desc);
    if (card.image) {
      html = setMeta(html, 'property', 'og:image', card.image);
      html = setMeta(html, 'name', 'twitter:image', card.image);
      html = setMeta(html, 'property', 'og:image:alt', card.title.replace(/ \| ZaNiheza$/, ''));
      // The photo's real size isn't known here; leaving the main picture's 1200x630 would mislead apps
      html = html.replace(/\s*<meta\s+property="og:image:(width|height)"\s+content="[^"]*"\s*\/?>/gi, '');
    }
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(html, { status: response.status, headers });
  } catch {
    return response;
  }
};

export const config = { path: ['/', '/trips', '/hosts', '/community', '/feed', '/about', '/help', '/contact', '/hosts/*', '/events/*', '/trips/*', '/venues/*'] };
