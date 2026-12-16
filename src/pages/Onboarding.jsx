import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import PhotoField from '../components/PhotoField';
import PlaceField from '../components/PlaceField';
import LanguagePick from '../components/LanguagePick';
import AreaField from '../components/AreaField';
import { PictoVibeCoffee, PictoVibeCreators, PictoVibeCulture, PictoVibeFood, PictoVibeHiking, PictoVibeNightlife, PictoVibePosh } from '../components/Icons';
import { IdUpload, LivenessStep, SafetyPledgeStep } from './HostApply';
import HostTypePick from '../components/HostTypePick';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { joinGroups, requestAiMatches } from '../lib/api';
import { friendlyError, normalizePhone, phoneLooksRight } from '../lib/phone';
import { groupsOf } from '../lib/categories';
import { JOIN_AS_KEY } from '../components/JoinChooser';
import { hostResumeState, HOST_RESUME_LABEL } from '../lib/hostResume';
import { HOST_CATEGORIES, TRAVEL_STYLES } from '../lib/content';
import { PROVINCES, findDistrict, isLaunchDistrict } from '../lib/rwanda';
import AvatarPicker from '../components/AvatarPicker';

// Exact PictoVibe* pictograms on their accent rings, same as People and Link Up.
const VIBE_TILES = [
  ['Hiking', 'Hikers', PictoVibeHiking, '#2E7D4F', '#fff'],
  ['Food', 'Foodies', PictoVibeFood, '#FEAC2C', '#021C3A'],
  ['Culture', 'Culture', PictoVibeCulture, '#C65D3B', '#fff'],
  ['Posh', 'Posh', PictoVibePosh, '#C9A227', '#021C3A'],
  ['Coffee', 'Coffee mates', PictoVibeCoffee, '#7B4B2A', '#fff'],
  ['Photography & content', 'Creators', PictoVibeCreators, '#6C4FD8', '#fff'],
  ['Nightlife', 'Nightlife', PictoVibeNightlife, '#D6336C', '#fff'],
];
const STEPS = ['Choose', 'About you', 'Your vibe', 'You’re in'];
const HOST_STEPS = ['Profile', 'Your ID', 'Live selfie check', 'Safety pledge', 'You’re in'];
const Lock = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
const Shield = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>;
const Wallet = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /></svg>;
const Check = () => <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>;

// First thing new members see in their dashboard: 3 quick steps, then everything unlocks
export default function Onboarding() {
  const { user, profile, host: authHost, refresh, signOut } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Chosen before sign-up ("What brings you here?"), so new members skip straight to the questions
  const chosen = (() => {
    const p = params.get('as');
    if (p === 'host' || p === 'traveler') return p;
    try { const s = localStorage.getItem(JOIN_AS_KEY); return s === 'host' || s === 'traveler' ? s : null; } catch { return null; }
  })();
  // Server-state resume: an existing host record wins over this device's
  // localStorage, so web -> QR -> phone lands on the exact missing step.
  const initialResume = hostResumeState(authHost);
  const resumeStep = (r) => (r.next === 'profile' ? 1 : r.next === 'optimize' ? 4 : 3);
  const hostIntent = chosen === 'host' || params.get('resume') || (authHost && params.get('as') !== 'traveler');
  const [step, setStep] = useState(authHost && hostIntent ? resumeStep(initialResume) : chosen ? 1 : 0);
  const [role, setRole] = useState(authHost && hostIntent ? 'host' : chosen);
  const [v, setV] = useState({
    full_name: authHost?.name || profile?.full_name || '', avatar_url: authHost?.photo_url || profile?.avatar_url || '', avatar_illustration: profile?.avatar_illustration || '', photo_hash: authHost?.photo_hash || null, phone: profile?.phone || '', home_city: authHost?.home_city || '', country: authHost?.home_country || '',
    province: authHost?.province || '', district: authHost?.district || '', area: authHost?.area || '', languages: authHost?.languages?.length ? authHost.languages : profile?.languages?.length ? profile.languages : ['English'],
    interests: authHost?.interests || profile?.interests || [], towns: [], formats: (authHost?.formats || []).filter((x) => HOST_CATEGORIES.includes(x)).slice(0, 2),
    tagline: authHost?.tagline || profile?.tagline || '', travel_style: profile?.travel_style || '', rwanda_from: profile?.rwanda_from || '', rwanda_to: profile?.rwanda_to || '',
  });
  const [hostRecord, setHostRecord] = useState(authHost || null);
  const [photoPrompt, setPhotoPrompt] = useState(false);
  const finalized = useRef(false);
  const interacted = useRef(false);
  const resumeAppliedFor = useRef(authHost && hostIntent ? `${authHost.id}:${initialResume.next}` : null);
  const [err, setErr] = useState('');
  const [fieldErr, setFieldErr] = useState({});
  const [busy, setBusy] = useState(false);
  // QR resume must never silently show a blank Step 1: if this signed-in
  // account has no host record, say so with the email and offer switch.
  const resumeIntent = Boolean(params.get('resume'));
  const [resumeCheck, setResumeCheck] = useState(resumeIntent && !authHost ? 'checking' : 'idle');
  const [resumeEmail, setResumeEmail] = useState(user?.email || '');
  const [switching, setSwitching] = useState(false);
  const [crossDeviceNotice, setCrossDeviceNotice] = useState('');
  const syncInFlight = useRef(false);
  const lastLocalVerificationSave = useRef(0);
  const host = role === 'host';
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  // Vibe is personal for matching, up to 3 (Dec 11 decision). Picking a vibe
  // never auto-joins a community — communities are joined explicitly.
  const toggleVibe = (k) => {
    if (v.interests.includes(k)) set('interests')(v.interests.filter((x) => x !== k));
    else if (v.interests.length < 3) set('interests')([...v.interests, k]);
  };

  const resume = hostResumeState(hostRecord);
  const { idSubmitted, liveDone, pledgeDone } = resume;
  const verifySub = resume.next === 'id' ? 0 : resume.next === 'selfie' ? 1 : resume.next === 'pledge' ? 2 : 3;

  async function fetchHostRecord() {
    const { data } = await supabase.from('hosts').select('*').eq('user_id', user.id).maybeSingle();
    if (data) setHostRecord(data);
    await refresh();
    return data;
  }

  function applyServerResume(record) {
    if (!record || interacted.current) return;
    const r = hostResumeState(record);
    resumeAppliedFor.current = `${record.id}:${r.next}`;
    setHostRecord(record);
    setRole('host');
    setV((x) => ({
      ...x,
      full_name: x.full_name || record.name || profile?.full_name || '',
      avatar_url: x.avatar_url || record.photo_url || profile?.avatar_url || '',
      photo_hash: x.photo_hash || record.photo_hash || null,
      phone: x.phone || profile?.phone || '',
      province: x.province || record.province || '',
      district: x.district || record.district || '',
      area: x.area || record.area || '',
      languages: record.languages?.length ? record.languages : x.languages,
      interests: record.interests?.length ? record.interests : x.interests,
      formats: (record.formats || []).filter((f) => HOST_CATEGORIES.includes(f)).slice(0, 2).length
        ? (record.formats || []).filter((f) => HOST_CATEGORIES.includes(f)).slice(0, 2) : x.formats,
      tagline: x.tagline || record.tagline || profile?.tagline || '',
    }));
    setStep(resumeStep(r));
  }

  // Fresh server check on mount: auth cache on this device may predate the
  // host record created on web. Never trust localStorage for the step.
  // On QR resume, ignore any cached "no host", refresh the session and
  // retry once before declaring this account has no host application.
  async function checkResumeHost() {
    if (!user?.id || !hostIntent) return null;
    if (resumeIntent) setResumeCheck('checking');
    try { sessionStorage.removeItem('zn_me'); } catch { /* private mode */ }
    const fetchFor = async (uid) => supabase.from('hosts').select('*').eq('user_id', uid).maybeSingle();
    let { data, error } = await fetchFor(user.id);
    if (!data) {
      // Session may be stale or for the wrong account: refresh, re-read the
      // server user, and retry the host fetch once with that identity.
      await supabase.auth.refreshSession().catch(() => {});
      const { data: fresh } = await supabase.auth.getUser().catch(() => ({ data: null }));
      const freshUser = fresh?.user || user;
      setResumeEmail(freshUser.email || user.email || '');
      ({ data, error } = await fetchFor(freshUser.id));
    } else {
      setResumeEmail(user.email || '');
    }
    if (data) {
      setResumeCheck('found');
      if (resumeAppliedFor.current !== `${data.id}:${hostResumeState(data).next}`) applyServerResume(data);
      else setHostRecord(data);
      return data;
    }
    if (resumeIntent) setResumeCheck(error ? 'error' : 'missing');
    return null;
  }
  useEffect(() => {
    if (!user?.id || !hostIntent) return;
    checkResumeHost();
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function switchAccount() {
    setSwitching(true);
    try { sessionStorage.removeItem('zn_me'); } catch { /* private mode */ }
    await signOut().catch(() => {});
    navigate(`/login?next=${encodeURIComponent('/me?as=host&resume=verification')}`, { replace: true });
  }

  // If the auth refresh delivers the host record after mount, resume then.
  useEffect(() => {
    if (authHost && hostIntent) setResumeCheck('found');
    if (authHost && hostIntent && resumeAppliedFor.current !== `${authHost.id}:${hostResumeState(authHost).next}`) applyServerResume(authHost);
  }, [authHost?.id, authHost?.id_status, authHost?.liveness_at, authHost?.safety_pledge_at]); // eslint-disable-line react-hooks/exhaustive-deps

  async function finalizeHost() {
    if (finalized.current) return;
    finalized.current = true;
    await supabase.from('profiles').update({ profile_done: true }).eq('id', user.id);
    joinGroups(user.id, groupsOf({ interests: v.interests, formats: v.formats })).catch(() => {});
    try { localStorage.removeItem(JOIN_AS_KEY); localStorage.removeItem('zn_host_onboarding'); localStorage.setItem('zn_host_optimize_pending', user.id); } catch { /* private mode */ }
    await refresh();
    setStep(4);
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    if (host && (step === 3 || step === 4) && resume.complete) finalizeHost();
  }, [host, step, resume.complete]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cross-device sync: the same host may finish ID/selfie/pledge on web
  // while this phone screen stays open (or the reverse). Poll while a
  // verification step is showing and re-check on focus/visibility, then
  // advance from server state instead of leaving a stale Agree/Start screen.
  useEffect(() => {
    if (!host || step !== 3 || !user?.id || !hostRecord?.id || resume.complete) return undefined;
    const rank = { profile: 0, id: 1, selfie: 2, pledge: 3, optimize: 4 };
    const currentNext = resume.next;
    let cancelled = false;
    async function syncFromServer() {
      if (cancelled || syncInFlight.current || document.visibilityState === 'hidden') return;
      syncInFlight.current = true;
      try {
        const { data } = await supabase.from('hosts').select('*').eq('user_id', user.id).maybeSingle();
        if (cancelled || !data) { syncInFlight.current = false; return; }
        const nextState = hostResumeState(data);
        setHostRecord(data);
        if (nextState.next !== currentNext) {
          resumeAppliedFor.current = `${data.id}:${nextState.next}`;
          setRole('host');
          if (rank[nextState.next] > rank[currentNext] && Date.now() - lastLocalVerificationSave.current > 8000) {
            setCrossDeviceNotice('Done on your other device — no need to do it again.');
          }
          setStep(nextState.complete ? 4 : 3);
          window.scrollTo(0, 0);
          if (nextState.complete) refresh().catch(() => {});
        }
      } catch { /* next poll/focus retries */ }
      syncInFlight.current = false;
    }
    const onVisible = () => { if (document.visibilityState === 'visible') syncFromServer(); };
    const timer = setInterval(syncFromServer, 4000);
    window.addEventListener('focus', syncFromServer);
    window.addEventListener('pageshow', syncFromServer);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener('focus', syncFromServer);
      window.removeEventListener('pageshow', syncFromServer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [host, step, user?.id, hostRecord?.id, resume.next, resume.complete]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleVerificationSaved() {
    lastLocalVerificationSave.current = Date.now();
    await fetchHostRecord();
  }

  function next() {
    interacted.current = true;
    setErr('');
    if (step === 0 && !role) return;
    if (step === 1) {
      const fe = {}; const phone = normalizePhone(v.phone);
      if (!v.full_name.trim()) fe.full_name = 'Add your name.';
      if (!v.tagline.trim()) fe.tagline = 'Add one line about you — it is how people meet you.';
      if (host && !phone) fe.phone = 'Add your phone (WhatsApp) number so we and your guests can reach you.';
      else if (phone && !phoneLooksRight(phone)) fe.phone = 'Include the country code, e.g. +250 788 123 456.';
      if (host && !v.province) fe.province = 'Choose your province.';
      if (host && !v.district) fe.district = 'Choose the district where you’d host.';
      if (host && !v.area.trim()) fe.area = 'Add your area or neighbourhood.';
      setFieldErr(fe);
      if (Object.keys(fe).length) { setErr('A few required fields are missing. They are marked below. Languages are optional.'); return; }
      if (!v.avatar_url && (host || !v.avatar_illustration)) { setPhotoPrompt(true); return; }
    }
    if (step === 2) { save(); return; }
    setStep((s) => s + 1);
    window.scrollTo(0, 0);
  }

  async function save() {
    if (!v.interests.length) { setErr('Pick at least one vibe — it is how Ineza matches you.'); return; }
    if (host && (!v.formats.length || v.formats.length > 2)) { setErr('Choose 1 or 2 host categories: Local Guides, DJs, Travel Creators or Culinary Hosts.'); return; }
    if (busy) return; // a double tap can't send twice
    setBusy(true);
    // 1. Profile (the phone number is checked here: one account per number).
    //    A real photo wins over an illustrated avatar: the avatar is fallback-only,
    //    for members who prefer not to show a photo. Hosts always use a real photo.
    const base = { full_name: v.full_name.trim(), avatar_url: v.avatar_url || null, avatar_illustration: !host && !v.avatar_url ? (v.avatar_illustration || null) : null, phone: normalizePhone(v.phone) || null, languages: v.languages, interests: v.interests, tagline: v.tagline.trim() || null, travel_style: v.travel_style || null, rwanda_from: v.rwanda_from || null, rwanda_to: v.rwanda_to || null };
    // Host profile submitted here counts as profile complete, even though ID,
    // selfie and pledge continue in-flow. A stale profile_done=false must
    // never send a returning host back to Step 1 on another device.
    const profilePatch = host ? { ...base, profile_done: true } : { ...base, home_city: v.home_city || null, country: v.country || null, towns: v.towns };
    const { error } = await supabase.from('profiles').update(profilePatch).eq('id', user.id);
    if (error) { setBusy(false); setErr(friendlyError(error)); return; }
    // 2. Host application (the database stops a second application from the same person under another account).
    //    hosts.user_id is unique, so a repeat from this account can never create a second record.
    if (host) {
      const d = findDistrict(v.district);
      // vet_profile (database trigger) needs photo + bio of 20+ chars + phone.
      // A short one-liner alone left the flag unchecked even though the
      // profile was fully submitted, so build the bio from the host's own
      // tagline plus where/what they host when the tagline is short.
      const place = v.area.trim() || d?.town || v.district;
      const bio = hostRecord?.bio && hostRecord.bio.length >= 20
        ? hostRecord.bio
        : v.tagline.trim().length >= 20
          ? v.tagline.trim()
          : `${v.tagline.trim()} I host ${v.formats.join(' and ')} in ${place}.`;
      const payload = {
        name: v.full_name.trim(), photo_url: v.avatar_url || null, photo_hash: v.photo_hash || hostRecord?.photo_hash || null,
        province: d?.province || v.province, district: v.district, town: d?.town || v.district, area: v.area.trim() || null,
        home_city: v.home_city || null, home_country: v.country || null, languages: v.languages, formats: v.formats,
        interests: v.interests, tagline: v.tagline.trim() || null, bio,
        // Set the complete flag from the submitted fields themselves; the
        // trigger recomputes the same way, so flag and record agree.
        vet_profile: Boolean(v.avatar_url && bio.length >= 20 && normalizePhone(v.phone)),
      };
      const existing = hostRecord || authHost;
      const { error: hErr } = existing
        ? await supabase.from('hosts').update(payload).eq('id', existing.id)
        : await supabase.from('hosts').insert({ ...payload, user_id: user.id, status: isLaunchDistrict(v.district) ? 'pending' : 'waitlist' });
      if (hErr && !/hosts_user_id_key/.test(hErr.message)) { setBusy(false); setErr(friendlyError(hErr)); return; }
      try { localStorage.setItem('zn_host_onboarding', user.id); } catch { /* private mode */ }
      await fetchHostRecord();
      setBusy(false);
      // Continuous onboarding: straight into ID verification, not the dashboard.
      setStep(3);
      window.scrollTo(0, 0);
      return;
    }
    requestAiMatches().catch(() => {});
    await supabase.from('profiles').update({ profile_done: true }).eq('id', user.id);
    joinGroups(user.id, groupsOf({ interests: v.interests, formats: v.formats })).catch(() => {});
    try { localStorage.removeItem(JOIN_AS_KEY); } catch { /* private mode */ }
    setBusy(false);
    setStep(3);
    window.scrollTo(0, 0);
  }

  const resumeGate = resumeIntent && !hostRecord && resumeCheck !== 'found' && resumeCheck !== 'new';
  const displaySteps = host ? HOST_STEPS : STEPS;
  const displayStep = host ? (step <= 2 ? 0 : step === 3 ? Math.min(verifySub + 1, 3) : 4) : step;
  return (
    <>
      <Seo title="Welcome" noindex />
      <div className="container onboard">
        <nav className="onboard-locked" aria-label="Dashboard, unlocks after setup">
          {['Overview', 'Matches', 'Bookings', 'Profile'].map((x) => <span key={x}><Lock />{x}</span>)}
          <small>{host ? 'Profile, ID, live selfie, pledge' : 'Unlocks after 3 quick steps'}</small>
        </nav>
        <main className="onboard-main">
          <ol className="onboard-steps" aria-label="Setup steps" style={{ gridTemplateColumns: `repeat(${displaySteps.length}, minmax(0, 1fr))` }}>
            {displaySteps.map((s, i) => <li key={s} className={i <= displayStep ? 'is-done' : ''} aria-current={i === displayStep ? 'step' : undefined}><span />{i + 1}. {s}</li>)}
          </ol>
          <div className="progress onboard-progress" role="progressbar" aria-valuenow={displayStep + 1} aria-valuemin={1} aria-valuemax={displaySteps.length} aria-label={`Step ${displayStep + 1} of ${displaySteps.length}: ${displaySteps[displayStep]}`}>
            <i style={{ width: `${((displayStep + 1) / displaySteps.length) * 100}%` }} />
          </div>
          <p className="small muted" style={{ margin: '.4rem 0 0' }}>Step {displayStep + 1} of {displaySteps.length} — {displaySteps[displayStep]}</p>
          {(hostIntent || host) && (resumeEmail || user?.email) && (
            <p className="small" role="status" style={{ margin: '.35rem 0 0' }}>Signed in as <strong>{resumeEmail || user.email}</strong></p>
          )}

          {resumeGate && (
            <section className="card stack" style={{ maxWidth: 720 }} role="alert">
              {resumeCheck === 'checking' ? (
                <>
                  <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Finding your host application…</h1>
                  <p className="muted" style={{ margin: 0 }}>Checking the saved application for <strong>{resumeEmail || user?.email}</strong>. One moment — do not redo your profile or ID.</p>
                </>
              ) : (
                <>
                  <h1 style={{ fontSize: '1.6rem', margin: 0 }}>No host application found for {resumeEmail || user?.email}</h1>
                  <p className="muted" style={{ margin: 0 }}>
                    {resumeCheck === 'error'
                      ? 'We could not check your saved application just now. Try again, or switch to the same account you used on web.'
                      : 'This phone is signed in with a different account than the one used on web. Sign in with the same account used on web to continue your selfie check — your profile and ID are saved there.'}
                  </p>
                  <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn--amber" disabled={switching} onClick={switchAccount}>{switching ? 'Switching…' : 'Switch account'}</button>
                    <button type="button" className="btn btn--outline" onClick={checkResumeHost}>Try again</button>
                    <button type="button" className="btn btn--text" onClick={() => { setResumeCheck('new'); setRole('host'); setStep(1); }}>Start a new host application with this account</button>
                  </div>
                </>
              )}
            </section>
          )}

          {!resumeGate && step === 0 && (
            <div className="role-pop">
              <div className="role-pop__box" role="dialog" aria-modal="true" aria-labelledby="role-title">
                <p className="role-pop__kicker">Welcome to ZaNiheza</p>
                <h1 id="role-title">Muraho{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}! What brings you here?</h1>
                <p className="muted" style={{ margin: 0 }}>Pick one to start. Two quick questions next, then you’ll see your first matches.</p>
                <div className="role-pop__cards">
                  <button type="button" aria-pressed={role === 'traveler'} onClick={() => setRole('traveler')}>
                    <span className="role-pop__head"><strong>I’m traveling</strong><span className="role-pop__tag">Free</span></span>
                    <span className="muted">Meet locals, go together, wherever you’re headed.</span>
                    <span className="role-pop__list">
                      <span><b>Meet locals who share your interests</b>, matched by AI</span>
                      <span><b>Go together:</b> small-group Trips and events, or book a host by the hour</span>
                      <span><b>Find travel buddies</b> going on your dates</span>
                      <span><b>Free to join.</b> You only pay when you book</span>
                    </span>
                  </button>
                  <button type="button" aria-pressed={host} onClick={() => setRole('host')}>
                    <span className="role-pop__head"><strong>I want to host</strong><span className="role-pop__tag role-pop__tag--earn">Earn</span></span>
                    <span className="muted">Show travelers the town you love, and get paid.</span>
                    <span className="role-pop__list role-pop__list--amber">
                      <span><b>Earn from your town:</b> Trips, events, or by the hour</span>
                      <span><b>Your own page</b>, followers and reviews</span>
                      <span><b>Verified and supported</b> by ZaNiheza</span>
                      <span><b>You set your plans</b>; we bring the travelers</span>
                    </span>
                  </button>
                </div>
                <div className="role-pop__foot">
                  <span className="small muted">Many hosts travel too. You can add the other anytime.</span>
                  <button type="button" className="btn btn--amber" disabled={!role} onClick={next}>Continue</button>
                </div>
              </div>
            </div>
          )}

          {!resumeGate && step === 1 && (
            <section className="card stack" style={{ maxWidth: 720 }}>
              <h1 style={{ fontSize: '2rem', margin: 0 }}>About you</h1>
              <PhotoField label={host ? "Your photo — required" : "Your photo — recommended"} sizeHint="800 × 800 recommended · clear smaller photos can work" value={v.avatar_url} onChange={(url, m) => setV((x) => ({ ...x, avatar_url: url, photo_hash: m?.hash || null }))} userId={user.id} />
              <p className="small muted" style={{ margin: 0 }}>Add your most amazing travel photo — the one that says who you are.</p>
              {host ? (
                <p className="small muted" style={{ margin: 0 }}>Hosts use a real photo — it’s part of verification, and travelers meet you in person.</p>
              ) : (
                <details className="avatar-fallback">
                  <summary>Prefer not to show a photo?</summary>
                  <p className="small muted">Your real photo comes first — people meet you in person, and photo profiles show first in People. But if you’d rather not show a photo, pick an illustrated avatar instead. It’s a fallback only, not a replacement for a photo.</p>
                  <AvatarPicker value={v.avatar_illustration} onChange={set('avatar_illustration')} interests={v.interests} />
                </details>
              )}
              <div className="form-grid">
                <label>Your name <span className="hint">(required)</span><input aria-invalid={!!fieldErr.full_name} value={v.full_name} onChange={(e) => set('full_name')(e.target.value)} autoComplete="name" />{fieldErr.full_name && <span className="form-error">{fieldErr.full_name}</span>}</label>
                <label>One line about you <span className="hint">(required — {v.tagline.length}/90)</span>
                  <input aria-invalid={!!fieldErr.tagline} maxLength={90} value={v.tagline} onChange={(e) => set('tagline')(e.target.value)} placeholder="e.g. Market hunter, coffee first, always up for a sunrise walk." />{fieldErr.tagline && <span className="form-error">{fieldErr.tagline}</span>}
                </label>
                <label>Phone (WhatsApp) {host ? <span className="hint">(required)</span> : <span className="hint">(optional)</span>}
                  <input aria-invalid={!!fieldErr.phone} type="tel" inputMode="tel" autoComplete="tel" value={v.phone} placeholder="+250 788 123 456" onChange={(e) => set('phone')(e.target.value)} onBlur={() => set('phone')(normalizePhone(v.phone))} />
                  <span className="hint">Private: never shown on your profile. So your host can reach you on WhatsApp.{host ? ' Hosts need one so we and your guests can reach you.' : ''}</span>{fieldErr.phone && <span className="form-error">{fieldErr.phone}</span>}
                </label>
                {!host && <label>Home city<input value={v.home_city} placeholder="e.g. Lagos" onChange={(e) => set('home_city')(e.target.value)} /></label>}
                {!host && <label>Country<input value={v.country} placeholder="e.g. Nigeria" onChange={(e) => set('country')(e.target.value)} autoComplete="country-name" /></label>}
                {host && (
                  <>
                    <label>Province <span className="hint">(required)</span>
                      <select aria-invalid={!!fieldErr.province} value={v.province} onChange={(e) => setV((x) => ({ ...x, province: e.target.value, district: '', area: '' }))}>
                        <option value="">Choose a province</option>
                        {PROVINCES.map((p) => <option key={p.name}>{p.name}</option>)}
                      </select>{fieldErr.province && <span className="form-error">{fieldErr.province}</span>}
                    </label>
                    <label>District <span className="hint">(required)</span>
                      <select aria-invalid={!!fieldErr.district} value={v.district} disabled={!v.province} onChange={(e) => setV((x) => ({ ...x, district: e.target.value, area: '' }))}>
                        <option value="">{v.province ? 'Choose a district' : 'Choose a province first'}</option>
                        {(PROVINCES.find((p) => p.name === v.province)?.districts || []).map((d) => <option key={d.name}>{d.name}</option>)}
                      </select>{fieldErr.district && <span className="form-error">{fieldErr.district}</span>}
                    </label>
                    <div className="span-2"><AreaField value={v.area} district={v.district} required error={fieldErr.area} onChange={set('area')} /></div>
                    {v.district && !isLaunchDistrict(v.district) && <p className="note span-2" style={{ margin: 0 }}>We’re vetting hosts in Kigali, Musanze, Nyanza, Huye and Rubavu first. You’ll join our list for {v.district}.</p>}
                  </>
                )}
              </div>
              <LanguagePick value={v.languages} onChange={set('languages')} />
            </section>
          )}

          {!resumeGate && step === 2 && (
            <section className="card stack" style={{ maxWidth: 720 }}>
              <div>
                <h1 style={{ fontSize: '2rem', margin: 0 }}>Your vibe</h1>
                <p className="muted" style={{ margin: '.3rem 0 0' }}>Tap up to 3 that fit. This is how people find you. Picking a vibe never joins a community — you join those yourself.</p>
              </div>
              <div className="vibe-tiles" role="group" aria-label="Your vibe">
                {VIBE_TILES.map(([key, label, Icon, accent, ink]) => (
                  <button key={key} type="button" aria-pressed={v.interests.includes(key)} onClick={() => toggleVibe(key)}>
                    <span className="vibe-tile__ring" style={{ background: accent, color: ink }}><Icon /></span><span>{label}</span>
                  </button>
                ))}
              </div>
              {host
                ? <HostTypePick value={v.formats} onChange={set('formats')} />
                : (
                  <>
                    <PlaceField label="Towns you’d love to see" value={v.towns} onChange={set('towns')} placeholder="Type a town or city…" />
                    <div className="form-grid">
                      <label>Travel style <span className="hint">(optional)</span>
                        <select value={v.travel_style} onChange={(e) => set('travel_style')(e.target.value)}>
                          <option value="">Choose a travel style</option>
                          {TRAVEL_STYLES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </label>
                      <span />
                    </div>
                    <p className="small muted" style={{ margin: 0 }}>Add your dates later in Going To.</p>
                  </>
                )}
            </section>
          )}

          {!resumeGate && host && step === 3 && (
            <section className="card stack" style={{ maxWidth: 760 }}>
              <div>
                <h1 style={{ fontSize: '2rem', margin: 0 }}>{resume.next === 'selfie' ? 'Continue where you left off' : 'Now let’s verify your ID'}</h1>
                <p className="muted" style={{ margin: '.3rem 0 0' }}>
                  {hostRecord && resume.next !== 'id'
                    ? `Your earlier steps are saved. Next: ${HOST_RESUME_LABEL[resume.next]}.`
                    : 'Step 2 Your ID, Step 3 Live selfie check, Step 4 Safety pledge. All submitted here, in one flow.'}
                  {!v.avatar_url && ' Add a profile photo in Settings to complete your profile for the badge.'}
                </p>
              </div>
              <p className="verify-status-small" role="status">ID check within 24 hours after submission. Offerings stay drafts until verified.</p>
              {crossDeviceNotice && <p className="form-ok" role="status">{crossDeviceNotice}</p>}
              {!hostRecord ? (
                <p className="note">Loading your host record… <button type="button" className="btn btn--outline btn--small" onClick={fetchHostRecord}>Try again</button></p>
              ) : resume.next === 'id' ? (
                <>
                  <h2 style={{ margin: 0 }}>Step 2 — Your ID</h2>
                  {hostRecord.id_status === 'rejected' && <p className="note" style={{ margin: 0 }}><strong>Please send it again.</strong> {hostRecord.id_note || 'We couldn’t read your ID.'}</p>}
                  <IdUpload host={hostRecord} onSaved={handleVerificationSaved} />
                </>
              ) : resume.next === 'selfie' ? (
                <>
                  <p className="form-ok" role="status">Your ID is saved — no need to redo it. Continue to the live selfie.</p>
                  <h2 style={{ margin: 0 }}>Step 3 — Live selfie check</h2>
                  <LivenessStep host={hostRecord} onSaved={handleVerificationSaved} />
                </>
              ) : (
                <>
                  <p className="form-ok" role="status">ID submitted for checking. Live check passed.</p>
                  <h2 style={{ margin: 0 }}>Step 4 — Safety pledge</h2>
                  <SafetyPledgeStep host={hostRecord} onSaved={handleVerificationSaved} />
                </>
              )}
              <button type="button" className="btn btn--text" style={{ justifySelf: 'start' }} onClick={() => { interacted.current = true; setStep(2); }}>‹ Back to profile and vibe</button>
            </section>
          )}

          {!resumeGate && ((!host && step === 3) || (host && step === 4)) && (
            <section className="onboard-done">
              <span className="onboard-check"><Check /></span>
              <h1>You’re in!</h1>
              {host && crossDeviceNotice && <p className="form-ok" role="status">{crossDeviceNotice}</p>}
              <p className="lead">{host
                ? 'All submitted. While we check your ID within 24 hours, optimize your host profile: add your best photo, a video, and finalize your page. Offerings stay drafts until verified.'
                : 'Your matched Trips and hosts are ready in your dashboard.'}</p>
              {!host && (
                <div className="card" style={{ maxWidth: 720, textAlign: 'left', width: '100%' }}>
                  <strong>Your first plan</strong>
                  <p className="small muted" style={{ margin: '.4rem 0 0' }}>
                    Vibe: {v.interests.join(', ') || '—'} · Towns: {v.towns.join(', ') || '—'}
                    {v.rwanda_from ? ` · In Rwanda ${v.rwanda_from}${v.rwanda_to ? ` – ${v.rwanda_to}` : ''}` : ''}
                  </p>
                  <p className="small" style={{ margin: '.6rem 0 0' }}>
                    <Link to="/people">People in Kigali this week</Link> · <Link to="/feed">Plans you can join</Link> · <Link to="/communities">Communities</Link>
                  </p>
                  <p className="small muted" style={{ margin: '.4rem 0 0' }}>Your first AI match is built from your vibe and towns.</p>
                </div>
              )}
              <button type="button" className="btn btn--amber btn--big" onClick={async () => { try { localStorage.removeItem('zn_host_optimize_pending'); } catch { /* private mode */ } await refresh(); navigate(host ? '/host?tab=settings&optimize=1' : '/me', { replace: true }); }}>{host ? 'Optimize my host profile' : 'See my matches'}</button>
            </section>
          )}

          {photoPrompt && (
            <div className="role-pop" role="dialog" aria-modal="true" aria-labelledby="photo-prompt-title">
              <div className="role-pop__box photo-prompt">
                <h2 id="photo-prompt-title" style={{ margin: 0 }}>Add a photo so people recognize you?</h2>
                <p className="muted" style={{ margin: 0 }}>
                  ZaNiheza is about meeting in person. A clear photo helps travelers and hosts recognize you and feel safe meeting.
                  {host ? ' Hosts need a real photo before continuing. A clear smaller photo can work; 800 × 800 is recommended.' : ' Photo profiles also show first in People.'}
                </p>
                <div className="photo-prompt__actions">
                  <button type="button" className="btn btn--amber" onClick={() => setPhotoPrompt(false)}>Add a photo</button>
                  {!host && <button type="button" className="btn btn--outline" onClick={() => { setPhotoPrompt(false); setStep(2); window.scrollTo(0, 0); }}>Continue without photo</button>}
                </div>
              </div>
            </div>
          )}
          {err && <p className="form-error" role="alert">{err}</p>}
          {!resumeGate && step > 0 && step < 3 && (
            <div className="onboard-actions">
              {step > 0 && <button type="button" className="onboard-back" aria-label="Back" onClick={() => { interacted.current = true; setStep((s) => s - 1); setErr(''); }}>‹</button>}
              <button type="button" className="btn btn--amber btn--big" disabled={(step === 0 && !role) || busy} onClick={next}>{busy ? 'Saving…' : 'Continue'}</button>
            </div>
          )}
        </main>
      </div>
    </>
  );
}
