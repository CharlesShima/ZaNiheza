import { useEffect, useRef } from 'react';

const SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
export const CAPTCHA_ON = Boolean(SITE_KEY);

let loader;
function loadTurnstile() {
  loader ||= new Promise((resolve, reject) => {
    if (window.turnstile) { resolve(); return; }
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { loader = null; reject(new Error('Captcha could not load')); };
    document.head.appendChild(s);
  });
  return loader;
}

// Cloudflare Turnstile: a free, privacy-friendly "I'm human" check. Usually invisible or one tap.
export default function Turnstile({ onToken, resetKey }) {
  const ref = useRef(null);
  const idRef = useRef(null);
  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let cancelled = false;
    loadTurnstile().then(() => {
      if (cancelled || !ref.current) return;
      idRef.current = window.turnstile.render(ref.current, {
        sitekey: SITE_KEY,
        theme: 'light',
        callback: (t) => onToken(t),
        'expired-callback': () => onToken(''),
        'error-callback': () => onToken(''),
      });
    }).catch(() => onToken(''));
    return () => {
      cancelled = true;
      if (idRef.current && window.turnstile) { try { window.turnstile.remove(idRef.current); } catch { /* gone */ } }
    };
  }, [onToken, resetKey]);
  if (!SITE_KEY) return null;
  return <div ref={ref} style={{ minHeight: 65 }} />;
}
