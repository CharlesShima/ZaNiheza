import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import PhotoField from '../components/PhotoField';
import { Pick } from '../components/Common';
import { IconCamera, IconCup, IconFork, IconGem, IconHome, IconLandmark, IconMountain, IconPlane, IconSparkle, IconTicket, IconUser, IconUsers } from '../components/Icons';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { requestAiMatches } from '../lib/api';
import { HOST_FORMATS, LANGUAGES, TOWNS } from '../lib/content';
import { PROVINCES, findDistrict, isLaunchDistrict } from '../lib/rwanda';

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
  const [step, setStep] = useState(0);
  const [role, setRole] = useState(params.get('as') === 'host' ? 'host' : null);
  const [v, setV] = useState({
    full_name: profile?.full_name || '', avatar_url: profile?.avatar_url || '', home_city: '', country: '',
    province: '', district: '', area: '', languages: profile?.languages?.length ? profile.languages : ['English'],
    interests: [], towns: [], formats: [],
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const host = role === 'host';
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  const toggleVibe = (k) => set('interests')(v.interests.includes(k) ? v.interests.filter((x) => x !== k) : [...v.interests, k]);

  function next() {
    setErr('');
    if (step === 0 && !role) return;
    if (step === 1) {
      if (!v.full_name.trim()) { setErr('Please add your name.'); return; }
      if (host && !v.district) { setErr('Choose the district where you’d host.'); return; }
    }
    if (step === 2) { save(); return; }
    setStep((s) => s + 1);
    window.scrollTo(0, 0);
  }

  async function save() {
    if (host && !v.formats.length) { setErr('Choose at least one way you’d host.'); return; }
    setBusy(true);
    const base = { full_name: v.full_name.trim(), avatar_url: v.avatar_url || null, languages: v.languages, interests: v.interests, profile_done: true };
    const profilePatch = host ? base : { ...base, home_city: v.home_city || null, country: v.country || null, towns: v.towns };
    const { error } = await supabase.from('profiles').update(profilePatch).eq('id', user.id);
    if (error) { setBusy(false); setErr(`Not saved: ${error.message}`); return; }
    if (host) {
      const d = findDistrict(v.district);
      const { error: hErr } = await supabase.from('hosts').insert({
        user_id: user.id, name: v.full_name.trim(), photo_url: v.avatar_url || null, province: d?.province, district: v.district,
        town: d?.town || v.district, area: v.area.trim() || null, home_city: v.home_city || null, home_country: v.country || null,
        languages: v.languages, formats: v.formats, interests: v.interests, status: isLaunchDistrict(v.district) ? 'pending' : 'waitlist',
      });
      if (hErr) { setBusy(false); setErr(`Not saved: ${hErr.message}`); return; }
    } else {
      requestAiMatches().catch(() => {});
    }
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

          {step === 0 && (
            <section className="stack" style={{ gap: '1.25rem' }}>
              <div>
                <h1>Muraho{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}! How will you use ZaNiheza?</h1>
                <p className="lead" style={{ margin: 0 }}>Pick one to start. You can add the other anytime.</p>
              </div>
              <div className="role-big">
                <button type="button" aria-pressed={role === 'traveler'} onClick={() => setRole('traveler')}>
                  <span className="role-big__icon"><IconPlane /></span>
                  <strong>I’m a Traveler</strong>
                  <span className="muted">Explore Rwanda with local youth, from anywhere in the world.</span>
                  <span className="role-perks"><span><IconSparkle />Trips and hosts matched by AI</span><span><IconTicket />Book instantly, max 15 per Trip</span><span><IconUsers />Travel buddies and followers</span></span>
                </button>
                <button type="button" aria-pressed={host} onClick={() => setRole('host')}>
                  <span className="role-big__icon role-big__icon--amber"><IconHome /></span>
                  <strong>I’m a Host</strong>
                  <span className="muted">Show travelers your town in Rwanda, and earn.</span>
                  <span className="role-perks"><span><Wallet />Get paid for every Trip</span><span><IconUser />Your own host page and followers</span><span><Shield />Vetted and supported by ZaNiheza</span></span>
                </button>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="card stack" style={{ maxWidth: 720 }}>
              <h1 style={{ fontSize: '2rem', margin: 0 }}>About you</h1>
              <PhotoField label="Your photo" value={v.avatar_url} onChange={set('avatar_url')} userId={user.id} />
              <div className="form-grid">
                <label>Your name<input value={v.full_name} onChange={(e) => set('full_name')(e.target.value)} autoComplete="name" /></label>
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
                <p className="muted" style={{ margin: '.3rem 0 0' }}>Tap all that fit. This is how the Community finds you.</p>
              </div>
              <div className="vibe-tiles" role="group" aria-label="Your vibe">
                {VIBE_TILES.map(([key, label, icon]) => (
                  <button key={key} type="button" aria-pressed={v.interests.includes(key)} onClick={() => toggleVibe(key)}>{icon}<span>{label}</span></button>
                ))}
              </div>
              {host
                ? <Pick legend="How you’d host" options={HOST_FORMATS} value={v.formats} onChange={set('formats')} />
                : <Pick legend="Towns you’d love to see" options={TOWNS} value={v.towns} onChange={set('towns')} />}
            </section>
          )}

          {step === 3 && (
            <section className="onboard-done">
              <span className="onboard-check"><Check /></span>
              <h1>{host ? 'Application sent!' : 'You’re in!'}</h1>
              <p className="lead">{host ? 'Next, a coffee with our team. Your host dashboard tracks every vetting step.' : 'Your matched Trips and hosts are ready in your dashboard.'}</p>
              <button type="button" className="btn btn--amber btn--big" onClick={async () => { await refresh(); navigate(host ? '/host' : '/me', { replace: true }); }}>{host ? 'Open my host dashboard' : 'See my matches'}</button>
            </section>
          )}

          {err && <p className="form-error" role="alert">{err}</p>}
          {step < 3 && (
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
