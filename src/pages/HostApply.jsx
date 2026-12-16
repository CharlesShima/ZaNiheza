import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import ConfirmButton from '../components/ConfirmButton';
import AuthPanel from '../components/AuthPanel';
import PhotoField, { analyse, BLUR_WARN, DARK_WARN } from '../components/PhotoField';
import HostTypePick from '../components/HostTypePick';
import LanguagePick from '../components/LanguagePick';
import AreaField from '../components/AreaField';
import { Loading, Pick, ReviewCard } from '../components/Common';
import DashLayout from '../components/DashLayout';
import { IconCalendar, IconHome, IconPin, IconTicket, IconUser, IconUsers, PictoBell, PictoBookMe, PictoEvents, PictoOfferings, PictoPayout, PictoReviews, PictoStats, PictoTrips, PictoVerification } from '../components/Icons';
import EventForm, { CopyLink, inviteUrl } from '../components/EventForm';
import GalleryField from '../components/GalleryField';
import PhotosField from '../components/PhotosField';
import { cancelEvent, deleteMyEvent, deleteMyTrip, getAlbums, getAllHostBookings, getConversations, getHostAnalytics, getHostEvents, getHostRates, getMyHostGroups, getReviews, removeJoiner, saveHostRates, stopGroup } from '../lib/api';
import HostStats from '../components/HostStats';
import LivenessCheck from '../components/LivenessCheck';
import SelfiePhoneHandoff from '../components/SelfiePhoneHandoff';
import MessageButton from '../components/MessageButton';
import { HostRule, HostSteps } from '../components/Sections';
import { useAuth } from '../lib/auth';
import { setMode } from '../lib/mode';
import { friendlyError, normalizePhone, phoneLooksRight } from '../lib/phone';
import { deletePrivateIds, supabase, uploadPrivateId } from '../lib/supabase';
import { useAsync } from '../lib/useAsync';
import { DIFFICULTY, HOST_CATEGORIES, TRIP_FORMATS, ID_TYPES, INTERESTS, LANGUAGES, SAFETY_PLEDGE, TOWNS, THEMES, VETTING_STEPS } from '../lib/content';
import { PROVINCES, findDistrict, hostPlace, isLaunchDistrict } from '../lib/rwanda';
import { VIBES } from '../lib/categories';
import { slugify, formatDate, formatPrice, formatTime, fromKigali } from '../lib/format';
import { extractIdFeatures, selfFlags } from '../lib/idFeatures';
import { hostResumeState, HOST_RESUME_LABEL } from '../lib/hostResume';
import { hasPreviewedHost, hostHasRealActivity, hostMediaState, hostSecurityState, hostTodayStage } from '../lib/hostFinish';

export function HostProfileForm({ compactIntro = false, focusSection = '' }) {
  const { user, profile, host, refresh } = useAuth();
  const [v, setV] = useState(() => ({
    name: host?.name || profile?.full_name || '', photo_url: host?.photo_url || profile?.avatar_url || '', photo_hash: host?.photo_hash || null,
    province: host?.province || findDistrict(host?.district)?.province || '', district: host?.district || '', area: host?.area || '',
    home_city: host?.home_city || profile?.home_city || '', home_country: host?.home_country || profile?.country || '', interests: host?.interests || profile?.interests || [],
    languages: host?.languages || profile?.languages || [], formats: (host?.formats || []).filter((x) => HOST_CATEGORIES.includes(x)).slice(0, 2), three_places: host?.three_places?.length ? host.three_places : ['', '', ''],
    availability: host?.availability || '', bio: host?.bio || '', cover_url: host?.cover_url || profile?.cover_url || '', tagline: host?.tagline || profile?.tagline || '',
  }));
  const [phone, setPhone] = useState(profile?.phone || '');
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false); const [fieldErr, setFieldErr] = useState({});
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  // Deep link from the Today checklist: open + scroll to that exact section.
  useEffect(() => {
    if (!focusSection) return undefined;
    const t = setTimeout(() => document.getElementById(`host-section-${focusSection}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    return () => clearTimeout(t);
  }, [focusSection]);
  const donePhotos = Boolean(v.photo_url && v.cover_url), doneAbout = Boolean(v.name.trim() && v.tagline.trim() && v.bio.trim()), donePlace = Boolean(v.province && v.district && v.area.trim());
  const doneHosting = Boolean(v.formats.length && v.interests.length);

  async function syncProfile(patch) {
    await supabase.from('profiles').update(patch).eq('id', user.id);
  }
  // Cover/profile uploads save immediately. Previously they only saved on
  // "Save changes", so adding a cover then tapping Add a video lost it.
  async function savePhoto(kind, url, meta) {
    setV((x) => kind === 'cover' ? { ...x, cover_url: url } : { ...x, photo_url: url, photo_hash: meta?.hash || x.photo_hash });
    if (!host) { setMsg('Photo ready. Save your application to keep it.'); return; }
    const hostPatch = kind === 'cover' ? { cover_url: url } : { photo_url: url, photo_hash: meta?.hash || host.photo_hash || null };
    const profilePatch = kind === 'cover' ? { cover_url: url } : { avatar_url: url, avatar_illustration: null };
    const [{ error }, profileRes] = await Promise.all([
      supabase.from('hosts').update(hostPatch).eq('id', host.id),
      supabase.from('profiles').update(profilePatch).eq('id', user.id),
    ]);
    if (error || profileRes.error) { setMsg(`Photo uploaded but not saved: ${(error || profileRes.error).message}. Tap Save changes to retry.`); return; }
    await refresh(); setMsg(kind === 'cover' ? 'Cover saved.' : 'Profile photo saved.');
  }

  async function save(e) {
    e.preventDefault();
    const fe = {}; const p = normalizePhone(phone);
    if (!v.photo_url) fe.photo = 'Add a profile photo. A clear smaller photo can work.';
    if (!v.name.trim()) fe.name = 'Add your name.';
    if (!v.tagline.trim()) fe.tagline = 'Add one line that sells you.';
    if (!v.bio.trim()) fe.bio = 'Add a few lines about you.';
    if (!p || !phoneLooksRight(p)) fe.phone = 'Add your WhatsApp number with country code, e.g. +250 788 123 456.';
    if (!v.province) fe.province = 'Choose your province.';
    if (!v.district) fe.district = 'Choose your district.';
    if (!v.area.trim()) fe.area = 'Add your area or neighbourhood.';
    if (!v.formats.length || v.formats.length > 2) fe.formats = 'Choose 1 or 2 host categories.';
    setFieldErr(fe);
    if (Object.keys(fe).length) { setMsg('A few required fields are missing. They are marked below. Languages are optional.'); return; }
    if (busy) return; setBusy(true); setMsg('');
    const d = findDistrict(v.district);
    const payload = { ...v, cover_url: v.cover_url || null, tagline: v.tagline.trim(), bio: v.bio.trim(), province: d?.province || v.province, town: d?.town || v.district, area: v.area.trim(), three_places: v.three_places.map((x) => x.trim()).filter(Boolean) };
    const { error } = host
      ? await supabase.from('hosts').update(payload).eq('id', host.id)
      : await supabase.from('hosts').insert({ ...payload, user_id: user.id, status: isLaunchDistrict(v.district) ? 'pending' : 'waitlist' });
    if (error) { setBusy(false); setMsg(friendlyError(error)); return; }
    // One identity everywhere: host onboarding info fills the traveler
    // profile too, so Add a video never lands on a blank page.
    const { error: pErr } = await supabase.from('profiles').update({
      full_name: v.name.trim(), avatar_url: v.photo_url || null, avatar_illustration: null, cover_url: v.cover_url || null,
      tagline: v.tagline.trim(), phone: p, languages: v.languages, interests: v.interests,
      home_city: v.home_city || profile?.home_city || null, country: v.home_country || profile?.country || null, profile_done: true,
    }).eq('id', user.id);
    setBusy(false);
    if (pErr) { setMsg(friendlyError(pErr)); return; }
    await refresh(); setMsg('Saved.');
  }
  const Section = ({ title, done, summary, children, open, sectionKey }) => (
    <details key={`${sectionKey}-${focusSection === sectionKey ? 'focus' : 'plain'}`} id={sectionKey ? `host-section-${sectionKey}` : undefined} className={`optimize-section${focusSection === sectionKey ? ' is-target' : ''}`} open={focusSection === sectionKey ? true : (open ?? !done)}>
      <summary><span className={done ? 'optimize-check is-done' : 'optimize-check'} aria-hidden="true">{done ? '✓' : '•'}</span><span><strong>{title}</strong>{summary && <small>{summary}</small>}</span><span className="optimize-section__edit">{done ? 'Edit' : 'Add'}</span></summary>
      <div className="optimize-section__body stack">{children}</div>
    </details>
  );
  return (
    <form className="form card host-optimize-form" id="host-profile-form" onSubmit={save}>
      <h2 style={{ fontSize: '1.6rem', margin: 0 }}>{host ? 'Your host page' : 'Create your host profile'}</h2>
      <p className="muted" style={{ margin: 0 }}>Edit your host page here. Completed parts stay collapsed; open only what you want to change.</p>
      <Section sectionKey="photos" title="Photos" done={donePhotos} summary={[v.photo_url && 'Profile photo', v.cover_url && 'Cover'].filter(Boolean).join(' · ') || 'Profile photo required · cover recommended'}>
        <section className="host-photos" aria-label="Profile and cover photos">
          <PhotoField label="Cover photo" sizeHint="Recommended 1600 × 900 landscape · smaller can work" value={v.cover_url} onChange={(url) => savePhoto('cover', url)} userId={user.id} round={false} kind="cover" variant="banner" actionLabel={v.cover_url ? 'Change cover' : 'Add cover photo'} />
          <PhotoField label="Profile photo — required" sizeHint="Recommended 800 × 800 · clear smaller photos can work" value={v.photo_url} onChange={(url, m) => savePhoto('photo', url, m)} userId={user.id} variant="overlap" actionLabel={v.photo_url ? 'Change profile photo' : 'Add profile photo'} avatarName={v.name || profile?.full_name || '?'} />
          {fieldErr.photo && <span className="form-error" role="alert">{fieldErr.photo}</span>}
          <details className="photo-help"><summary aria-label="Help choosing profile and cover photos"><span aria-hidden="true">?</span> Photo help</summary>
            <div className="photo-help__body"><p><strong>Profile:</strong> clear photo of you, 800 × 800 recommended. A clear 400 × 400 or bigger photo can work; check the round preview.</p><p><strong>Cover:</strong> wide landscape across the top, 1600 × 900 recommended. Uploads save immediately.</p><ul><li>Keep faces away from edges; phones crop sides.</li><li>No text, logos, or posters.</li><li>JPG, PNG, or WebP.</li></ul><p>More in the <Link to="/help">Help Center</Link>.</p></div>
          </details>
        </section>
      </Section>
      <Section sectionKey="about" title="About you" done={doneAbout} summary={[v.tagline, v.bio].filter(Boolean).join(' · ').slice(0, 110) || 'Name, one line and about'}>
        <div className="form-grid">
          <label>Name <span className="hint">(required)</span><input required aria-invalid={!!fieldErr.name} value={v.name} onChange={(e) => set('name')(e.target.value)} />{fieldErr.name && <span className="form-error">{fieldErr.name}</span>}</label>
          <label>Phone (WhatsApp) <span className="hint">(required)</span><input type="tel" inputMode="tel" autoComplete="tel" required aria-invalid={!!fieldErr.phone} value={phone} placeholder="+250 788 123 456" onChange={(e) => setPhone(e.target.value)} onBlur={() => setPhone(normalizePhone(phone))} /><span className="hint">Private: only the ZaNiheza team sees it.</span>{fieldErr.phone && <span className="form-error">{fieldErr.phone}</span>}</label>
        </div>
        <label>One line that sells you <span className="hint">(required, up to 120 characters)</span><input required aria-invalid={!!fieldErr.tagline} maxLength={120} value={v.tagline} onChange={(e) => set('tagline')(e.target.value)} placeholder="e.g. I show you the Kigali I grew up in" />{fieldErr.tagline && <span className="form-error">{fieldErr.tagline}</span>}</label>
        <label>About you <span className="hint">(required)</span><textarea required aria-invalid={!!fieldErr.bio} value={v.bio} placeholder="Why you love your town, what you study or do, what hosting with you feels like" onChange={(e) => set('bio')(e.target.value)} />{fieldErr.bio && <span className="form-error">{fieldErr.bio}</span>}</label>
        <div className="form-grid">
          <label>Where you’re from: city <span className="hint">(optional)</span><input value={v.home_city} placeholder="e.g. Lagos" onChange={(e) => set('home_city')(e.target.value)} /></label>
          <label>Country <span className="hint">(optional)</span><input value={v.home_country} placeholder="e.g. Nigeria, or Rwanda" onChange={(e) => set('home_country')(e.target.value)} /></label>
        </div>
      </Section>
      <Section sectionKey="place" title="Where you host" done={donePlace} summary={[v.area, v.district, v.province].filter(Boolean).join(', ') || 'Province, district and area required'}>
        <div className="form-grid">
          <label>Country<select value="Rwanda" disabled><option>Rwanda</option></select></label>
          <label>Province <span className="hint">(required)</span><select required aria-invalid={!!fieldErr.province} value={v.province} onChange={(e) => setV((x) => ({ ...x, province: e.target.value, district: '', area: '' }))}><option value="">Choose a province</option>{PROVINCES.map((pr) => <option key={pr.name}>{pr.name}</option>)}</select>{fieldErr.province && <span className="form-error">{fieldErr.province}</span>}</label>
          <label>District <span className="hint">(required)</span><select required aria-invalid={!!fieldErr.district} value={v.district} disabled={!v.province} onChange={(e) => setV((x) => ({ ...x, district: e.target.value, area: '' }))}><option value="">{v.province ? 'Choose a district' : 'Choose a province first'}</option>{(PROVINCES.find((pr) => pr.name === v.province)?.districts || []).map((d) => <option key={d.name}>{d.name}</option>)}</select>{fieldErr.district && <span className="form-error">{fieldErr.district}</span>}</label>
          <AreaField value={v.area} district={v.district} required error={fieldErr.area} onChange={set('area')} />
        </div>
        {v.district && !isLaunchDistrict(v.district) && !host && <p className="note" style={{ margin: 0 }}>We’re starting in Kigali, Musanze, Nyanza, Huye and Rubavu. You can still apply for {v.district}.</p>}
      </Section>
      <Section sectionKey="hosting" title="How you host" done={doneHosting} summary={[...v.formats, ...v.languages].join(' · ') || 'Categories, vibe and languages'}>
        <LanguagePick value={v.languages} onChange={set('languages')} />
        <HostTypePick value={v.formats} onChange={set('formats')} />
        {fieldErr.formats && <span className="form-error" role="alert">{fieldErr.formats}</span>}
        <Pick legend="Your vibe" hint="(puts you in Communities like Hikers, Foodies or Posh)" options={VIBES} value={v.interests} onChange={set('interests')} />
      </Section>
      <Section sectionKey="places" title="Places and availability" done={Boolean(v.three_places.some(Boolean) || v.availability)} summary={v.three_places.filter(Boolean).join(' · ') || v.availability || 'Optional, helps travelers choose you'}>
        <fieldset><legend>My town in 3 places <span className="hint">(the places you’d show a friend)</span></legend><div className="stack">{v.three_places.map((pl, i) => <input key={i} aria-label={`Place ${i + 1}`} value={pl} placeholder={`Place ${i + 1}`} onChange={(e) => set('three_places')(v.three_places.map((x, j) => (j === i ? e.target.value : x)))} />)}</div></fieldset>
        <label>Availability<input value={v.availability} placeholder="e.g. Saturdays, and weekday evenings" onChange={(e) => set('availability')(e.target.value)} /></label>
      </Section>
      {msg && <p className={msg.startsWith('Saved') || msg.endsWith('saved.') ? 'form-ok' : 'form-error'} role="status">{msg}</p>}
      <button className="btn btn--navy" disabled={busy}>{busy ? 'Saving…' : host ? 'Save changes' : 'Send my application'}</button>
    </form>
  );
}

const BLANK_TRIP = { title: '', theme: 'kigali-yacu', format: '', town: '', starts_at: '', ends_at: '', duration_text: '', meeting_point: '', capacity: '', includes: '', difficulty: 'Easy', price_suggestion: '', photos: [], summary: '', interests: [], languages: ['English'], stops: '', not_included: '', walking_km: '', step_free: '', kids_ok: '', min_age: '', booking_cutoff_hours: '2' };

export function AddTrip({ onAdded }) {
  const { user, host } = useAuth();
  const [v, setV] = useState({ ...BLANK_TRIP, town: host.town || '', languages: host.languages?.length ? host.languages : ['English'] });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  const ev = (k) => (e) => set(k)(e.target.value);

  async function submit(e) {
    e.preventDefault();
    const starts = v.starts_at ? new Date(fromKigali(v.starts_at)) : null;
    const ends = v.ends_at ? new Date(fromKigali(v.ends_at)) : null;
    if (!starts || Number.isNaN(starts.getTime())) { setMsg('Choose when the Trip starts.'); return; }
    if (starts < new Date()) { setMsg('The start is in the past. Check the date.'); return; }
    if (ends && ends <= starts) { setMsg('The end must be after the start. Check the date and the AM/PM.'); return; }
    const cap = Number(v.capacity);
    if (!(cap >= 1 && cap <= 15)) { setMsg('Capacity: how many travelers can come, from 1 to 15.'); return; }
    if (!v.photos.length) { setMsg('Add at least 1 photo.'); return; }
    const lines = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean);
    if (lines(v.stops).length > 5) { setMsg('Stops: up to 5 places, one per line.'); return; }
    if (v.kids_ok === 'yes' && v.min_age === '') { setMsg('Kids are welcome: add the minimum age (0 if any age).'); return; }
    setBusy(true); setMsg('');
    const { error } = await supabase.from('trips').insert({
      title: v.title, slug: `${slugify(v.title)}-${Math.random().toString(36).slice(2, 6)}`, theme: v.theme, format: v.format, town: v.town,
      starts_at: starts.toISOString(), ends_at: ends ? ends.toISOString() : null,
      duration_text: v.duration_text, meeting_point: v.meeting_point, capacity: cap,
      includes: v.includes.split('\n').map((s) => s.trim()).filter(Boolean), difficulty: v.difficulty,
      price_suggestion: v.price_suggestion === '' ? null : Number(v.price_suggestion), cover_image: v.photos[0], gallery: v.photos.slice(1),
      stops: lines(v.stops), not_included: lines(v.not_included),
      walking_km: v.walking_km === '' ? null : Number(v.walking_km), step_free: v.step_free === '' ? null : v.step_free === 'yes',
      kids_ok: v.kids_ok === '' ? null : v.kids_ok === 'yes', min_age: v.kids_ok === 'yes' && v.min_age !== '' ? Number(v.min_age) : null,
      booking_cutoff_hours: Number(v.booking_cutoff_hours) || 0,
      summary: v.summary, interests: v.interests, languages: v.languages,
      host_id: host.id, host_label: host.name, submitted_by: user.id, status: 'pending', price: null,
    });
    setBusy(false);
    if (error) { setMsg(`Not sent: ${error.message}`); return; }
    setV({ ...BLANK_TRIP, town: host.town || '' });
    setMsg('Sent. Pending review — ZaNiheza will approve it before it goes live.');
    onAdded();
  }

  return (
    <form className="form card" onSubmit={submit}>
      <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Add a Trip</h2>
      <div className="form-grid">
        <label className="span-2">Trip title<input required value={v.title} onChange={ev('title')} placeholder="e.g. Kimironko market & coffee" /></label>
        <label>Format<select required value={v.format} onChange={ev('format')}><option value="">Choose</option>{TRIP_FORMATS.map((f) => <option key={f}>{f}</option>)}</select></label>
        <label>Theme<select value={v.theme} onChange={ev('theme')}>{Object.entries(THEMES).filter(([k]) => k !== 'umwimerere').map(([k, t]) => <option key={k} value={k}>{t.name}</option>)}</select></label>
        <label>Town<select required value={v.town} onChange={ev('town')}><option value="">Choose</option>{TOWNS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Meeting point<input value={v.meeting_point} onChange={ev('meeting_point')} /></label>
        <label>Starts <span className="hint">(Kigali time)</span><input type="datetime-local" required value={v.starts_at} onChange={ev('starts_at')} /></label>
        <label>Ends <span className="hint">(Kigali time)</span><input type="datetime-local" value={v.ends_at} min={v.starts_at || undefined} onChange={ev('ends_at')} /></label>
        <label>Duration<input value={v.duration_text} onChange={ev('duration_text')} placeholder="e.g. 4 hours" /></label>
        <label>Capacity <span className="hint">(1 to 15 travelers)</span><input type="number" min="1" max="15" required value={v.capacity} onChange={ev('capacity')} placeholder="e.g. 8" /></label>
        <label>Difficulty<select value={v.difficulty} onChange={ev('difficulty')}>{DIFFICULTY.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label>Price suggestion per person (USD)<input type="number" min="0" value={v.price_suggestion} onChange={ev('price_suggestion')} /><span className="hint">ZaNiheza sets the final price.</span></label>
        <label className="span-2">Short description<textarea value={v.summary} onChange={ev('summary')} /></label>
        <label className="span-2">Stops, in order <span className="hint">(the places you’ll visit, one per line, up to 5)</span><textarea rows={4} value={v.stops} onChange={ev('stops')} placeholder={'Kimironko market\nQuestion Coffee\nNyamirambo women’s centre'} /></label>
        <label className="span-2">What’s included <span className="hint">(one per line)</span><textarea value={v.includes} onChange={ev('includes')} /></label>
        <label className="span-2">Not included, and what to bring <span className="hint">(one per line)</span><textarea value={v.not_included} onChange={ev('not_included')} placeholder={'Lunch (about RWF 5,000)\nWalking shoes\nRain jacket'} /></label>
        <label>Walking distance <span className="hint">(km, about)</span><input type="number" min="0" max="100" step="0.5" value={v.walking_km} onChange={ev('walking_km')} placeholder="e.g. 3" /></label>
        <label>Step-free? <span className="hint">(no stairs or steep hills)</span><select value={v.step_free} onChange={ev('step_free')}><option value="">Choose</option><option value="yes">Yes, step-free</option><option value="no">No: stairs or hills</option></select></label>
        <label>Kids welcome?<select value={v.kids_ok} onChange={ev('kids_ok')}><option value="">Choose</option><option value="yes">Yes</option><option value="no">No, adults only</option></select></label>
        {v.kids_ok === 'yes' && <label>Minimum age<input type="number" min="0" max="21" value={v.min_age} onChange={ev('min_age')} placeholder="e.g. 8" /></label>}
        <label>Booking closes<select value={v.booking_cutoff_hours} onChange={ev('booking_cutoff_hours')}>{[['1', '1 hour before'], ['2', '2 hours before'], ['6', '6 hours before'], ['12', '12 hours before'], ['24', '1 day before'], ['48', '2 days before']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <Pick legend="Good for people who love" options={INTERESTS} value={v.interests} onChange={set('interests')} />
      <LanguagePick legend="Hosted in" value={v.languages} onChange={set('languages')} />
      <PhotosField value={v.photos} onChange={set('photos')} userId={user.id} />
      {msg && <p className={msg.startsWith('Sent') ? 'form-ok' : 'form-error'} role="status">{msg}</p>}
      <button className="btn btn--amber" disabled={busy}>{busy ? 'Sending…' : 'Send for review'}</button>
    </form>
  );
}

export function MyTrips({ tick, onCreate, compact = false }) {
  const { user } = useAuth();
  const [t2, setT2] = useState(0);
  const [err, setErr] = useState('');
  const { data, loading } = useAsync(() => supabase.from('trips').select('id, slug, title, status, starts_at, price, currency, seats_booked, capacity, host_payout, cover_image').eq('submitted_by', user.id).order('created_at', { ascending: false }).then((r) => r.data || []), [tick, t2]);
  if (loading && !data) return compact ? null : <Loading />;
  const label = { pending: 'Pending review', approved: 'Live', paused: 'Paused', completed: 'Completed', rejected: 'Not approved', draft: 'Draft' };
  async function remove(id) {
    setErr('');
    try { await deleteMyTrip(id); setT2((x) => x + 1); } catch (x) { setErr(x.message); }
  }
  if (!data?.length) {
    if (compact) return null;
    return (
      <div className="empty">
        <strong>You have no Trips yet</strong>Create your first Trip: a walk, a market morning, a hike in your town.
        {onCreate && <button type="button" className="btn btn--amber btn--small" onClick={onCreate}>Create your first Trip</button>}
      </div>
    );
  }
  return (
    <div className="card stack">
      <h2 style={{ fontSize: '1.4rem', margin: 0 }}>My Trips</h2>
      <ul className="data-list data-list--thumbs">
        {data.map((t) => (
          <li key={t.id}>
            <span className="row-thumb">{t.cover_image ? <img src={t.cover_image} alt="" loading="lazy" /> : <span aria-hidden="true">{(t.title || '?')[0]}</span>}</span>
            <span>
              <strong>{t.title}</strong><br />
              <span className="small">{formatDate(t.starts_at)}{t.status === 'approved' ? ` · ${t.seats_booked} / ${t.capacity} booked${t.host_payout === 'paid' ? ', paid out' : t.host_payout === 'due' ? ', payout due' : ''}` : ''}</span>
            </span>
            <span className="row-actions">
              <span className={`status-pill ${t.status === 'approved' ? 'status-pill--live' : ''}`}>{label[t.status] || t.status}</span>
              <Link className="btn btn--outline btn--small" to={`/trips/${t.slug}`}>{t.status === 'approved' || t.status === 'completed' ? 'View' : 'Preview'}</Link>
              {['pending', 'draft', 'rejected'].includes(t.status) && <ConfirmButton question="Delete this Trip? It can’t be undone." yes="Delete" no="Keep it" onConfirm={() => remove(t.id)}>Delete</ConfirmButton>}
            </span>
          </li>
        ))}
      </ul>
      {err && <p className="form-error" role="alert">{err}</p>}
      {data.some((t) => t.status === 'pending') && <p className="small muted" style={{ margin: 0 }}>Pending Trips go live once ZaNiheza approves them and sets the price.</p>}
      {onCreate && <button type="button" className="btn btn--amber btn--small" style={{ justifySelf: 'start' }} onClick={onCreate}>+ Add a Trip</button>}
    </div>
  );
}

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/^https?:\/\//, '').replace(/\/$/, '');

export function VettingTracker({ host, compact = false }) {
  // Once security is approved the five steps collapse to one line: Passed.
  if (hostSecurityState(host).passed) {
    return (
      <section className="card stack" aria-label="Vetting progress">
        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>✓ Security passed</h2>
        <p style={{ margin: 0 }}>You are verified. Create something to host is open.</p>
      </section>
    );
  }
  const done = VETTING_STEPS.map(([k]) => Boolean(host[k]));
  const nextIdx = done.indexOf(false);
  const count = done.filter(Boolean).length;
  return (
    <section className="card stack" aria-label="Vetting progress">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.75rem', flexWrap: 'wrap', alignItems: 'baseline' }}>
        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>{count === VETTING_STEPS.length ? 'Verification complete' : `Your verification: step ${count + 1} of ${VETTING_STEPS.length}`}</h2>
        <span className="small">{host.status === 'approved' ? 'You can add Trips' : 'Add Trips once you’re vetted'}</span>
      </div>
      {compact ? (
        <>
          <div className="vet-bar" aria-hidden="true">{done.map((d, i) => <span key={i} className={d ? 'is-done' : i === nextIdx ? 'is-next' : ''} />)}</div>
          {nextIdx >= 0 && <p style={{ margin: 0 }}><strong>Next:</strong> {VETTING_STEPS[nextIdx][1]}.</p>}
        </>
      ) : (
        <ol className="vet-steps">
          {VETTING_STEPS.map(([k, label], i) => (
            <li key={k} className={done[i] ? 'is-done' : i === nextIdx ? 'is-next' : ''}>
              <strong>{done[i] ? 'Done' : i === nextIdx ? 'Next' : 'To do'}</strong><span style={{ fontWeight: 600 }}>{label}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function PublicPageCard({ host }) {
  const [copied, setCopied] = useState(false);
  const path = `/hosts/${host.slug || host.id}`;
  async function copy() {
    try { await navigator.clipboard.writeText(`https://${SITE}${path}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  }
  return (
    <section className="card stack public-page-card">
      <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Your public host page</h2>
      <div className="url-box">{SITE}{path}</div>
      <p className="muted" style={{ margin: 0 }}>{host.status === 'approved' ? 'Share it with friends and family back home.' : 'Goes live once you’re vetted.'}</p>
      <div className="public-page-card__actions">
        <Link className="btn btn--navy btn--small" to={path}>{host.status === 'approved' ? 'View my page' : 'Preview my host page'}</Link>
        <button type="button" className="btn btn--outline btn--small" onClick={copy}>{copied ? 'Link copied' : 'Copy link'}</button>
      </div>
    </section>
  );
}


// Finish-your-profile progress lives on Today (Charles, 15 Dec 2026), not in
// Settings. Settings items deep-link to the exact section. The final steps
// take the host to their own profile: preview it, then add the first video
// and images there. The checklist only disappears once the profile has been
// previewed AND a gallery video and gallery image exist (profile/cover
// photos do not count), so nobody ends up with a host profile with no videos.
function hostProfileChecks(host, profile, { previewed, hasVideo, hasPhoto }) {
  const settings = (section) => `/host?tab=settings&section=${section}`;
  const page = `/hosts/${host.slug || host.id}`;
  return [
    { label: 'Profile photo', done: Boolean(host.photo_url || profile?.avatar_url), to: settings('photos'), action: 'Add photo' },
    { label: 'Cover photo', done: Boolean(host.cover_url || profile?.cover_url), to: settings('photos'), action: 'Add cover' },
    { label: 'About you', done: Boolean((host.bio || '').trim() && (host.tagline || profile?.tagline || '').trim()), to: settings('about'), action: 'Write about you' },
    { label: 'Where you host', done: Boolean(host.area && host.district && (host.province || findDistrict(host.district)?.province)), to: settings('place'), action: 'Add your area' },
    { label: 'How you host: categories, vibe, languages', done: Boolean(host.formats?.length && host.interests?.length), to: settings('hosting'), action: 'Choose how you host' },
    { label: 'Preview your host profile', done: previewed, to: `${page}?preview=checklist`, action: 'Preview your host profile', final: true },
    { label: 'Add your first video', done: hasVideo, to: `${page}?add=video&from=checklist`, action: 'Add your first video', media: true, final: true },
    { label: 'Add your first photos', done: hasPhoto, to: `${page}?add=photo&from=checklist`, action: 'Add your first photos', media: true, final: true },
  ];
}

function FinishProfileChecklist({ host, checks }) {
  const next = checks.find((c) => !c.done);
  const nextIdx = checks.indexOf(next);
  if (!next) return null;
  const doneCount = checks.filter((c) => c.done).length;
  return (
    <section className="card stack optimize-host" aria-label="Finish your host profile">
      <div>
        <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Finish your host profile</h2>
        <p className="muted" style={{ margin: '.3rem 0 0' }}>{doneCount} of {checks.length} done. {host.status !== 'approved' ? 'While we check your ID within 24 hours, do the next one only. ' : ''}Tap the Next item and it opens exactly where you finish it. Then preview your host profile and add your first video and photos there, in that order. No skipping.</p>
      </div>
      <ol className="optimize-checklist">
        {checks.map((c, i) => {
          // No skipping (Charles, 15 Dec 2026): only the next step opens
          // and is highlighted. Every incomplete step is labelled "Next",
          // never "Later"; the ones after the next step stay muted/locked.
          const locked = !c.done && i > nextIdx;
          const tag = c.done ? 'Done' : c === next ? 'Next →' : 'Next';
          const inner = (<>
            <span aria-hidden="true">{c.done ? '✓' : '•'}</span>
            <span>{c.label}</span>
            <small>{tag}</small>
          </>);
          return (
            <li key={c.label} className={c.done ? 'is-done' : c === next ? 'is-next' : ''}>
              {locked
                ? <span className="optimize-checklist__locked" aria-disabled="true" title={`Finish “${next.label}” first`}>{inner}</span>
                : <Link to={c.to} aria-label={`${c.done ? 'Edit' : c.action}: ${c.label}`}>{inner}</Link>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function HostOverview({ go }) {
  const { host, profile, user } = useAuth();
  const albums = useAsync(() => getAlbums(user.id).catch(() => []), [user.id]);
  // Preview is marked on the host page; re-read it when returning to Today.
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener('focus', bump);
    document.addEventListener('visibilitychange', bump);
    return () => { window.removeEventListener('focus', bump); document.removeEventListener('visibilitychange', bump); };
  }, []);
  const checks = hostProfileChecks(host, profile, {
    previewed: hasPreviewedHost(host.id),
    ...hostMediaState(host, albums.data || []),
  });
  const trips = useAsync(() => supabase.from('trips').select('id, title, slug, status, starts_at, seats_booked, capacity, price, currency, host_payout').eq('host_id', host.id).order('starts_at').then((r) => r.data || []), [host.id]);
  const reviews = useAsync(() => getReviews({ hostId: host.id }), [host.id]);
  const events = useAsync(() => getHostEvents(host.id).catch(() => []), [host.id]);
  const booked = useAsync(() => getAllHostBookings().catch(() => []), [host.id]);
  const analytics = useAsync(() => getHostAnalytics(365).catch(() => null), [host.id]);
  const list = trips.data || [];
  const upcoming = list.filter((t) => t.status === 'approved' && t.starts_at && new Date(t.starts_at) > new Date());
  const upcomingEvents = (events.data || []).filter((e) => e.status === 'approved' && new Date(e.starts_at) > new Date());
  // Everyone booked for something still to come: Trips, events, groups you lead and Book-me time
  const seats = (booked.data || []).filter((b) => ['going', 'requested', 'confirmed', 'paid'].includes(b.status) && new Date(b.happens_at) > new Date()).reduce((n, b) => n + b.seats, 0);
  const revs = reviews.data || [];
  const avg = revs.length ? (revs.reduce((n, r) => n + r.rating, 0) / revs.length).toFixed(1) : null;
  const due = list.filter((t) => t.host_payout === 'due').length;
  // Today sequence (Charles, 15 Dec 2026), never overwhelming, never 0 0 0:
  // Stage 1 new/incomplete or security not passed: checklist only (preview,
  // first video and photos are inside it), no Create, no stats/overview.
  // While the ID is being checked the checklist can still finish the media,
  // but Create stays locked behind a small status line.
  // Stage 2 security passed + profile finished: Create something to host is
  // the main action, still no zero stats.
  // Stage 3 hosting/using the account with real activity (> 0 views,
  // bookings, reviews…): stats/overview sections appear, non-zero only.
  // While checks load, stay on the earlier stage rather than flashing zeros.
  const profileComplete = checks.every((c) => c.done);
  const security = hostSecurityState(host);
  const hasRealActivity = hostHasRealActivity({
    analytics: analytics.data, upcoming: upcoming.length + upcomingEvents.length,
    seats, reviews: revs.length, payoutsDue: due,
  });
  const stage = albums.loading ? 1 : hostTodayStage({ profileComplete, securityPassed: security.passed, hasRealActivity });
  const securityStatus = security.passed ? null : (
    <div className="note" role="status">
      {security.idChecking
        ? 'ID submitted. We check it within 24 hours. Finish your checklist meanwhile — Create something to host unlocks once security is passed.'
        : !security.liveDone
          ? <>One security step left: the live selfie check. <button type="button" className="btn btn--outline btn--small" onClick={() => go('verification')}>Do it now</button> Create unlocks once security is passed.</>
          : !security.pledgeDone
            ? <>One security step left: the safety pledge. <button type="button" className="btn btn--outline btn--small" onClick={() => go('verification')}>Agree now</button> Create unlocks once security is passed.</>
            : <>Security is not passed yet. <button type="button" className="btn btn--outline btn--small" onClick={() => go('verification')}>See verification</button> Create unlocks once it is.</>}
    </div>
  );
  if (stage === 1) {
    return (
      <div className="stack" style={{ gap: '1.5rem' }}>
        <FinishProfileChecklist host={host} checks={checks} />
        {profileComplete && (
          <section className="card stack">
            <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Your host profile is finished</h2>
            <p className="muted" style={{ margin: 0 }}>Preview it any time. Create something to host unlocks once security is passed.</p>
            <Link className="btn btn--navy btn--small" style={{ justifySelf: 'start' }} to={`/hosts/${host.slug || host.id}?preview=checklist`}>Preview my host page</Link>
          </section>
        )}
        {securityStatus}
      </div>
    );
  }
  const createCard = (
    <section className="card stack today-create">
      <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Create something to host</h2>
      <CreateOptions go={go} />
      <p className="small muted" style={{ margin: 0 }}>ZaNiheza reviews public Trips, events and rates before they go live.</p>
    </section>
  );
  if (stage === 2) {
    return (
      <div className="stack" style={{ gap: '1.5rem' }}>
        {host.status === 'waitlist' || host.status === 'paused' || host.status === 'rejected' ? <StatusNote /> : null}
        {createCard}
        <PublicPageCard host={host} />
      </div>
    );
  }
  // Stage 3: real activity exists, so stats show — but only the non-zero
  // ones. A stat that is still 0 stays hidden, never 0 0 0.
  const views = [analytics.data?.page?.views, analytics.data?.trips?.views, analytics.data?.events?.views]
    .reduce((s, x) => s + (Number(x) || 0), 0);
  const statCards = [
    { value: upcoming.length + upcomingEvents.length, label: 'upcoming Trips and events' },
    { value: seats, label: 'people booked' },
    { value: views, label: 'views of your page, Trips and events' },
    ...(revs.length ? [{ value: avg, label: `average from ${revs.length} review${revs.length > 1 ? 's' : ''}` }] : []),
    { value: due, label: 'payouts due' },
  ].filter((c) => Number(c.value) > 0);
  return (
    <div className="stack" style={{ gap: '1.5rem' }}>
      {host.status === 'waitlist' || host.status === 'paused' || host.status === 'rejected' ? <StatusNote /> : <VerificationBanner host={host} onOpen={() => go('verification')} />}
      {statCards.length > 0 && (
        <div className="stat-cards">
          {statCards.map((c) => <div key={c.label} className="stat-card"><b>{c.value}</b><span>{c.label}</span></div>)}
        </div>
      )}
      <PublicPageCard host={host} />
      {createCard}
      {(upcoming.length > 0 || revs.length > 0) && (
        <div className="today-bottom">
          {upcoming.length > 0 && (
            <section className="card stack today-compact">
              <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Next Trips</h2>
              <ul className="data-list">{upcoming.slice(0, 4).map((t) => <li key={t.id}><span><strong>{t.title}</strong><br /><span className="small">{formatDate(t.starts_at)}</span></span><span className="small">{t.seats_booked} / {t.capacity} booked</span></li>)}</ul>
            </section>
          )}
          {revs.length > 0 && (
            <section className="card stack today-compact">
              <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Reviews</h2>
              <p className="muted" style={{ margin: 0 }}>{avg} average from {revs.length} review{revs.length > 1 ? 's' : ''}.</p>
              <button className="btn btn--outline btn--small" style={{ justifySelf: 'start' }} onClick={() => go('reviews')}>See my reviews</button>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function StatusNote() {
  const { host } = useAuth();
  return (
    <div className="note" role="status">
      {host.status === 'pending' && <><strong>Application received.</strong> Finish the verification steps in your dashboard: profile, ID, live selfie check and safety pledge.</>}
      {host.status === 'approved' && <><strong>You’re a verified host.</strong> Add Trips any time. ZaNiheza approves each one and sets the final price.</>}
      {host.status === 'paused' && <><strong>Your hosting is paused.</strong> Email muraho@zaniheza.com to talk about it.</>}
      {host.status === 'rejected' && <><strong>We can’t take your application right now.</strong> Email us if anything has changed.</>}
      {host.status === 'waitlist' && <><strong>You’re on our list for {host.district || host.town}.</strong> We’re vetting hosts in Kigali, Musanze, Nyanza, Huye and Rubavu first, and we’ll contact you when hosting opens in your district.</>}
    </div>
  );
}

// What the host should do next to get verified (all online: profile, ID, live selfie check, safety pledge — pledge last)
function nextStep(host) {
  if (host.status === 'approved') return null;
  const r = hostResumeState(host);
  if (r.next === 'profile') return ['settings', 'Add a photo, a few lines about you and your phone'];
  if (r.next === 'id') return ['verification', host.id_status === 'rejected' ? 'Upload your ID again' : 'Upload your ID'];
  if (r.next === 'selfie') return ['verification', 'Do the live selfie check'];
  if (r.next === 'pledge') return ['verification', 'Agree to the safety pledge'];
  return null;
}

function VerificationBanner({ host, onOpen }) {
  const submitted = hostResumeState(host).complete;
  const ok = host.status === 'approved';
  const key = `zn_verify_status_dismissed_${host.id}_${ok ? 'approved' : 'submitted'}`;
  const [dismissed, setDismissed] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } });
  if (ok || submitted) {
    if (dismissed) return null;
    return (
      <div className="verify-status-small verify-status-small--dismissible" role="status">
        <span>{ok ? 'Verified host. Your page is live.' : 'ID submitted. We check within 24 hours; badge shows after checking.'}</span>
        <button type="button" aria-label="Dismiss verification status" onClick={() => { setDismissed(true); try { localStorage.setItem(key, '1'); } catch { /* private mode */ } }}>×</button>
      </div>
    );
  }
  const next = nextStep(host);
  if (!next) return null;
  return (
    <button type="button" className="verify-banner" onClick={onOpen}>
      <span className="verify-banner__icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg></span>
      <span><b>Get verified: {next[1]}</b><span>Finish the missing step. Offerings stay drafts until verified.</span></span>
      <span className="verify-banner__go">Continue →</span>
    </button>
  );
}

const StepHead = ({ n, done, title, children }) => (
  <div className="vstep__head">
    <span className={`vstep__n${done ? ' is-done' : ''}`} aria-hidden="true">{done ? '✓' : n}</span>
    <span><b>{title}</b>{children && <span className="small muted">{children}</span>}</span>
  </div>
);

export async function sha256Hex(file) {
  try {
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

function IdPick({ label, hint, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => () => { if (value?.preview) URL.revokeObjectURL(value.preview); }, [value?.preview]);
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf && !/^image\/(jpeg|png|webp)$/.test(file.type)) { setErr('Please use a JPG, PNG, WebP image or PDF.'); return; }
    if (file.size > 15 * 1024 * 1024) { setErr('This file is over 15 MB. Please choose a smaller file.'); return; }
    if (isPdf) {
      onChange({ file, preview: null, pdf: true, warnings: [], confirmed: true });
      return;
    }
    setBusy(true);
    try {
      const a = await analyse(file);
      const warnings = [];
      if (Math.min(a.width, a.height) < 600 || Math.max(a.width, a.height) < 1000) warnings.push(`This photo is small (${a.width} × ${a.height}). Move closer so the ID fills the frame and text stays readable.`);
      if (a.blur < BLUR_WARN) warnings.push('This looks blurry. Hold steady, tap to focus, and keep all four corners in frame.');
      if (a.brightness < DARK_WARN) warnings.push('This looks dark. Move into brighter, even light.');
      if (a.glare > 0.08) warnings.push('There may be glare on the ID. Tilt it slightly away from the light so no white shine covers the text or photo.');
      onChange({ file, preview: URL.createObjectURL(file), pdf: false, warnings, confirmed: warnings.length === 0 });
    } catch {
      setErr('We couldn’t open this image. Please retake it as JPG or PNG, or use a PDF.');
    }
    setBusy(false);
  }
  return (
    <div className={`id-pick${value ? ' is-set' : ''}`}>
      <b>{label}</b>
      {!value ? (
        <>
          <span>{hint}</span>
          <label className="btn btn--amber btn--small id-pick__action">{busy ? 'Checking photo…' : 'Take or choose photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" capture="environment" className="sr-only" onChange={pick} disabled={busy} />
          </label>
        </>
      ) : value.pdf ? (
        <>
          <span className="id-pick__pdf">PDF selected: {value.file.name}</span>
          <span>We can’t preview a PDF here. Make sure every page is clear, all four corners show, and there is no glare. Our team opens it for checking.</span>
          <label className="btn btn--outline btn--small id-pick__action">Choose another
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" className="sr-only" onChange={pick} />
          </label>
        </>
      ) : (
        <>
          <img className="id-pick__preview" src={value.preview} alt={`Preview of ${label.toLowerCase()}`} />
          {value.warnings.length ? (
            <>
              {value.warnings.map((w) => <span key={w} className="id-pick__warning" role="status">{w}</span>)}
              {!value.confirmed && <span className="small muted">Retake for a clearer ID, or use it anyway if you can read everything.</span>}
            </>
          ) : <span className="id-pick__ok">Looks clear. Check all four corners and readable text.</span>}
          <div className="id-pick__actions">
            <label className="btn btn--outline btn--small">Retake
              <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" capture="environment" className="sr-only" onChange={pick} />
            </label>
            {value.warnings.length > 0 && !value.confirmed && (
              <button type="button" className="btn btn--navy btn--small" onClick={() => onChange({ ...value, confirmed: true })}>Use anyway</button>
            )}
            {value.confirmed && <span className="id-pick__ready">Ready ✓</span>}
          </div>
        </>
      )}
      {err && <span className="form-error" role="alert">{err}</span>}
    </div>
  );
}

// Re-read the host row before any verification write. If the step was
// already finished on another device, advance from server state instead of
// writing a duplicate ID/selfie/pledge.
async function freshHostState(hostId) {
  const { data } = await supabase.from('hosts').select('*').eq('id', hostId).maybeSingle();
  return { host: data, state: hostResumeState(data) };
}

export function IdUpload({ host, onSaved }) {
  const { user } = useAuth();
  const [type, setType] = useState(host.id_type || 'national_id');
  const [front, setFront] = useState(null); const [back, setBack] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function send(e) {
    e.preventDefault();
    if (busy) return;
    if (!front?.file || !back?.file) { setErr('Add front and back of your ID.'); return; }
    if (!front.confirmed || !back.confirmed) { setErr('Check the photo warnings: retake, or tap Use anyway if everything is readable.'); return; }
    setBusy(true); setErr('');
    try {
      const fresh = await freshHostState(host.id);
      if (fresh.state.idSubmitted) { await onSaved?.(); setBusy(false); return; }
      const frontFile = front.file; const backFile = back.file;
      const [frontHash, backHash, frontFeatures, backFeatures] = await Promise.all([
        sha256Hex(frontFile), sha256Hex(backFile), extractIdFeatures(frontFile), extractIdFeatures(backFile),
      ]);
      const idFeatures = { front: frontFeatures, back: backFeatures };
      const idFakeFlags = [...selfFlags(idFeatures, 'front'), ...selfFlags(idFeatures, 'back')];
      const frontPath = await uploadPrivateId(frontFile, user.id, 'id-front'); const backPath = await uploadPrivateId(backFile, user.id, 'id-back');
      const old = [host.id_front_path, host.id_back_path];
      const attempts = [
        { id_type: type, id_front_path: frontPath, id_back_path: backPath, id_status: 'submitted' },
        { id_type: type, id_front_path: frontPath, id_status: 'submitted' },
      ];
      let data = null; let error = null;
      for (const payload of attempts) {
        ({ data, error } = await supabase.from('hosts').update(payload).eq('id', host.id).select('id_status').single());
        if (!error) break;
      }
      if (error) throw error;
      if (data?.id_status !== 'submitted') throw new Error('Your ID was uploaded but not recorded. Please try again or contact muraho@zaniheza.com.');
      await supabase.from('host_id_checks').upsert({
        host_id: host.id, user_id: user.id, id_front_hash: frontHash, id_back_hash: backHash,
        id_features: idFeatures, id_fake_flags: idFakeFlags, submitted_at: new Date().toISOString(),
      }, { onConflict: 'host_id' }).then(() => {}, () => {});
      deletePrivateIds(old).catch(() => {});
      onSaved();
    } catch (x) { setErr(`Not sent: ${x.message}`); }
    setBusy(false);
  }
  const ready = front?.confirmed && back?.confirmed;
  return (
    <form className="form stack" onSubmit={send}>
      <label>Type of ID<select value={type} onChange={(e) => setType(e.target.value)}>{ID_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <div className="id-picks">
        <IdPick label="Front of your ID" hint="Photo and name side. Fill the frame, all four corners, no glare." value={front} onChange={setFront} />
        <IdPick label="Back of your ID" hint="Barcode side. Fill the frame, all four corners, no glare." value={back} onChange={setBack} />
      </div>
      <p className="small muted" style={{ margin: 0 }}>Private: only you and the ZaNiheza team can open this. We delete the photo once we’ve checked it and keep only “ID checked”, the date, and a file fingerprint so the same ID cannot be reused on another account.</p>
      {err && <p className="form-error" role="alert">{err}</p>}
      <button className="btn btn--amber" style={{ justifySelf: 'start' }} disabled={busy || !ready}>{busy ? 'Sending…' : ready ? 'Send my ID for checking' : 'Add clear front and back'}</button>
    </form>
  );
}


export function LivenessStep({ host, onSaved }) {
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  async function save({ at }) {
    if (saving) return;
    setSaving(true); setErr('');
    try {
      const fresh = await freshHostState(host.id);
      if (fresh.state.liveDone) { await onSaved?.(); setSaving(false); return; }
      const { error } = await supabase.from('hosts').update({ liveness_at: at }).eq('id', host.id).is('liveness_at', null);
      if (error) setErr(`Not saved: ${error.message}`); else await onSaved?.();
    } catch (x) { setErr(`Not saved: ${x.message}`); }
    setSaving(false);
  }
  if (host.vet_liveness || host.liveness_at) return <p className="form-ok" role="status">Live check passed{host.liveness_at ? ` on ${formatDate(host.liveness_at)}` : ''}.</p>;
  return (
    <>
      <p className="small muted" style={{ margin: 0 }}>
        This proves a live person was in front of the camera right now — a photo can’t pass it.
        It does <b>not</b> check that your face matches your ID photo, and it does <b>not</b> check that your ID is genuine.
        That matching check is done by our team.
      </p>
      <LivenessCheck onPassed={save} onError={() => setCameraError(true)} />
      <SelfiePhoneHandoff host={host} onDone={onSaved} autoOpen={cameraError} />
      {saving && <p className="small muted" style={{ margin: 0 }}>Saving your result…</p>}
      {err && <p className="form-error" role="alert">{err}</p>}
    </>
  );
}

export function SafetyPledgeStep({ host, onSaved }) {
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function pledge() {
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const fresh = await freshHostState(host.id);
      if (fresh.state.pledgeDone) { await onSaved?.(); setBusy(false); return; }
      const { error } = await supabase.from('hosts').update({ safety_pledge_at: new Date().toISOString() }).eq('id', host.id).is('safety_pledge_at', null);
      if (error) setErr(`Not saved: ${error.message}`); else await onSaved?.();
    } catch (x) { setErr(`Not saved: ${x.message}`); }
    setBusy(false);
  }
  if (host.vet_safety || host.safety_pledge_at) return <p className="form-ok" role="status">Agreed. Thank you for keeping members and yourself safe.</p>;
  return (
    <>
      <ol className="pledge">{SAFETY_PLEDGE.map((x) => <li key={x}>{x}</li>)}</ol>
      <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I agree to the ZaNiheza <Link to="/safety" target="_blank" rel="noreferrer">safety pledge</Link> and <Link to="/terms" target="_blank" rel="noreferrer">Terms</Link></label>
      <button type="button" className="btn btn--navy btn--small" style={{ justifySelf: 'start' }} disabled={!agree || busy} onClick={pledge}>{busy ? 'Saving…' : 'Agree'}</button>
      {err && <p className="form-error" role="alert">{err}</p>}
    </>
  );
}

function Verification({ go }) {
  const { host, refresh } = useAuth();
  const ok = host.status === 'approved';
  const security = hostSecurityState(host);
  const idDone = security.idApproved;
  const resume = hostResumeState(host);
  const [crossDeviceNotice, setCrossDeviceNotice] = useState('');
  const previousNext = useRef(resume.next);
  const lastLocalSave = useRef(0);
  async function handleSaved() {
    lastLocalSave.current = Date.now();
    await refresh();
  }
  // Cross-device sync: if ID/selfie/pledge is finished on web while this
  // phone Verification screen stays open (or the reverse), refresh from
  // server state and advance instead of leaving stale action screens.
  useEffect(() => {
    const rank = { profile: 0, id: 1, selfie: 2, pledge: 3, optimize: 4 };
    if (rank[resume.next] > rank[previousNext.current] && Date.now() - lastLocalSave.current > 8000) {
      setCrossDeviceNotice('Done on your other device — no need to do it again.');
    }
    previousNext.current = resume.next;
  }, [resume.next]);
  useEffect(() => {
    if (resume.complete) return undefined;
    let inFlight = false;
    const sync = async () => {
      if (inFlight || document.visibilityState === 'hidden') return;
      inFlight = true;
      try { await refresh(); } catch { /* next poll/focus retries */ }
      inFlight = false;
    };
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    const timer = setInterval(sync, 4000);
    window.addEventListener('focus', sync);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', sync);
      window.removeEventListener('pageshow', sync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [resume.complete, refresh]);
  // Land on the exact missing step (server state), e.g. QR phone handoff.
  useEffect(() => {
    if (resume.complete) return;
    const el = document.getElementById(`verify-${resume.next}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <section className="card stack">
        <h2 style={{ fontSize: '1.6rem', margin: 0 }}>{security.passed ? '✓ Security passed' : 'Get verified'}</h2>
        <p style={{ margin: 0 }}>{security.passed
          ? 'You are verified. Your host page is public with the Verified badge, and Create something to host is open: Trips, events and Book-me rates.'
          : resume.complete
            ? 'All submitted. While we check your ID within 24 hours, optimize your host profile: add your best photo and a video.'
            : `Continue where you left off: ${HOST_RESUME_LABEL[resume.next]}. Your earlier steps are saved. Offerings stay drafts until verified.`}</p>
        {resume.complete && !ok && <button type="button" className="btn btn--amber btn--small" style={{ justifySelf: 'start' }} onClick={() => go('overview')}>Finish my host profile</button>}
      </section>

      {crossDeviceNotice && <p className="form-ok" role="status">{crossDeviceNotice}</p>}
      {!security.passed && (<>
      <section className="card vstep">
        <StepHead n={1} done title="Application sent">Thanks for applying to host.</StepHead>
      </section>

      <section className="card vstep" id="verify-profile">
        <StepHead n={2} done={resume.profileSubmitted} title="Complete your profile">A clear photo of you, a few lines about yourself and your phone (WhatsApp) number. Travelers see your photo and words; only our team sees your phone.</StepHead>
        {!resume.profileSubmitted && <button type="button" className="btn btn--outline btn--small" onClick={() => go('settings')}>Edit my host page</button>}
      </section>

      <section className="card vstep" id="verify-id">
        <StepHead n={3} done={idDone} title="Your ID">
          {idDone ? 'Checked by ZaNiheza.' : resume.idSubmitted ? 'Your ID is saved — no need to redo it. We check within 24 hours.' : 'A photo of your ID.'}
        </StepHead>
        {host.id_status === 'rejected' && <p className="note" style={{ margin: 0 }}><strong>Please send it again.</strong> {host.id_note || 'We couldn’t read your ID.'}</p>}
        {!resume.idSubmitted && <IdUpload host={host} onSaved={handleSaved} />}
      </section>

      <section className="card vstep" id="verify-selfie">
        <StepHead n={4} done={resume.liveDone} title="Live selfie check">
          {resume.liveDone
            ? `Live check passed${host.liveness_at ? ` on ${formatDate(host.liveness_at)}` : ''}. A real person was in front of the camera.`
            : 'Turn your head left and right on camera, live — about 10 seconds.'}
        </StepHead>
        {!resume.liveDone && <LivenessStep host={host} onSaved={handleSaved} />}
      </section>

      <section className="card vstep" id="verify-pledge">
        <StepHead n={5} done={resume.pledgeDone} title="Safety pledge">{host.vet_safety ? 'Agreed. Thank you for keeping members and yourself safe.' : 'Five promises every ZaNiheza host makes.'}</StepHead>
        {!resume.pledgeDone && <SafetyPledgeStep host={host} onSaved={handleSaved} />}
      </section>

      </>)}

      <ul className="verify-list">
        <li>Your page: <b>{ok ? 'Live' : 'Goes live once verified'}</b></li>
        <li>Trips: <b>{ok ? 'Open: ZaNiheza reviews each one before it goes live' : 'Open once you’re verified'}</b></li>
        <li>Link-only events: <b>{ok ? 'Live straight away' : 'Your link works once verified'}</b></li>
      </ul>
      <p className="small muted" style={{ margin: 0 }}>Questions? Email <a href="mailto:muraho@zaniheza.com">muraho@zaniheza.com</a>.</p>
    </div>
  );
}

// Create = selection to build something new. Current inventory lives separately
// below it on Offerings (Charles, 15 Dec 2026): never mix My Trips / My events
// manage buttons into the create cards.
const CREATE_CHOICES = [
  { key: 'trips', create: 'create-trip', Icon: PictoTrips, title: 'Trips', text: 'Dated small-group plans, paid per seat.', createCta: '+ Create a Trip' },
  { key: 'events', create: 'create-event', Icon: PictoEvents, title: 'Events', text: 'Host a gathering, or take travelers to one.', createCta: '+ Create an event' },
  { key: 'rates', create: 'rates', Icon: PictoBookMe, title: 'Book-Me', text: 'Travelers book your time: per hour, half day or full day.', createCta: 'Set Book-Me rates' },
];

function CreateOptions({ go }) {
  return (
    <div className="offering-cards">
      {CREATE_CHOICES.map(({ key, create, Icon, title, text, createCta }) => (
        <article key={key} className="offering-card">
          <span className="offering-card__icon" aria-hidden="true"><Icon /></span>
          <h3>{title}</h3>
          <p>{text}</p>
          <div className="offering-card__actions">
            <button type="button" className="btn btn--amber btn--small" onClick={() => go(create)}>{createCta}</button>
          </div>
        </article>
      ))}
    </div>
  );
}

// Orange + Create opens this popup (bottom sheet on phones): pick what to build.
function CreateSheet({ onClose, go }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet__panel create-sheet" role="dialog" aria-modal="true" aria-labelledby="create-sheet-title">
        <div className="sheet__head">
          <strong id="create-sheet-title">Create</strong>
          <button type="button" className="sheet__x" aria-label="Close create menu" autoFocus onClick={onClose}>×</button>
        </div>
        <p className="muted" style={{ margin: '.35rem 0 0' }}>What do you want to build?</p>
        <div className="create-sheet__choices">
          {CREATE_CHOICES.map(({ key, create, Icon, title, text, createCta }) => (
            <button key={key} type="button" className="create-choice" onClick={() => { onClose(); go(create); }}>
              <span className="offering-card__icon" aria-hidden="true"><Icon /></span>
              <span className="create-choice__text"><b>{createCta.replace(/^\+ /, '')}</b><small>{title} · {text}</small></span>
              <span className="create-choice__go" aria-hidden="true">›</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function InventoryCard({ Icon, title, count, manageLabel, onManage, empty, children }) {
  return (
    <article className="inventory-card">
      <div className="inventory-card__head">
        <span className="offering-card__icon" aria-hidden="true"><Icon /></span>
        <span><h3>{title}</h3><small>{count}</small></span>
      </div>
      {children || <p className="muted inventory-card__empty">{empty}</p>}
      <button type="button" className="btn btn--navy btn--small" style={{ justifySelf: 'start' }} onClick={onManage}>{manageLabel}</button>
    </article>
  );
}

function OfferingsHub({ go, tick }) {
  const { user, host } = useAuth();
  const trips = useAsync(() => supabase.from('trips').select('id, title, status, starts_at').eq('submitted_by', user.id).order('starts_at', { ascending: false }).then((r) => r.data || []), [user.id, tick]);
  const events = useAsync(() => getHostEvents(host.id).catch(() => []), [host.id, tick]);
  const rates = useAsync(() => getHostRates(host.id).catch(() => null), [host.id, tick]);
  const tripLabel = { pending: 'Pending review', approved: 'Live', paused: 'Paused', completed: 'Completed', rejected: 'Not approved', draft: 'Draft' };
  const eventLabel = { approved: 'Live', pending: 'Waiting for review', draft: 'Draft', cancelled: 'Cancelled', rejected: 'Not approved' };
  const r = rates.data;
  const rateRows = r ? [['Per hour', r.hourly], ['Half day', r.half_day], ['Full day', r.full_day]].filter(([, v]) => v !== null && v !== undefined && v !== '') : [];
  const count = (q, one, many) => (q.loading && !q.data ? 'Loading…' : `${(q.data || []).length} ${((q.data || []).length === 1 ? one : many)}`);
  return (
    <div className="stack" style={{ maxWidth: 980, gap: '1.6rem' }}>
      <div><h2 style={{ fontSize: '1.8rem', margin: 0 }}>Offerings</h2><p className="muted" style={{ margin: '.25rem 0 0' }}>Build something new, or manage what you already have.</p></div>

      <section className="stack" aria-label="Create" style={{ gap: '.9rem' }}>
        <div className="offerings-section-head"><h3>Create</h3><p>Pick one to build.</p></div>
        <CreateOptions go={go} />
        {host.status !== 'approved' && <p className="verify-status-small" role="status">Build drafts now. Offerings go live once verified.</p>}
      </section>

      <section className="stack" aria-label="Your inventory" style={{ gap: '.9rem' }}>
        <div className="offerings-section-head"><h3>Your inventory</h3><p>What you have now.</p></div>
        <div className="inventory-cards">
          <InventoryCard Icon={PictoTrips} title="Trips" count={count(trips, 'Trip', 'Trips')} manageLabel="Manage my Trips" onManage={() => go('trips')} empty="No Trips yet. Create one above.">
            {trips.data?.length ? (
              <ul className="inventory-list">{trips.data.slice(0, 3).map((t) => (
                <li key={t.id}><span><strong>{t.title}</strong><small>{t.starts_at ? formatDate(t.starts_at) : ''}</small></span><span className={`status-pill ${t.status === 'approved' ? 'status-pill--live' : ''}`}>{tripLabel[t.status] || t.status}</span></li>
              ))}</ul>
            ) : null}
          </InventoryCard>
          <InventoryCard Icon={PictoEvents} title="Events" count={count(events, 'event', 'events')} manageLabel="Manage my events" onManage={() => go('events')} empty="No events yet. Create one above.">
            {events.data?.length ? (
              <ul className="inventory-list">{events.data.slice(0, 3).map((e) => (
                <li key={e.id}><span><strong>{e.title}</strong><small>{e.starts_at ? formatDate(e.starts_at) : ''} · {e.going_count || 0} going</small></span><span className={`status-pill ${e.status === 'approved' ? 'status-pill--live' : ''}`}>{eventLabel[e.status] || e.status}</span></li>
              ))}</ul>
            ) : null}
          </InventoryCard>
          <InventoryCard Icon={PictoBookMe} title="Book-Me" count={rates.loading && !rates.data ? 'Loading…' : rateRows.length ? `${rateRows.length} rate${rateRows.length > 1 ? 's' : ''} set${r.active === false ? ' · paused' : ''}` : 'No rates set'} manageLabel="Manage Book-Me rates" onManage={() => go('rates')} empty="No Book-Me rates yet. Set them above.">
            {rateRows.length ? (
              <ul className="inventory-list">{rateRows.map(([label, v]) => (
                <li key={label}><span><strong>{label}</strong></span><span className="small">{formatPrice(v, r.currency || 'USD')}</span></li>
              ))}</ul>
            ) : null}
          </InventoryCard>
        </div>
      </section>
    </div>
  );
}

function AccountInfoForm() {
  const { user, host } = useAuth();
  const [v, setV] = useState({ account_type: 'individual', legal_name: '', business_name: '', business_registration_number: '' });
  // Private table, never hosts (approved hosts are public-readable).
  useEffect(() => {
    let live = true;
    supabase.from('host_account_info').select('account_type, legal_name, business_name, business_registration_number').eq('host_id', host.id).maybeSingle()
      .then(({ data }) => { if (live && data) setV({ account_type: data.account_type || 'individual', legal_name: data.legal_name || '', business_name: data.business_name || '', business_registration_number: data.business_registration_number || '' }); }, () => {});
    return () => { live = false; };
  }, [host.id]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  async function save(e) {
    e.preventDefault();
    if (v.account_type === 'business' && !v.business_name.trim()) { setMsg('Add your company name.'); return; }
    setBusy(true); setMsg('');
    const payload = {
      account_type: v.account_type,
      legal_name: v.account_type === 'individual' ? (v.legal_name.trim() || null) : null,
      business_name: v.account_type === 'business' ? v.business_name.trim() : null,
      business_registration_number: v.account_type === 'business' ? (v.business_registration_number.trim() || null) : null,
    };
    const { error } = await supabase.from('host_account_info').upsert({ host_id: host.id, user_id: user.id, ...payload }, { onConflict: 'host_id' });
    setBusy(false);
    if (error) {
      const missing = /host_account_info|schema cache|does not exist|PGRST204|PGRST205/i.test(error.message || '');
      setMsg(missing ? 'Account information is not installed yet, so this was not saved. Your host page is unchanged. The team will switch it on with the next database update.' : `Not saved: ${error.message}`);
      return;
    }
    setMsg('Saved. Private: this never shows on your public page.');
  }
  return (
    <form className="form card" onSubmit={save}>
      <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Account information</h2>
      <p className="muted" style={{ margin: 0 }}>Private. Only you and the ZaNiheza team see this. It never shows on your public host page.</p>
      <div className="segmented" role="group" aria-label="Account type">
        {[['individual', 'Individual'], ['business', 'Business']].map(([k, label]) => (
          <button key={k} type="button" aria-pressed={v.account_type === k} className={v.account_type === k ? 'is-on' : ''} onClick={() => setV((x) => ({ ...x, account_type: k }))}>{label}</button>
        ))}
      </div>
      {v.account_type === 'individual' ? (
        <label>Legal name <span className="hint">(optional)</span><input value={v.legal_name} onChange={set('legal_name')} autoComplete="name" placeholder="As it appears on your ID" /></label>
      ) : (
        <div className="form-grid">
          <label>Company name<input value={v.business_name} onChange={set('business_name')} autoComplete="organization" placeholder="Your registered company" /></label>
          <label>Registered number<input value={v.business_registration_number} onChange={set('business_registration_number')} placeholder="Company registration number" /></label>
        </div>
      )}
      {msg && <p className={msg.startsWith('Saved') ? 'form-ok' : 'form-error'} role="status">{msg}</p>}
      <button className="btn btn--navy" disabled={busy}>{busy ? 'Saving…' : 'Save account information'}</button>
    </form>
  );
}


const maskAccount = (x) => { const v = String(x || '').replace(/\s/g, ''); return v.length > 4 ? `•••• ${v.slice(-4)}` : v ? '••••' : ''; };

function PayoutForm() {
  const { user, host } = useAuth();
  const [v, setV] = useState({ method: 'mobile_money', account_name: '', mobile_number: '', bank_name: '', account_number: '', country: 'Rwanda', currency: 'RWF' });
  const [savedAccount, setSavedAccount] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    supabase.from('host_payout_info').select('method, account_name, mobile_number, bank_name, account_number, country, currency').eq('host_id', host.id).maybeSingle()
      .then(({ data }) => {
        if (!live || !data) return;
        setSavedAccount(data.account_number || '');
        setV({ method: data.method || 'mobile_money', account_name: data.account_name || '', mobile_number: data.mobile_number || '', bank_name: data.bank_name || '', account_number: '', country: data.country || 'Rwanda', currency: data.currency || 'RWF' });
      }, () => {});
    return () => { live = false; };
  }, [host.id]);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  async function save(e) {
    e.preventDefault();
    if (!v.account_name.trim()) { setMsg('Add the account name, exactly as it appears on the account.'); return; }
    if (v.method === 'mobile_money' && !v.mobile_number.trim()) { setMsg('Add your mobile money number.'); return; }
    if (v.method === 'bank' && (!v.bank_name.trim() || !(v.account_number.trim() || savedAccount))) { setMsg('Add your bank name and account number.'); return; }
    setBusy(true); setMsg('');
    const payload = {
      method: v.method,
      account_name: v.account_name.trim(),
      mobile_number: v.method === 'mobile_money' ? v.mobile_number.trim() : null,
      bank_name: v.method === 'bank' ? v.bank_name.trim() : null,
      account_number: v.method === 'bank' ? (v.account_number.trim() || savedAccount) : null,
      country: v.country.trim() || null,
      currency: v.currency,
    };
    const { error } = await supabase.from('host_payout_info').upsert({ host_id: host.id, user_id: user.id, ...payload }, { onConflict: 'host_id' });
    setBusy(false);
    if (error) {
      const missing = /host_payout_info|schema cache|does not exist|PGRST204|PGRST205/i.test(error.message || '');
      setMsg(missing ? 'Payout details are not installed yet, so this was not saved. The team will switch it on with the next database update.' : `Not saved: ${error.message}`);
      return;
    }
    if (payload.account_number) { setSavedAccount(payload.account_number); setV((x) => ({ ...x, account_number: '' })); }
    setMsg('Saved. Private: payout details never show on your public page.');
  }
  return (
    <form className="form card" onSubmit={save}>
      <div className="an-section-head">
        <span className="an-section-head__icon" aria-hidden="true"><PictoPayout /></span>
        <span><h2 style={{ fontSize: '1.6rem', margin: 0 }}>Payout</h2><p>Where ZaNiheza sends your earnings.</p></span>
      </div>
      <p className="note" style={{ margin: 0 }}>We will finalize payout once Flutterwave is active. Your details are verified before your first cash out. Private: never public.</p>
      <div className="segmented" role="group" aria-label="Payout method">
        {[['mobile_money', 'Mobile Money'], ['bank', 'Bank']].map(([k, label]) => (
          <button key={k} type="button" aria-pressed={v.method === k} className={v.method === k ? 'is-on' : ''} onClick={() => setV((x) => ({ ...x, method: k }))}>{label}</button>
        ))}
      </div>
      <label>Account name<input value={v.account_name} onChange={set('account_name')} autoComplete="name" placeholder="Exactly as it appears on the account" /></label>
      {v.method === 'mobile_money' ? (
        <label>Mobile money number<input type="tel" inputMode="tel" value={v.mobile_number} onChange={set('mobile_number')} placeholder="+250 788 123 456" /></label>
      ) : (
        <div className="form-grid">
          <label>Bank name<input value={v.bank_name} onChange={set('bank_name')} placeholder="Your bank" /></label>
          <label>Account number<input value={v.account_number} onChange={set('account_number')} inputMode="numeric" autoComplete="off" placeholder={savedAccount ? `Saved ${maskAccount(savedAccount)} — type to replace` : 'Bank account number'} /></label>
        </div>
      )}
      <div className="form-grid">
        <label>Country<input value={v.country} onChange={set('country')} autoComplete="country-name" /></label>
        <label>Currency<select value={v.currency} onChange={set('currency')}>{['RWF', 'USD', 'EUR', 'GBP', 'KES', 'UGX', 'NGN'].map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      {msg && <p className={msg.startsWith('Saved') ? 'form-ok' : 'form-error'} role="status">{msg}</p>}
      <button className="btn btn--navy" disabled={busy}>{busy ? 'Saving…' : 'Save payout details'}</button>
    </form>
  );
}

function HostSettings() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('payout') ? 'payout' : 'page');
  const section = params.get('section') || '';
  // Old optimize links land on Today, where the checklist now lives.
  if (params.get('optimize')) return <Navigate to="/host" replace />;
  return (
    <div style={{ maxWidth: 820 }} className="stack">
      <div><h2 style={{ fontSize: '1.8rem', margin: 0 }}>Settings</h2><p className="muted" style={{ margin: '.25rem 0 0' }}>Your public host page, private account information, and payout details.</p></div>
      <div className="segmented" role="tablist" aria-label="Settings">
        {[['page', 'Host page'], ['account', 'Account information'], ['payout', 'Payout']].map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      {tab === 'page' ? (<>
        <HostProfileForm focusSection={section} />
      </>) : tab === 'account' ? <AccountInfoForm /> : <PayoutForm />}
      <Link className="btn btn--outline dash-wide-only" to="/me">Switch to traveling</Link>
    </div>
  );
}

// Who's coming: full names (never phone or email), with Remove until they've paid
function Joiners({ list, title, onChanged }) {
  const [err, setErr] = useState('');
  const n = list.reduce((x, b) => x + b.seats, 0);
  async function remove(id) {
    setErr('');
    try { await removeJoiner(id); onChanged(); } catch (x) { setErr(x.message); }
  }
  return (
    <details className="joiners">
      <summary>{title} ({n})</summary>
      <ul>
        {list.map((b) => (
          <li key={b.id}>
            <span>{b.full_name || b.first_name || 'Traveler'}{b.seats > 1 ? ` + ${b.seats - 1}` : ''} <span className="muted">· {{ going: 'going', requested: 'requested', confirmed: 'confirmed', paid: 'paid' }[b.status] || b.status}</span></span>
            <MessageButton userId={b.user_id} className="link-btn small" />
            {b.status !== 'paid' && <ConfirmButton question={`Remove ${(b.full_name || b.first_name || 'this person').split(' ')[0]}? They’ll see their place was cancelled.`} yes="Remove" no="Keep" onConfirm={() => remove(b.id)}>Remove</ConfirmButton>}
          </li>
        ))}
      </ul>
      {err && <p className="form-error" role="alert">{err}</p>}
      <p className="small muted" style={{ margin: 0 }}>Message people here on ZaNiheza. Phone numbers stay private.</p>
    </details>
  );
}

function HostEvents({ tick, go }) {
  const { host } = useAuth();
  const [t2, setT2] = useState(0);
  const [delErr, setDelErr] = useState('');
  const { data, loading } = useAsync(() => getHostEvents(host.id), [host.id, tick, t2]);
  // Who said "I'm in" to each event: full names and how many people (never phone or email)
  const joiners = useAsync(() => getAllHostBookings().catch(() => []), [host.id, tick, t2]);
  const groups = useAsync(() => getMyHostGroups(host.id).catch(() => []), [host.id, tick, t2]);
  const byEvent = {};
  (joiners.data || []).filter((b) => b.kind === 'event' && b.event_id).forEach((b) => { (byEvent[b.event_id] ||= []).push(b); });
  if (loading && !data) return <Loading />;
  const label = { approved: 'Live', pending: 'Waiting for review', draft: 'Draft', cancelled: 'Cancelled', rejected: 'Not approved' };
  async function cancel(id) {
    await cancelEvent(id);
    setT2((x) => x + 1);
  }
  async function remove(id) {
    setDelErr('');
    try { await deleteMyEvent(id); setT2((x) => x + 1); } catch (x) { setDelErr(x.message); }
  }
  return (
    <div className="stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: '1.6rem', margin: 0 }}>My events</h2>
        <button type="button" className="btn btn--amber btn--small" onClick={() => go('create-event')}>+ Create an event</button>
      </div>
      {!data?.length ? <div className="empty"><strong>No events yet</strong>Create a coffee morning, a hike or a night out. Free or paid, public or link-only.</div> : (
        <ul className="data-list data-list--thumbs">
          {data.map((e) => (
            <li key={e.id}>
              <span className="row-thumb">{e.cover_image ? <img src={e.cover_image} alt="" loading="lazy" /> : <span aria-hidden="true">{(e.title || '?')[0]}</span>}</span>
              <span>
                <strong>{e.title}</strong><br />
                <span className="small">{formatDate(e.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}, {formatTime(e.starts_at)} · {Number(e.price) > 0 ? formatPrice(e.price, e.currency) : 'Free'} · {e.visibility === 'link' ? 'Link only' : 'Public'} · {e.going_count} going</span>
                {byEvent[e.id]?.length > 0 && <Joiners list={byEvent[e.id]} title="Who’s in" onChanged={() => setT2((x) => x + 1)} />}
              </span>
              <span className="row-actions">
                <span className={`status-pill ${e.status === 'approved' ? 'status-pill--live' : ''}`}>{label[e.status] || e.status}</span>
                <Link className="btn btn--outline btn--small" to={`/events/${e.slug}${e.visibility === 'link' ? `?invite=${e.link_token}` : ''}`}>{e.status === 'approved' ? 'View' : 'Preview'}</Link>
                {e.status === 'approved' && <CopyLink url={inviteUrl(e)} label={e.visibility === 'link' ? 'Copy invite' : 'Copy link'} />}
                {e.status === 'approved' && new Date(e.starts_at) > new Date() && <ConfirmButton question="Cancel this event? Everyone who joined sees it’s cancelled." yes="Cancel event" no="Keep it" onConfirm={() => cancel(e.id)}>Cancel</ConfirmButton>}
                {['cancelled', 'draft', 'pending', 'rejected'].includes(e.status) && <ConfirmButton question="Delete this event? It disappears from your list for good." yes="Delete" no="Keep it" onConfirm={() => remove(e.id)}>Delete</ConfirmButton>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {delErr && <p className="form-error" role="alert">{delErr}</p>}
      {(groups.data || []).length > 0 && (
        <section className="stack" style={{ marginTop: '1rem' }}>
          <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Groups you’re leading</h2>
          <ul className="data-list">
            {groups.data.map((g) => {
              const who = (joiners.data || []).filter((b) => b.kind === 'go_together' && (b.event_host_id ? b.event_host_id === g.id : b.event_id === g.event_id));
              const past = g.event?.starts_at && new Date(g.event.starts_at) < new Date();
              return (
                <li key={g.id}>
                  <span>
                    <strong>{g.event ? <Link to={`/events/${g.event.slug}`}>{g.event.title}</Link> : 'Event'}</strong><br />
                    <span className="small">{g.event ? `${formatDate(g.event.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}, ${formatTime(g.event.starts_at)} · ` : ''}{Number(g.price) > 0 ? `${formatPrice(g.price, g.currency)} per person` : 'Free'} · {who.reduce((n, b) => n + b.seats, 0)} of {g.max_group} places · meet at {g.meeting_point}</span>
                    {who.length > 0 && <Joiners list={who} title="Who’s coming" onChanged={() => setT2((x) => x + 1)} />}
                  </span>
                  <span className="row-actions">
                    <span className={`status-pill ${g.status === 'active' ? 'status-pill--live' : ''}`}>{{ active: 'Live', pending: 'Waiting for price approval', cancelled: 'Stopped' }[g.status] || g.status}</span>
                    {g.status !== 'cancelled' && !past && <ConfirmButton question="Stop this group?" yes="Stop group" no="Keep it" onConfirm={async () => { await stopGroup(g.id); setT2((x) => x + 1); }}>Stop</ConfirmButton>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function RatesForm() {
  const { host } = useAuth();
  const current = useAsync(() => getHostRates(host.id), [host.id]);
  const [v, setV] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (current.loading) return <Loading />;
  const r = current.data || {};
  const val = v || {
    hourly: r.hourly ?? '', half_day: r.half_day ?? '', full_day: r.full_day ?? '', currency: r.currency || 'USD',
    max_people: r.max_people || 6, notice_hours: r.notice_hours || 24, free_days: r.free_days || '', what_we_can_do: r.what_we_can_do || '', active: r.active ?? true,
  };
  const set = (k) => (e) => setV({ ...val, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const num = (x) => (x === '' || x === null ? null : Math.max(0, Number(x)));
  async function save(e) {
    e.preventDefault();
    if (num(val.hourly) === null && num(val.half_day) === null && num(val.full_day) === null) { setMsg('Set at least one rate.'); return; }
    setBusy(true); setMsg('');
    try {
      await saveHostRates(host.id, { ...val, hourly: num(val.hourly), half_day: num(val.half_day), full_day: num(val.full_day), max_people: Math.min(15, Math.max(1, Number(val.max_people) || 6)), notice_hours: Math.max(1, Number(val.notice_hours) || 24) });
      setMsg('Saved. New prices go to ZaNiheza for a quick review.');
      current.reload?.();
    } catch (err) { setMsg(`Not saved: ${err.message}`); }
    setBusy(false);
  }
  const status = { approved: 'Live on your page', pending: 'Waiting for review', paused: 'Paused by ZaNiheza', draft: 'Draft' }[r.status];
  return (
    <form className="form card" onSubmit={save} style={{ maxWidth: 820 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'baseline' }}>
        <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Book me</h2>
        {status && <span className={`status-pill ${r.status === 'approved' ? 'status-pill--live' : ''}`}>{status}</span>}
      </div>
      <p className="muted" style={{ margin: 0 }}>Travelers book you privately for a plan of their own: a city day, a market trip, a hike. Leave a rate empty if you don’t offer it.</p>
      <div className="rate-grid">
        <label>Per hour<input type="number" min="0" value={val.hourly} onChange={set('hourly')} placeholder="e.g. 10" /></label>
        <label>Half day (4 hours)<input type="number" min="0" value={val.half_day} onChange={set('half_day')} placeholder="e.g. 30" /></label>
        <label>Full day (8 hours)<input type="number" min="0" value={val.full_day} onChange={set('full_day')} placeholder="e.g. 55" /></label>
      </div>
      <div className="form-grid">
        <label>Currency<select value={val.currency} onChange={set('currency')}>{['USD', 'RWF', 'EUR', 'GBP'].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Group size (max people)<input type="number" min="1" max="15" value={val.max_people} onChange={set('max_people')} /></label>
        <label>Notice needed (hours)<input type="number" min="1" value={val.notice_hours} onChange={set('notice_hours')} /></label>
        <label>Days you’re free<input value={val.free_days} onChange={set('free_days')} placeholder="e.g. Saturdays, weekday evenings" /></label>
        <label className="span-2">What you can do with travelers<textarea value={val.what_we_can_do} onChange={set('what_we_can_do')} placeholder="Show them the city, go to the market, hike Mount Kigali…" /></label>
      </div>
      <label className="check"><input type="checkbox" checked={val.active} onChange={set('active')} /> Taking bookings now</label>
      {msg && <p className={msg.startsWith('Saved') ? 'form-ok' : 'form-error'} role="status">{msg}</p>}
      <button className="btn btn--amber" disabled={busy}>{busy ? 'Saving…' : 'Save my rates'}</button>
    </form>
  );
}

function HostBookings() {
  const { data, loading, error } = useAsync(getAllHostBookings, []);
  if (loading) return <Loading />;
  if (error) return <p className="note">Bookings will show here once the update is installed. ({error.message})</p>;
  if (!data?.length) return <div className="empty"><strong>No bookings yet</strong>When travelers book your Trips, events or time, you’ll see their first names here.</div>;
  const st = { requested: 'Requested', confirmed: 'Confirmed', going: 'Going', paid: 'Paid', refunded: 'Refunded' };
  const kind = { trip: 'Trip', event: 'Event', host_time: 'Book me', go_together: 'Your group' };
  return (
    <ul className="data-list">
      {data.map((b) => (
        <li key={b.id}>
          <span><strong>{b.full_name || b.first_name || 'Traveler'}</strong>, {b.seats} {b.seats > 1 ? 'people' : 'person'}<br /><span className="small">{kind[b.kind]}: {b.title}{b.hours ? ` (${b.hours} h)` : ''}, {formatDate(b.happens_at, { weekday: 'short', day: 'numeric', month: 'short' })}</span></span>
          <span className="row-actions"><MessageButton userId={b.user_id} /><span className={`status-pill ${b.status === 'paid' || b.status === 'going' ? 'status-pill--live' : ''}`}>{st[b.status] || b.status}</span></span>
        </li>
      ))}
    </ul>
  );
}

function HostReviews() {
  const { host } = useAuth();
  const { data, loading } = useAsync(() => getReviews({ hostId: host.id }), [host.id]);
  if (loading) return <Loading />;
  if (!data?.length) return <div className="empty"><strong>No reviews yet</strong>Only travelers who went on your Trip can review you, after the Trip.</div>;
  return <div className="stack">{data.map((r) => <ReviewCard key={r.id} review={r} />)}</div>;
}

export default function HostApply() {
  const { user, host, profile, loading } = useAuth();
  // The screen lives in the address (?tab=create), so the bottom menu and the back button work
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const setTab = (k) => setParams(k && k !== 'overview' ? { tab: k } : {});
  const [tick, setTick] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const conversations = useAsync(() => (user ? getConversations().catch(() => []) : Promise.resolve([])), [user?.id]);
  useEffect(() => { if (host) setMode('hosting'); }, [host]);
  useEffect(() => { if (tab === 'create') setCreateOpen(true); }, [tab]);
  useEffect(() => {
    if (!user || !host || tab !== 'overview') return;
    try {
      // New hosts land on Today, where the Finish checklist shows progress.
      if (localStorage.getItem('zn_host_optimize_pending') === user.id) {
        localStorage.removeItem('zn_host_optimize_pending');
      }
    } catch { /* private mode */ }
  }, [user, host, tab, setParams]);
  if (loading) return <div className="container section"><Loading /></div>;

  // Not a host yet: the application page
  // New members choose traveler or host in onboarding first
  if (user && !host && !profile?.profile_done) return <Navigate to="/me?as=host&resume=verification" replace />;
  // Not signed in: the Become a host page is zaniheza.com/hosts
  if (!user) return <Navigate to="/hosts" replace />;
  if (!user || !host) {
    return (
      <>
        <Seo title="Apply to host" noindex />
        <section className="page-head">
          <div className="container dash-head">
            <div>
              <span className="kicker">In Rwanda for now</span>
              <h1>{user ? 'Apply to host' : 'Host a Trip'}</h1>
              <p>Show travelers your town. Create your host profile, get verified online, then add your own Trips.</p>
            </div>
            {user && <Link className="btn btn--outline" to="/me">Back to traveler dashboard</Link>}
          </div>
        </section>
        <section className="section">
          <div className="container detail">
            <div className="stack">
              {!user ? <div className="card"><h2 style={{ fontSize: '1.6rem' }}>First, join free</h2><AuthPanel next="/host" /></div> : <HostProfileForm />}
            </div>
            <aside className="card">
              <h2 style={{ fontSize: '1.4rem' }}>How hosting works</h2>
              <HostSteps />
              <HostRule />
            </aside>
          </div>
        </section>
      </>
    );
  }

  const go = (k) => { setTab(k); window.scrollTo(0, 0); };
  const from = [host.home_city, host.home_country].filter(Boolean).join(', ');
  const items = [
    { key: 'create', label: '+ Create', icon: <IconCalendar />, accent: true },
    { key: 'overview', label: 'Today', icon: <IconHome /> },
    { key: 'offerings', label: 'Offerings', icon: <PictoOfferings /> },
    { key: 'bookings', label: 'Bookings', icon: <IconUsers /> },
    { key: 'stats', label: 'Stats', icon: <PictoStats /> },
    { key: 'reviews', label: 'Reviews', icon: <PictoReviews /> },
    { key: 'verification', label: 'Verification', icon: <PictoVerification /> },
    { key: 'settings', label: 'Settings', icon: <IconUser /> },
  ];
  // Phones: Today, Create, Bookings, Feed and Menu sit in the bottom menu; Menu lists the rest
  const menuItems = [
    { key: 'create', label: '+ Create', icon: <PictoOfferings />, onClick: () => setCreateOpen(true) },
    { key: 'offerings', label: 'Offerings', icon: <PictoOfferings /> },
    { key: 'stats', label: 'Stats', icon: <PictoStats /> },
    { key: 'reviews', label: 'Reviews', icon: <PictoReviews /> },
    { key: 'verification', label: 'Verification', icon: <PictoVerification /> },
    { key: 'settings', label: 'Settings', icon: <IconUser /> },
    ...((conversations.data || []).length ? [{ key: 'messages', label: 'Messages', icon: <IconUsers />, to: '/messages' }] : []),
    { key: 'notifications', label: 'Notifications', icon: <PictoBell />, to: '/notifications' },
    { key: 'followers', label: 'Followers', icon: <IconUsers />, to: '/me?tab=followers' },
    host.slug && host.status === 'approved' && { key: 'page', label: 'See my public page', icon: <IconUser />, to: `/hosts/${host.slug}` },
  ].filter(Boolean);
  const fromMenu = ['offerings', 'stats', 'reviews', 'verification', 'settings', 'profile'];
  const backTo = (k) => (['trips', 'events', 'rates', 'create-trip', 'create-event'].includes(k) ? 'offerings' : fromMenu.includes(k) ? 'menu' : null);
  const sel = ['create-trip', 'create-event', 'trips', 'events', 'rates', 'create'].includes(tab) ? 'offerings' : tab === 'profile' ? 'settings' : tab;
  return (
    <>
      <Seo title="Host dashboard" noindex />
      <DashLayout role="host" kicker="Host dashboard" subtitle={`${host.status === 'waitlist' ? 'Waitlist for' : 'Hosting in'} ${hostPlace(host) || 'Rwanda'}${from ? `, from ${from}` : ''}`} items={items} current={sel} onSelect={(k) => (k === 'create' ? setCreateOpen(true) : setTab(k))}
        menuKey="menu" menuItems={menuItems} backTo={() => backTo(tab)}
        switchTo={{ to: '/me', label: 'Switch to traveling' }}>
        {tab === 'overview' && <HostOverview go={go} />}
        {(tab === 'create' || tab === 'offerings') && <OfferingsHub go={go} tick={tick} />}
        {tab === 'create-trip' && (
          <div className="detail">
            <div className="stack">
              {host.status === 'approved' ? <AddTrip onAdded={() => setTick((t) => t + 1)} /> : <div className="note"><strong>Trips open once you’re verified.</strong> Meanwhile you can save event drafts and set your Book-me rates.</div>}
            </div>
            <aside><MyTrips tick={tick} compact /></aside>
          </div>
        )}
        {tab === 'create-event' && (
          <div style={{ maxWidth: 820 }}>
            <EventForm poster={{ posted_by: 'host', host_id: host.id }} verified={host.status === 'approved'} defaultTown={host.town} maxCapacity={60} onCreated={() => setTick((t) => t + 1)} />
          </div>
        )}
        {tab === 'trips' && (
          <div className="stack" style={{ maxWidth: 820 }}>
            <MyTrips tick={tick} onCreate={host.status === 'approved' ? () => go('create-trip') : null} />
          </div>
        )}
        {tab === 'events' && <HostEvents tick={tick} go={go} />}
        {tab === 'rates' && <RatesForm />}
        {tab === 'verification' && <Verification go={go} />}
        {tab === 'bookings' && <HostBookings />}
        {tab === 'stats' && <HostStats />}
        {tab === 'reviews' && <HostReviews />}
        {(tab === 'settings' || tab === 'profile') && <HostSettings />}
      </DashLayout>
      {createOpen && <CreateSheet go={go} onClose={() => { setCreateOpen(false); if (tab === 'create') setTab('offerings'); }} />}
    </>
  );
}
