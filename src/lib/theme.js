import { useSyncExternalStore } from 'react';

// Dark mode, same pattern as the traveling/hosting switch (src/lib/mode.js):
// one stored choice, every component reads the same value, light is the default.
// The choice is applied to <html data-theme> so the stylesheet can theme
// every surface from one place.
const KEY = 'zn-theme';
const listeners = new Set();
let theme = (() => { try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } })();

function apply() {
  try { document.documentElement.setAttribute('data-theme', theme); } catch { /* no DOM */ }
}
apply();

export function setTheme(next) {
  if (next !== 'light' && next !== 'dark') return;
  if (next === theme) return;
  theme = next;
  try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
  apply();
  listeners.forEach((l) => l());
}

export function toggleTheme() {
  setTheme(theme === 'dark' ? 'light' : 'dark');
}

export function useTheme() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => theme, () => 'light');
}
