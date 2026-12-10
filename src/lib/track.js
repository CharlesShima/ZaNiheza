import { useEffect, useRef } from 'react';
import { supabase, isConfigured } from './supabase';

// What the website records: page views, cards seen in a list, ticket-link taps and shares.
// Likes, saves, "I'm going", joins, follows and cancels are recorded by the database itself.
// Nothing personal is sent: a random browser id (so signed-out views count once), the page it came from,
// the outside site's name (e.g. instagram.com) and phone or computer.

function visitorId() {
  try {
    let v = localStorage.getItem('zn_v');
    if (!v) { v = (crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`).replace(/-/g, '').slice(0, 24); localStorage.setItem('zn_v', v); }
    return v;
  } catch { return null; }
}
const device = () => (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 760px)').matches ? 'mobile' : 'desktop');

// Pages visited inside ZaNiheza, kept by App on every route change (only the last few)
const history = [];
export function notePage(path) {
  if (history[history.length - 1] !== path) history.push(path);
  if (history.length > 5) history.shift();
}
// The page before this one (App may or may not have noted the current page yet)
function previousPage() {
  const here = window.location.pathname;
  for (let i = history.length - 1; i >= 0; i -= 1) if (history[i] !== here) return history[i];
  return null;
}
const PAGES = [
  [/^\/$/, 'home'], [/^\/feed/, 'feed'], [/^\/events\/?$/, 'events'], [/^\/events\//, 'event_page'], [/^\/hosts\/./, 'host_page'],
  [/^\/venues\//, 'venue_page'], [/^\/trips/, 'trips'], [/^\/me/, 'my_list'], [/^\/travelers\//, 'member_page'], [/^\/people/, 'community'], [/^\/communities/, 'community'],
];
function where() {
  const p = previousPage();
  if (p) return { source: (PAGES.find(([re]) => re.test(p)) || [null, 'site'])[1], referrer: null };
  const qs = new URLSearchParams(window.location.search);
  const utm = qs.get('utm_source') || qs.get('ref');
  let ref = null;
  try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^(www|l|m|lm)\./, '') : null; } catch { /* no referrer */ }
  if (ref && /zaniheza\.com$/.test(ref)) ref = null;
  return { source: utm ? `link:${utm}`.slice(0, 30) : 'direct', referrer: ref };
}

export function track(action, type, id, extra = {}) {
  if (!isConfigured || !id) return;
  const w = where();
  supabase.rpc('track', {
    p_action: action, p_type: type, p_id: id, p_source: extra.source || w.source, p_referrer: w.referrer,
    p_device: device(), p_visitor: visitorId(),
  }).then(() => {}, () => {});
}

// Cards seen in a list: collected for a moment, then sent together
const queue = new Map();
let timer = null;
function flush() {
  timer = null;
  const bySource = {};
  queue.forEach((v) => { (bySource[v.source] ||= []).push({ type: v.type, id: v.id }); });
  queue.clear();
  Object.entries(bySource).forEach(([source, items]) => {
    supabase.rpc('track_seen', { p_items: items, p_source: source, p_device: device(), p_visitor: visitorId() }).then(() => {}, () => {});
  });
}
// Counts a card as seen once half of it has been on screen for a second
export function useSeen(type, id, source) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!isConfigured || !el || !id || typeof IntersectionObserver === 'undefined') return undefined;
    let t = null;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        t = setTimeout(() => {
          queue.set(`${type}:${id}`, { type, id, source });
          if (!timer) timer = setTimeout(flush, 3000);
          io.disconnect();
        }, 1000);
      } else if (t) { clearTimeout(t); t = null; }
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); if (t) clearTimeout(t); };
  }, [type, id, source]);
  return ref;
}

// One page view per page open
export function useView(type, id) {
  useEffect(() => { if (id) track('view', type, id); }, [type, id]);
}
