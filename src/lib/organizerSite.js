// ZaNiheza has two front doors on one website:
//   zaniheza.com            travelers and hosts
//   organizer.zaniheza.com  venues and event organizers (own header, footer and pages)
// On other addresses (Netlify previews, your computer) the organizer pages live under /organizers.
export const ORGANIZER_URL = (import.meta.env.VITE_ORGANIZER_URL || 'https://organizer.zaniheza.com').replace(/\/$/, '');
export const MAIN_URL = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
const host = typeof window !== 'undefined' ? window.location.hostname : '';
export const ORGANIZER_SITE = host.startsWith('organizer.');
export const MAIN_SITE = host === 'zaniheza.com' || host === 'www.zaniheza.com';

// The address of an organizer page, from wherever you are
export function orgPath(path = '/') {
  if (ORGANIZER_SITE) return path;
  if (MAIN_SITE) return `${ORGANIZER_URL}${path === '/' ? '' : path}`;
  return `/organizers${path === '/' ? '' : path}`;
}

// The address of a traveler/host page, from wherever you are
export function mainPath(path = '/') {
  return ORGANIZER_SITE ? `${MAIN_URL}${path}` : path;
}

export const isExternal = (href) => /^https?:\/\//.test(href);
