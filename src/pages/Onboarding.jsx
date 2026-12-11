import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import PhotoField from '../components/PhotoField';
import PlaceField from '../components/PlaceField';
import { Pick } from '../components/Common';
import { IconCamera, IconCup, IconFork, IconGem, IconHome, IconLandmark, IconMountain, IconPlane, IconSparkle, IconTicket, IconUser, IconUsers } from '../components/Icons';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { joinGroups, requestAiMatches } from '../lib/api';
import { friendlyError, normalizePhone, phoneLooksRight } from '../lib/phone';
import { groupsOf } from '../lib/categories';
import { JOIN_AS_KEY } from '../components/JoinChooser';
import { HOST_FORMATS, LANGUAGES, TRAVEL_STYLES } from '../lib/content';
import { PROVINCES, findDistrict, isLaunchDistrict } from '../lib/rwanda';
import AvatarPicker from '../components/AvatarPicker';

const VIBE_TILES = [
  ['Hiking', 'Hikers', <IconMountain key="i" />],
  ['Food', 'Foodies', <IconFork key="i" />],
  ['Culture', 'Culture', <IconLandmark key="i" />],
  ['Posh', 'Posh', <IconGem key="i" />],
  ['Coffee', 'Coffee mates', <IconCup key="i" />],
  ['Photography & content', 'Creators', <IconCamera key="i" />],
];
const STEPS = ['Choose', 'About you', 'Your vibe', 'You’re in'];
const Lock = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
const Shield = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>;
const Wallet = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /></svg>;
const Check = () => <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>;

// First thing new members see in their dashboard: 3 quick steps, then everything unlocks
export default function Onboarding() {
  const { user, profile, refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Chosen before sign-up ("What brings you here?"), so new members skip straight to the questions
  const chosen = (() => {
    const p = params.get('as');
    if (p === 'host' || p === 'traveler') return p;
    try { const s = localStorage.getItem(JOIN_AS_KEY); return s === 'host' || s === 'traveler' ? s : null; } catch { return null; }
  })();
  const [step, setStep] = useState(chosen ? 1 : 0);
  const [role, setRole] = useState(chosen);
  const [v, setV] = useState({
    full_name: profile?.full_name || '', avatar_url: profile?.avatar_url || '', avatar_illustration: profile?.avatar_illustration || '', photo_hash: null, phone: profile?.phone || '', home_city: '', country: '',
    province: '', district: '', area: '', languages: profile?.languages?.length ? profile.languages : ['English'],
    interests: [], towns: [], formats: [],
    tagline: profile?.tagline || '', travel_style: profile?.travel_style || '', rwanda_from: profile?.rwanda_from || '', rwanda_to: profile?.rwanda_to || '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const host = role === 'host';
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  // Vibe is personal for matching, up to 3 (Dec 11 decision). Picking a vibe
  // never auto-joins a community — communities are joined explicitly.
  const toggleVibe = (k) => {
    if (v.interests.includes(k)) set('interests')(v.interests.filter((x) => x !== k));
    else if (v.interests.length < 3) set('interests')([...v.interests, k]);
  };

  function next() {
    setErr('');
    if (step === 0 && !role) return;
    if (step === 1) {
      if (!v.full_name.trim()) { setErr('Please add your name.'); return; }
      if (!v.tagline.trim()) { setErr('Add one line about you — it is how people meet you.'); return; }
      const phone = normalizePhone(v.phone);
      if (host && !phone) { setErr('Add your phone (WhatsApp) number. Hosts need one so we and your guests can reach you.'); return; }
      if (phone && !phoneLooksRight(phone)) { setErr('That phone number doesn’t look right. Include the country code, e.g. +250 788 123 456.'); return; }
      if (host && !v.district) { setErr('Choose the district where you’d host.'); return; }
    }
    if (step === 2) { save(); return; }
    setStep((s) => s + 1);
    window.scrollTo(0, 0);
  }

  async function save() {
    if (!v.interests.length) { setErr('Pick at least one vibe — it is how Ineza matches you.'); return; }
    if (host && !v.formats.length) { setErr('Choose at least one way you’d host.'); return; }
    if (busy) return; // a double tap can't send twice
    setBusy(true);
    // 1. Profile (the phone number is checked here: one account per number).
    //    A real photo wins over an illustrated avatar: the avatar is fallback-only,
    //    for members who prefer not to show a photo. Hosts always use a real photo.
    const base = { full_name: v.full_name.trim(), avatar_url: v.avatar_url || null, avatar_illustration: !host && !v.avatar_url ? (v.avatar_illustration || null) : null, phone: normalizePhone(v.phone) || null, languages: v.languages, interests: v.interests, tagline: v.tagline.trim() || null, travel_style: v.travel_style || null, rwanda_from: v.rwanda_from || null, rwanda_to: v.rwanda_to || null };
    const profilePatch = host ? base : { ...base, home_city: v.home_city || null, country: v.country || null, towns: v.towns };
    const { error } = await supabase.from('profiles').update(profilePatch).eq('id', user.id);
    if (error) { setBusy(false); setErr(friendlyError(error)); return; }
    // 2. Host application (the database stops a second application from the same person under another account).
    //    hosts.user_id is unique, so a repeat from this account can never create a second record.
    if (host) {
      const d = findDistrict(v.district);
      const { error: hErr } = await supabase.from('hosts').insert({
        user_id: user.id, name: v.full_name.trim(), photo_url: v.avatar_url || null, photo_hash: v.photo_hash, province: d?.province, district: v.district,
        town: d?.town || v.district, area: v.area.trim() || null, home_city: v.home_city || null, home_country: v.country || null,
        languages: v.languages, formats: v.formats, interests: v.interests, status: isLaunchDistrict(v.district) ? 'pending' : 'waitlist',
      });
      if (hErr && !/hosts_user_id_key/.test(hErr.message)) { setBusy(false); setErr(friendlyError(hErr)); return; }
    } else {
      requestAiMatches().catch(() => {});
    }
    // 3. Only now is setup done
    await supabase.from('profiles').update({ profile_done: true }).eq('id', user.id);
    joinGroups(user.id, groupsOf({ interests: v.interests, formats: v.formats })).catch(() => {});
    try { localStorage.removeItem(JOIN_AS_KEY); } catch { /* private mode */ }
    setBusy(false);
    setStep(3);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <Seo title="Welcome" noindex />
      <div className="container onboard">
        <nav className="onboard-locked" aria-label="Dashboard, unlocks after setup">
          {['Overview', 'Matches', 'Bookings', 'Profile'].map((x) => <span key={x}><Lock />{x}</span>)}
          <small>Unlocks after 3 quick steps</small>
        </nav>
        <main className="onboard-main">
          <ol className="onboard-steps" aria-label="Setup steps">
            {STEPS.map((s, i) => <li key={s} className={i <= step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}><span />{i + 1}. {s}</li>)}
          </ol>
          <div className="progress onboard-progress" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS.length} aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}>
            <i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>
          <p className="small muted" style={{ margin: '.4rem 0 0' }}>Step {step + 1} of {STEPS.length} — {STEPS[step]}</p>

          {step === 0 && (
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

          {step === 1 && (
            <section className="card stack" style={{ maxWidth: 720 }}>
              <h1 style={{ fontSize: '2rem', margin: 0 }}>About you</h1>
              <PhotoField label="Your photo — recommended" value={v.avatar_url} onChange={(url, m) => setV((x) => ({ ...x, avatar_url: url, photo_hash: m?.hash || null }))} userId={user.id} />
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
                <label>Your name<input value={v.full_name} onChange={(e) => set('full_name')(e.target.value)} autoComplete="name" /></label>
                <label>One line about you <span className="hint">(required — {v.tagline.length}/90)</span>
                  <input maxLength={90} value={v.tagline} onChange={(e) => set('tagline')(e.target.value)} placeholder="e.g. Market hunter, coffee first, always up for a sunrise walk." />
                </label>
                <label>Phone (WhatsApp) {host ? '' : <span className="hint">(optional)</span>}
                  <input type="tel" inputMode="tel" autoComplete="tel" value={v.phone} placeholder="+250 788 123 456" onChange={(e) => set('phone')(e.target.value)} onBlur={() => set('phone')(normalizePhone(v.phone))} />
                  <span className="hint">Private: never shown on your profile. So your host can reach you on WhatsApp.{host ? ' Hosts need one so we and your guests can reach you.' : ''}</span>
                </label>
                {!host && <label>Home city<input value={v.home_city} placeholder="e.g. Lagos" onChange={(e) => set('home_city')(e.target.value)} /></label>}
                {!host && <label>Country<input value={v.country} placeholder="e.g. Nigeria" onChange={(e) => set('country')(e.target.value)} autoComplete="country-name" /></label>}
                {host && (
                  <>
                    <label>Province
                      <select value={v.province} onChange={(e) => setV((x) => ({ ...x, province: e.target.value, district: '', area: '' }))}>
                        <option value="">Choose a province</option>
                        {PROVINCES.map((p) => <option key={p.name}>{p.name}</option>)}
                      </select>
                    </label>
                    <label>District
                      <select value={v.district} disabled={!v.province} onChange={(e) => setV((x) => ({ ...x, district: e.target.value, area: '' }))}>
                        <option value="">{v.province ? 'Choose a district' : 'Choose a province first'}</option>
                        {(PROVINCES.find((p) => p.name === v.province)?.districts || []).map((d) => <option key={d.name}>{d.name}</option>)}
                      </select>
                    </label>
                    <label className="span-2">Area or neighbourhood <span className="hint">(optional)</span>
                      <input list="ob-areas" value={v.area} disabled={!v.district} placeholder={findDistrict(v.district)?.areas[0] || 'e.g. Kimironko'} onChange={(e) => set('area')(e.target.value)} />
                      <datalist id="ob-areas">{(findDistrict(v.district)?.areas || []).map((a) => <option key={a} value={a} />)}</datalist>
                    </label>
                    {v.district && !isLaunchDistrict(v.district) && <p className="note span-2" style={{ margin: 0 }}>We’re vetting hosts in Kigali, Musanze, Nyanza, Huye and Rubavu first. You’ll join our list for {v.district}.</p>}
                  </>
                )}
              </div>
              <Pick legend="Languages" options={LANGUAGES} value={v.languages} onChange={set('languages')} />
            </section>
          )}

          {step === 2 && (
            <section className="card stack" style={{ maxWidth: 720 }}>
              <div>
                <h1 style={{ fontSize: '2rem', margin: 0 }}>Your vibe</h1>
                <p className="muted" style={{ margin: '.3rem 0 0' }}>Tap up to 3 that fit. This is how people find you. Picking a vibe never joins a community — you join those yourself.</p>
              </div>
              <div className="vibe-tiles" role="group" aria-label="Your vibe">
                {VIBE_TILES.map(([key, label, icon]) => (
                  <button key={key} type="button" aria-pressed={v.interests.includes(key)} onClick={() => toggleVibe(key)}>{icon}<span>{label}</span></button>
                ))}
              </div>
              {host
                ? <Pick legend="How you’d host" options={HOST_FORMATS} value={v.formats} onChange={set('formats')} />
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
                    <div className="form-grid">
                      <label>Arriving in Rwanda <span className="hint">(optional)</span><input type="date" value={v.rwanda_from} onChange={(e) => set('rwanda_from')(e.target.value)} /></label>
                      <label>Leaving Rwanda <span className="hint">(optional)</span><input type="date" value={v.rwanda_to} min={v.rwanda_from || undefined} onChange={(e) => set('rwanda_to')(e.target.value)} /></label>
                    </div>
                    <p className="small muted" style={{ margin: 0 }}>Rwanda is live now — Uganda and Kenya are coming soon. Dates never block signup.</p>
                  </>
                )}
            </section>
          )}

          {step === 3 && (
            <section className="onboard-done">
              <span className="onboard-check"><Check /></span>
              <h1>{host ? 'Application sent!' : 'You’re in!'}</h1>
              <p className="lead">{host ? 'Next, get verified online: your profile, your ID and the safety pledge. Your host dashboard walks you through it.' : 'Your matched Trips and hosts are ready in your dashboard.'}</p>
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
                  <p className="small muted" style={{ margin: '.4rem 0 0' }}>Your first AI match is built from your vibe, towns, and dates.</p>
                </div>
              )}
              <button type="button" className="btn btn--amber btn--big" onClick={async () => { await refresh(); navigate(host ? '/host?tab=verification' : '/me', { replace: true }); }}>{host ? 'Get verified' : 'See my matches'}</button>
            </section>
          )}

          {err && <p className="form-error" role="alert">{err}</p>}
          {step > 0 && step < 3 && (
            <div className="onboard-actions">
              {step > 0 && <button type="button" className="onboard-back" aria-label="Back" onClick={() => { setStep((s) => s - 1); setErr(''); }}>‹</button>}
              <button type="button" className="btn btn--amber btn--big" disabled={(step === 0 && !role) || busy} onClick={next}>{busy ? 'Saving…' : 'Continue'}</button>
            </div>
          )}
        </main>
      </div>
    </>
  );
}
