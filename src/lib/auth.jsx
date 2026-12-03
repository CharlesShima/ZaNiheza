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
    if (!uid) { setProfile(null); setHost(null); setLoadedFor(null); return; }
    const [{ data: p }, { data: h }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('hosts').select('*').eq('user_id', uid).maybeSingle(),
    ]);
    setProfile(p); setHost(h); setLoadedFor(uid);
  }, [uid]);

  useEffect(() => { if (ready) refresh(); }, [ready, refresh]);

  // Still loading until we know who is signed in AND their profile has arrived, so pages
  // never briefly treat a host as "not a host" (which used to bounce /host to onboarding)
  const loading = !ready || (uid !== null && loadedFor !== uid);
  const role = profile?.role;
  const value = {
    session, user: session?.user || null, profile, host, loading, role, refresh,
    isStaff: role === 'advisor' || role === 'admin',
    isAdmin: role === 'admin',
    signOut: () => supabase.auth.signOut(),
    signInWithGoogle: (next = '/me') =>
      supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${next}` } }),
    signInWithEmail: (email, next = '/me') =>
      supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}${next}` } }),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
