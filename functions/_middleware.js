// Link previews for WhatsApp, Instagram, Facebook, LinkedIn and X.
// Those apps don't run the website's JavaScript, so without this every shared link shows the
// main ZaNiheza picture. This swaps in the item's own photo, name and description before the
// page leaves Netlify: the host's featured photo, the event, Trip or venue's own photo, a blog
// article's cover image, or a member's own photo for traveler profiles. Post previews use the
// post's community cover, never an avatar, in-post photo or screenshot.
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
      image: r.photo_url || r.featured_photo,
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
  blog: {
    // Editorial blog articles, published only. The cover image is the article's own cover.
    query: (slug) => `blog_posts?slug=eq.${slug}&status=eq.published&select=title,summary,cover_image,topic&limit=1`,
    card: (r) => ({
      title: `${r.title} | ZaNiheza Blog`,
      description: r.summary || `${r.title}, ${r.topic} on the ZaNiheza blog.`,
      image: r.cover_image,
      type: 'article',
    }),
  },
  travelers: {
    // Public member profiles only (public_members is public and finished profiles).
    // Account type is Member, never traveler (legacy /travelers/ route only).
    // The image is the member's own photo (avatar_url); logo fallback only if empty.
    query: (slug) => `public_members?slug=eq.${slug}&select=slug,first_name,avatar_url,home_city,country&limit=1`,
    card: (r) => {
      const name = String(r.first_name || 'Member').trim();
      const city = String(r.home_city || '').trim();
      return {
        title: `${name}${city ? `, member in ${city}` : ''} | ZaNiheza`,
        description: `${name} is a ZaNiheza member${city ? ` in ${city}` : ''}. Join the plan and link up in person on ZaNiheza.`,
        image: String(r.avatar_url || '').trim() || null,
        type: 'profile',
      };
    },
  },
};

// Communities are static — no Supabase lookup needed. Keep in sync with
// src/lib/categories.js (same label, about line and MAIN cover image: the share
// rule is every preview uses the community's main cover image).
const COMMUNITIES = {
  hikes: { label: 'Hikers', about: 'Hiking, nature and walking — trails, viewpoints and fresh air with people who love being outside.', cover: '/media/community-hikers.jpg' },
  food: { label: 'Foodies', about: 'Food — cooking, markets, street food and shared meals.', cover: '/media/community-foodies.jpg' },
  culture: { label: 'Cultural enthusiasts', about: 'Culture — history, music, language exchange and art.', cover: '/media/hosts-art.webp' },
  posh: { label: 'Posh', about: 'Posh — rooftops, design hotels and slow evenings, done well.', cover: '/media/community-posh.jpg' },
  coffee: { label: 'Coffee mates', about: 'Coffee — farm to cup, slow mornings and good conversation.', cover: '/media/community-coffee.jpg' },
  creators: { label: 'Creators', about: 'Photography, video & reels to iconic spots', cover: '/media/community-creators.jpg' },
  nightlife: { label: 'Nightlife', about: 'Nightlife — clubs, live music and late nights out with people who love the night.', cover: '/media/community-nightlife.jpg' },
};

function setMeta(html, attr, key, value) {
  const re = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/?>`, 'i');
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

// Main pages get their own title and address too (search engines and link previews read the raw page)
const PAGES = {
  '/': ['ZaNiheza | Life happens together.', null],
  '/trips': ['Trips | ZaNiheza', 'Small-group Trips hosted by young locals in Rwanda: Kigali, Nyanza, Musanze and more.'],
  '/hosts': ['Become a host | ZaNiheza', 'Host real-life plans for locals, diaspora home, expats and travelers. Earn on paid Gigs, with your own page and reviews.'],
  '/community': ['Community | ZaNiheza', 'Meet ZaNiheza members and youth local hosts who share your vibe.'],
  '/people': ['People | ZaNiheza', 'Meet ZaNiheza members and youth local hosts who share your vibe.'],
  '/communities': ['Communities | ZaNiheza', 'Seven communities — hiking, food, culture, posh, coffee, creators and nightlife — with plans that turn posts into trips, events and meeting up.'],
  '/feed': ['Feed | ZaNiheza', 'What’s on: events, hikes, food and plans from hosts and travelers in Rwanda.'],
  '/events': ['What’s on | ZaNiheza', 'Events, hikes, food and plans from hosts and travelers in Rwanda.'],
  '/about': ['About us | ZaNiheza', 'ZaNiheza is the social planning app for real-life hangouts, AI-matched plans and people, with youth local hosts.'],
  '/blog': ['Blog | ZaNiheza', 'Stories, tips and hidden gems only locals know, plus what is new at ZaNiheza.'],
  '/help': ['Help Center | ZaNiheza', 'Answers about joining, Trips, events, hosting, verification and payments.'],
  '/link-up': ['Link Up | ZaNiheza', 'Link up with your people tonight. Venue bubbles, adult avatars and verified plans, in any city.'],
  '/terms': ['Terms of Service | ZaNiheza', 'ZaNiheza terms for members and hosts on the social planning app for real-life hangouts.'],
  '/privacy': ['Privacy Policy | ZaNiheza', 'How ZaNiheza handles member and host information, Link Up check-ins, ID checks, and cookies.'],
  '/safety': ['Safety | ZaNiheza', 'ZaNiheza safety guidance for members and hosts meeting through plans and Link Up.'],
  '/contact': ['Contact us | ZaNiheza', 'Get in touch with the ZaNiheza team.'],
};

function setCanonical(html, href) {
  const tag = `<link rel="canonical" href="${esc(href)}" />`;
  return /<link\s+rel="canonical"[^>]*>/i.test(html) ? html.replace(/<link\s+rel="canonical"[^>]*>/i, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

async function staticPage(response, path) {
  const [title, description] = PAGES[path];
  const pageImage = path === '/link-up' ? `${SITE}/media/linkup-og.jpg` : null;
  let html = await response.text();
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(title)}</title>`);
  html = setCanonical(html, `${SITE}${path === '/' ? '/' : path}`);
  html = setMeta(html, 'property', 'og:url', `${SITE}${path}`);
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'name', 'twitter:title', title);
  if (description) { html = setMeta(html, 'name', 'description', description); html = setMeta(html, 'property', 'og:description', description); html = setMeta(html, 'name', 'twitter:description', description); }
  if (pageImage) { html = setMeta(html, 'property', 'og:image', pageImage); html = setMeta(html, 'name', 'twitter:image', pageImage); html = setMeta(html, 'property', 'og:image:type', 'image/jpeg'); html = setMeta(html, 'property', 'og:image:width', '1200'); html = setMeta(html, 'property', 'og:image:height', '630'); html = setMeta(html, 'property', 'og:image:alt', 'Link up with your people on ZaNiheza'); }
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(html, { status: response.status, headers });
}


// Stale-index healing: a phone holding an old index.html asks for a hashed
// asset that a newer deploy deleted. Pages answers with SPA HTML (200,
// text/html, immutable), which the browser refuses as CSS/JS, leaving the
// page unstyled with a giant logo. Intercept missing/mismatched /assets/*
// and serve the current build's equivalent asset instead, so old tabs heal
// on their next request with no reload and no cache clearing.
async function fetchStatic(context, url, path) {
  const target = new URL(path, url.origin);
  if (context.env && context.env.ASSETS && context.env.ASSETS.fetch) {
    return context.env.ASSETS.fetch(new Request(target.toString()));
  }
  return fetch(target.toString(), { headers: { accept: '*/*' } });
}

async function staleAssetFallback(context, url, response) {
  const match = url.pathname.match(/^\/assets\/([^/]+)\.(css|js)$/);
  if (!match) return null;
  const [, base, ext] = match;
  const type = (response.headers.get('content-type') || '').toLowerCase();
  const okType = ext === 'css' ? type.includes('text/css') : (type.includes('javascript') || type.includes('ecmascript'));
  if (response.ok && okType) return response;

  const indexRes = await fetchStatic(context, url, '/');
  if (!indexRes.ok) return response;
  const html = await indexRes.text();
  let current = null;
  if (ext === 'css') {
    current = (html.match(/\/assets\/index-[^"']+\.css/) || [])[0] || (html.match(/href="([^"]+\.css)"/) || [])[1];
  } else if (base.startsWith('index-')) {
    current = (html.match(/\/assets\/index-[^"']+\.js/) || [])[0] || (html.match(/src="([^"]+\.js)"/) || [])[1];
  } else {
    // Route chunk from an old build: find the same-named chunk in the
    // current main bundle (e.g. Me-OLDHASH.js -> assets/Me-NEWHASH.js).
    const main = (html.match(/\/assets\/index-[^"']+\.js/) || [])[0];
    if (main) {
      const mainRes = await fetchStatic(context, url, main);
      if (mainRes.ok) {
        const js = await mainRes.text();
        const prefix = base.replace(/-[^-]+$/, '');
        const safe = prefix.replace(/[^A-Za-z0-9_-]/g, '');
        const found = safe && js.match(new RegExp(`assets/${safe}-[A-Za-z0-9_-]+\.js`));
        if (found) current = `/${found[0]}`;
      }
    }
  }
  if (!current) return response;
  const assetRes = await fetchStatic(context, url, current.startsWith('/') ? current : `/${current}`);
  if (!assetRes.ok) return response;
  const headers = new Headers(assetRes.headers);
  headers.set('content-type', ext === 'css' ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8');
  headers.set('cache-control', 'no-store, must-revalidate');
  headers.set('x-zaniheza-asset-fallback', current);
  headers.delete('content-length');
  return new Response(assetRes.body, { status: 200, headers });
}

export async function onRequest(context) {
  const request = context.request;
  const url = new URL(request.url);
  const response = await context.next();
  try {
    const healed = await staleAssetFallback(context, url, response);
    if (healed) return healed;
  } catch { /* fall through to normal handling */ }
  try {
    if (!(response.headers.get('content-type') || '').includes('text/html')) return response;
    // Only zaniheza.com pages (organizer.zaniheza.com has its own)
    if (url.hostname.startsWith('organizer.')) return response;
    const path = url.pathname.replace(/\/+$/, '') || '/';
    // Distinctive venue Link Up share preview: /link-up?venue=slug&name=..&city=..&vibe=..
    // (linkup_venues is members-read only, so the invite link carries the
    // venue name/city/vibe; values are length-capped and escaped in meta.)
    const linkupSlug = (path.match(/^\/link-up\/([^/]+)$/) || [])[1] || url.searchParams.get('venue');
    if (path.startsWith('/link-up') && linkupSlug) {
      const city = cut(url.searchParams.get('city') || url.searchParams.get('c') || '', 40);
      const vibe = cut(url.searchParams.get('vibe') || url.searchParams.get('v') || '', 30);
      // Clean share URL carries no name: rebuild it from the slug, dropping
      // the trailing city ("vancouver-public-library-vancouver" -> name).
      const citySlug = city.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      let slugName = decodeURIComponent(linkupSlug);
      if (citySlug && slugName.endsWith(`-${citySlug}`)) slugName = slugName.slice(0, -citySlug.length - 1);
      const derived = slugName.split('-').filter(Boolean).map((w) => ({ bk: 'BK', onomo: 'ONOMO' }[w] || w[0].toUpperCase() + w.slice(1))).join(' ');
      const name = cut(url.searchParams.get('name') || derived || 'this venue', 60);
      const covers = { nightlife: '/media/linkup-nightlife-og.jpg', foodies: '/media/linkup-foodies-og.jpg', food: '/media/linkup-foodies-og.jpg', hiking: '/media/linkup-hikers-og.jpg', culture: '/media/linkup-culture-og.jpg', posh: '/media/linkup-posh-og.jpg', coffee: '/media/linkup-coffee-og.jpg', creators: '/media/linkup-creators-og.jpg', hikers: '/media/linkup-hikers-og.jpg' };
      const title = `Link up at ${name}${city ? `, ${city}` : ''} | ZaNiheza`;
      const desc = cut(`See who is at ${name}${city ? ` in ${city}` : ''} tonight${vibe ? ` · ${vibe}` : ''}. Check in, wave, and meet your people in a public venue. Exact location is never shared.`, 200);
      const image = abs(covers[vibe.toLowerCase()] || '/media/linkup-og.jpg');
      const pageUrl = `${SITE}${url.pathname}${url.search}`;
      let html = await response.text();
      html = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(title)}</title>`);
      html = setCanonical(html, pageUrl);
      html = setMeta(html, 'name', 'description', desc);
      html = setMeta(html, 'property', 'og:type', 'website');
      html = setMeta(html, 'property', 'og:url', pageUrl);
      html = setMeta(html, 'property', 'og:title', title);
      html = setMeta(html, 'property', 'og:description', desc);
      html = setMeta(html, 'name', 'twitter:title', title);
      html = setMeta(html, 'name', 'twitter:description', desc);
      html = setMeta(html, 'property', 'og:image', image);
      html = setMeta(html, 'name', 'twitter:image', image);
      html = setMeta(html, 'property', 'og:image:alt', `Link up at ${name}${city ? `, ${city}` : ''} on ZaNiheza`);
      html = setMeta(html, 'property', 'og:image:type', 'image/jpeg');
      html = setMeta(html, 'property', 'og:image:width', '1200');
      html = setMeta(html, 'property', 'og:image:height', '630');
      html = setMeta(html, 'name', 'twitter:card', 'summary_large_image');
      const headers = new Headers(response.headers);
      headers.delete('content-length');
      return new Response(html, { status: response.status, headers });
    }
    if (PAGES[path]) return await staticPage(response, path);
    // Community pages: static data (no lookup), same title format as the
    // site's own Seo component ("Nightlife — Communities | ZaNiheza") and the
    // community's MAIN cover image. Unknown group slugs fall through to the
    // SPA, which renders its NotFound page.
    const commMatch = url.pathname.match(/^\/communities\/([^/]+)\/?$/);
    if (commMatch) {
      const cat = COMMUNITIES[decodeURIComponent(commMatch[1])];
      if (!cat) return response;
      const pageUrl = `${SITE}${url.pathname}`;
      const title = `${cat.label} — Communities | ZaNiheza`;
      const desc = cut(cat.about, 200);
      const image = abs(cat.cover);
      let html = await response.text();
      html = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(title)}</title>`);
      html = setCanonical(html, pageUrl);
      html = setMeta(html, 'name', 'description', desc);
      html = setMeta(html, 'property', 'og:type', 'website');
      html = setMeta(html, 'property', 'og:url', pageUrl);
      html = setMeta(html, 'property', 'og:title', title);
      html = setMeta(html, 'property', 'og:description', desc);
      html = setMeta(html, 'name', 'twitter:title', title);
      html = setMeta(html, 'name', 'twitter:description', desc);
      html = setMeta(html, 'property', 'og:image', image);
      html = setMeta(html, 'name', 'twitter:image', image);
      html = setMeta(html, 'property', 'og:image:alt', cat.label);
      // Covers differ in size per community; leaving the home image's
      // 1920x1080 would mislead apps, so drop width/height like the lookup path.
      html = html.replace(/\s*<meta\s+property="og:image:(width|height)"\s+content="[^"]*"\s*\/?>/gi, '');
      const headers = new Headers(response.headers);
      headers.delete('content-length');
      return new Response(html, { status: response.status, headers });
    }
    const [, section, rawSlug] = url.pathname.match(/^\/(hosts|events|trips|venues|blog|travelers)\/([^/]+)\/?$/) || [];
    const lookup = LOOKUPS[section];
    if (!lookup) return response;
    const slug = encodeURIComponent(decodeURIComponent(rawSlug));
    const base = (context.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '').replace(/\/rest\/v1$/, '');
    const key = (context.env.VITE_SUPABASE_ANON_KEY || '').trim();
    if (!base || !key) return response;

    const res = await fetch(`${base}/rest/v1/${lookup.query(slug)}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) return response;
    const [row] = await res.json();
    if (!row) return response;

    const card = lookup.card(row);
    const BADGE_SHARE = { 'dj-phil-peter': 'Pioneer', dj: 'Pioneer' };
    const badgeTier = BADGE_SHARE[decodeURIComponent(rawSlug).toLowerCase()];
    if (badgeTier && (section === 'hosts' || section === 'travelers')) {
      card.description = `${card.description} ${badgeTier} badge on ZaNiheza.`;
      // His avatar_url original is 3.4MB/3771px: WhatsApp rejects it and
      // falls back to the logo. og-dj.jpg is that same avatar resized to
      // 1200x630 (54KB). Interim until avatar uploads are compressed.
      if (decodeURIComponent(rawSlug).toLowerCase() === 'dj') card.image = '/media/og-dj.jpg';
    }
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
    html = setMeta(html, 'name', 'twitter:title', card.title);
    html = setMeta(html, 'name', 'twitter:description', desc);
    if (card.image) {
      html = setMeta(html, 'property', 'og:image', card.image);
      html = setMeta(html, 'name', 'twitter:image', card.image);
      html = setMeta(html, 'property', 'og:image:alt', card.title.replace(/ \| ZaNiheza$/, ''));
      const imgType = /\.png(\?|$)/i.test(card.image) ? 'image/png' : /\.webp(\?|$)/i.test(card.image) ? 'image/webp' : 'image/jpeg';
      html = setMeta(html, 'property', 'og:image:type', imgType);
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

