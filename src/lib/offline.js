import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export function connectionInfo() {
  const c = typeof navigator !== 'undefined' ? navigator.connection : null;
  const type = c?.effectiveType || '';
  const slow = Boolean(c?.saveData) || ['slow-2g', '2g', '3g'].includes(type) || (c?.downlink && c.downlink < 1.5);
  return { online: typeof navigator === 'undefined' ? true : navigator.onLine, slow, saveData: Boolean(c?.saveData), type };
}
export function useConnection() {
  const [info, setInfo] = useState(connectionInfo);
  useEffect(() => {
    const update = () => setInfo(connectionInfo());
    window.addEventListener('online', update); window.addEventListener('offline', update);
    navigator.connection?.addEventListener?.('change', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); navigator.connection?.removeEventListener?.('change', update); };
  }, []);
  return info;
}
// Small image on slow/save-data where the source supports width params
// (Supabase storage render / Unsplash style). Otherwise unchanged.
export function smallImage(url, slow) {
  if (!url || !slow) return url;
  try {
    const u = new URL(url, window.location.origin);
    if (u.pathname.includes('/storage/v1/object/public/')) {
      u.pathname = u.pathname.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/');
      u.searchParams.set('width', '480'); u.searchParams.set('quality', '60');
      return u.toString();
    }
    if (/images\.unsplash\.com/.test(u.hostname)) { u.searchParams.set('w', '480'); u.searchParams.set('q', '60'); return u.toString(); }
  } catch { /* keep original */ }
  return url;
}
const QKEY = 'zn-offline-queue';
export const readQueue = () => { try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch { return []; } };
export function enqueue(action) {
  const q = readQueue().filter((a) => !(a.kind === action.kind && a.venueId === action.venueId && a.eventId === action.eventId));
  q.push({ ...action, at: new Date().toISOString() });
  localStorage.setItem(QKEY, JSON.stringify(q.slice(-50)));
}
let flushing = false;
export async function flushQueue() {
  if (flushing || !navigator.onLine) return;
  const q = readQueue(); if (!q.length) return;
  flushing = true;
  const left = [];
  for (const a of q) {
    try {
      if (a.kind === 'checkin') {
        await supabase.from('linkup_checkins').delete().eq('user_id', a.userId).neq('venue_id', a.venueId);
        const { error } = await supabase.from('linkup_checkins').upsert({ user_id: a.userId, venue_id: a.venueId, visibility: 'members', checked_in_at: a.at, expires_at: new Date(Date.parse(a.at) + 12 * 3600 * 1000).toISOString() }, { onConflict: 'user_id,venue_id' });
        if (error) throw error;
      } else if (a.kind === 'leave') {
        const { error } = await supabase.from('linkup_checkins').delete().eq('user_id', a.userId).eq('venue_id', a.venueId);
        if (error) throw error;
      } else if (a.kind === 'reaction') {
        const { setReaction } = await import('./api');
        await setReaction(a.eventId, a.userId, a.reaction, a.on);
      }
      // 'going' interest is local-first already; nothing server-side yet.
    } catch { left.push(a); }
  }
  localStorage.setItem(QKEY, JSON.stringify(left));
  flushing = false;
  if (!left.length && q.length) window.dispatchEvent(new CustomEvent('zn-offline-synced'));
}
export function initOffline() {
  if (typeof window === 'undefined') return;
  window.addEventListener('online', flushQueue);
  setTimeout(flushQueue, 4000);
  if ('serviceWorker' in navigator && import.meta.env.MODE !== 'demo') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}
