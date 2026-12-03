import { useSyncExternalStore } from 'react';

// Like Airbnb: hosts switch between "traveling" and "hosting". The bottom menu on phones
// follows the mode, so hosts keep their host menu while they browse the Feed or a Trip.
const KEY = 'zn-mode';
const listeners = new Set();
let mode = (() => { try { return localStorage.getItem(KEY) === 'hosting' ? 'hosting' : 'traveling'; } catch { return 'traveling'; } })();

export function setMode(next) {
  if (next === mode) return;
  mode = next;
  try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

export function useMode() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => mode, () => 'traveling');
}
