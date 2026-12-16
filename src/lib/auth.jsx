import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false); // the saved session has been read
  const [profile, setProfile] = useState(null);
  const [host, setHost] = useState(null);
  const [loadedFor, setLoadedFor] = useState(null); // whose profile is loaded

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); });
    return () => { sub.subscription.unsubscribe(); };
  }, []);

  const uid = session?.user?.id || null;
  const refresh = useCallback(async () => {
    if (!uid) { setProfile(null); setHost(null); setLoadedFor(null); try { sessionStorage.removeItem('zn_me'); } catch { /* private mode */ } return; }
    const [{ data: p, error: pe }, { data: h, error: he }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('hosts').select('*').eq('user_id', uid).maybeSingle(),
    ]);
    setProfile(p); setHost(h); setLoadedFor(uid);
    // Only keep a complete, error-free answer for the next page
    try { if (p && !pe && !he) sessionStorage.setItem('zn_me', JSON.stringify({ uid, p, h })); else sessionStorage.removeItem('zn_me'); } catch { /* private mode */ }
  }, [uid]);

  // Dashboards open straight away with the profile from this browser tab, then refresh it quietly
  useEffect(() => {
    if (!ready) return;
    if (uid && loadedFor !== uid) {
      try {
        const c = JSON.parse(sessionStorage.getItem('zn_me') || 'null');
        if (c?.uid === uid) {
          setProfile(c.p); setHost(c.h);
          // A cached "no host yet" can be stale when onboarding was started on
          // another device (web -> QR -> phone). Do not mark loading done in
          // that case, or onboarding mounts at Step 1 before the fresh host
          // record arrives. The refresh below settles it from the server.
          if (c.h || c.p?.profile_done) setLoadedFor(uid);
        }
      } catch { /* nothing saved */ }
    }
    refresh();
  }, [ready, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  // Still loading until we know who is signed in AND their profile has arrived, so pages
  // never briefly treat a host as "not a host" (which used to bounce /host to onboarding)
  const loading = !ready || (uid !== null && loadedFor !== uid);
  const role = profile?.role;
  const value = {
    session, user: session?.user || null, profile, host, loading, role, refresh,
    isStaff: role === 'advisor' || role === 'admin',
    isAdmin: role === 'admin',
    signOut: () => { try { sessionStorage.removeItem('zn_me'); } catch { /* private mode */ } return supabase.auth.signOut(); },
    signInWithGoogle: (next = '/me') =>
      supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${next}` } }),
    signInWithEmail: (email, next = '/me') =>
      supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}${next}` } }),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
