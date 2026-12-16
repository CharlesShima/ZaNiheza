import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import PhotoField from '../components/PhotoField';
import GalleryField from '../components/GalleryField';
import DashLayout from '../components/DashLayout';
import { FollowersList, FollowingList } from '../components/Followers';
import Onboarding from './Onboarding';
import { IconFeed, IconHome, IconPlane, IconSparkle, IconTicket, IconUser, IconUsers } from '../components/Icons';
import { Avatar, Loading, Pick, TripCard } from '../components/Common';
import AvatarPicker from '../components/AvatarPicker';
import AvatarSetup from '../components/AvatarSetup';
import LanguagePick from '../components/LanguagePick';
import { useAuth } from '../lib/auth';
import { hostResumeState } from '../lib/hostResume';
import { setMode } from '../lib/mode';
import { friendlyError, normalizePhone, phoneLooksRight } from '../lib/phone';
import { supabase, uploadImage } from '../lib/supabase';
import { useAsync } from '../lib/useAsync';
import { cancelMyBooking, getAiMatches, getChatLink, getFollowCounts, getHosts, getMyBookings, getMyReviews, getTrips, getConversations, getUnreadCount, getUnreadMessages, requestAiMatches } from '../lib/api';
import { bestTripMatches } from '../lib/match';
import { hostPlace } from '../lib/rwanda';
import { INTERESTS, LANGUAGES, TOWNS, TRAVEL_STYLES } from '../lib/content';
import { formatDate, formatPrice } from '../lib/format';

export function ProfileForm({ onSaved }) {
  const { profile, user, refresh } = useAuth();
  const [v, setV] = useState(() => ({
    full_name: profile?.full_name || '', avatar_url: profile?.avatar_url || '', avatar_illustration: profile?.avatar_illustration || '', home_city: profile?.home_city || '',
    country: profile?.country || '', languages: profile?.languages || [], interests: profile?.interests || [],
    towns: profile?.towns || [], travel_style: profile?.travel_style || '', rwanda_from: profile?.rwanda_from || '',
    rwanda_to: profile?.rwanda_to || '', is_public: profile?.is_public ?? true, buddy_matching: profile?.buddy_matching ?? false, share_trips: profile?.share_trips ?? false,
    phone: profile?.phone || '', cover_url: profile?.cover_url || '', tagline: profile?.tagline || '', list_public: profile?.list_public ?? false,
  }));
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  const ev = (k) => (e) => set(k)(e.target.type === 'checkbox' ? e.target.checked : e.target.value);

  async function save(e) {
    e.preventDefault();
    if (!v.full_name.trim()) { setMsg('Please add your name.'); return; }
    const phone = normalizePhone(v.phone);
    if (phone && !phoneLooksRight(phone)) { setMsg('That phone number doesn’t look right. Include the country code, e.g. +250 788 123 456.'); return; }
    if (busy) return;
    setBusy(true); setMsg('');
    const { error } = await supabase.from('profiles').update({
      ...v, avatar_illustration: v.avatar_url ? null : (v.avatar_illustration || null),
      cover_url: v.cover_url || null, tagline: v.tagline.trim() || null, phone: phone || null, rwanda_from: v.rwanda_from || null, rwanda_to: v.rwanda_to || null, profile_done: true,
    }).eq('id', user.id);
    setBusy(false);
    if (error) { setMsg(friendlyError(error)); return; }
    await refresh();
    setMsg('Saved.');
    onSaved?.();
  }

  return (
    <form className="form card" onSubmit={save}>
      <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Your profile</h2>
      <p className="muted" style={{ margin: 0 }}>7 quick questions. We use them to match you with Trips and travel buddies.</p>
      <div className="form-grid">
        <PhotoField label="1. Your photo (recommended)" value={v.avatar_url} onChange={set('avatar_url')} userId={user.id} />
        <PhotoField label="2. Cover photo for your page (recommended)" value={v.cover_url} onChange={set('cover_url')} userId={user.id} round={false} kind="cover" />
        {!v.avatar_url && (
          <details className="avatar-fallback">
            <summary>Prefer not to show a photo?</summary>
            <p className="small muted">Your real photo comes first. People meet you in person, and photo profiles show first in People. If you would rather not show a photo, pick an illustrated avatar instead.</p>
            <AvatarPicker value={v.avatar_illustration} onChange={set('avatar_illustration')} interests={v.interests} />
          </details>
        )}
        <div className="span-2"><AvatarSetup compact /></div>
        <div className="span-2"><LinkUpOptIn /></div>
        <label>3. Your name<input value={v.full_name} onChange={ev('full_name')} autoComplete="name" required /></label>
        <label>Phone (WhatsApp) <span className="hint">(optional, private)</span><input type="tel" inputMode="tel" autoComplete="tel" value={v.phone} placeholder="+250 788 123 456" onChange={ev('phone')} onBlur={() => set('phone')(normalizePhone(v.phone))} /></label>
        <label className="span-2">One line about you <span className="hint">(optional, up to 120 characters)</span><input maxLength={120} value={v.tagline} onChange={ev('tagline')} placeholder="e.g. Here for the music, the markets and every street-food stall" /></label>
        <label>Home city<input value={v.home_city} onChange={ev('home_city')} autoComplete="address-level2" /></label>
        <label>Country<input value={v.country} onChange={ev('country')} autoComplete="country-name" /></label>
      </div>
      <LanguagePick legend="4. Languages you speak" value={v.languages} onChange={set('languages')} />
      <Pick legend="5. What you love" options={INTERESTS} value={v.interests} onChange={set('interests')} />
      <Pick legend="6. Towns you’d love to see" options={TOWNS} value={v.towns} onChange={set('towns')} />
      <label>7. Travel style
        <select value={v.travel_style} onChange={ev('travel_style')}>
          <option value="">Choose one</option>
          {TRAVEL_STYLES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label className="check"><input type="checkbox" checked={v.is_public} onChange={ev('is_public')} /> Show my profile in People (first name, photo, city, interests, followers)</label>
      <label className="check"><input type="checkbox" checked={v.buddy_matching} onChange={ev('buddy_matching')} /> Match me with a travel buddy for solo trips</label>
      <label className="check"><input type="checkbox" checked={v.share_trips} onChange={ev('share_trips')} /> Show the Trips I’ve booked on my public page, so others can join me</label>
      <label className="check"><input type="checkbox" checked={v.list_public} onChange={ev('list_public')} /> Show My List (the events I saved) on my public page</label>
      {msg && <p className={msg === 'Saved.' ? 'form-ok' : 'form-error'} role="status">{msg}</p>}
      <button className="btn btn--navy" disabled={busy}>{busy ? 'Saving…' : 'Save my profile'}</button>
    </form>
  );
}

// Link Up opt-in lives in Optimize My Profile: turn it on once and it
// stays on (saved to linkup_settings + this device) until turned off.
function LinkUpOptIn() {
  const { user, profile } = useAuth();
  const [on, setOn] = useState(() => localStorage.getItem('zn-linkup-optin') === '1');
  useEffect(() => {
    if (!user) return;
    supabase.from('linkup_settings').select('opted_in,paused').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => { if (data) { const v = Boolean(data.opted_in && !data.paused); setOn(v); localStorage.setItem('zn-linkup-optin', v ? '1' : '0'); } });
  }, [user]);
  async function toggle() {
    const next = !on; setOn(next); localStorage.setItem('zn-linkup-optin', next ? '1' : '0');
    if (user) await supabase.from('linkup_settings').upsert({ user_id: user.id, opted_in: next, auto_city_visible: next, city: profile?.home_city || localStorage.getItem('zn-linkup-city') || null, paused: !next });
  }
  return (
    <div className="linkup-optin-profile">
      <div><strong>I am open to Link Up</strong><p className="small muted" style={{ margin: '.2rem 0 0' }}>{on ? 'On. You stay open in Link Up until you turn this off.' : 'Off. Turn it on once and it stays on.'}</p></div>
      <button type="button" className={`linkup-switch ${on ? 'is-on' : ''}`} aria-pressed={on} aria-label="I am open to Link Up" onClick={toggle}><span /></button>
    </div>
  );
}

function ReviewForm({ booking, onDone }) {
  const { user, profile } = useAuth();
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function addPhotos(e) {
    const files = [...(e.target.files || [])].slice(0, 4 - photos.length);
    setBusy(true);
    try { for (const f of files) { const url = await uploadImage(f, `members/${user.id}`); setPhotos((p) => [...p, url]); } }
    catch (x) { setErr(x.message); } finally { setBusy(false); e.target.value = ''; }
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    const { error } = await supabase.from('reviews').insert({
      trip_id: booking.trip.id, user_id: user.id, rating, body, photos,
      reviewer_name: (profile?.full_name || '').split(' ')[0] || 'Member',
    });
    setBusy(false);
    if (error) setErr(`Not saved: ${error.message}`); else onDone();
  }
  return (
    <form className="form" onSubmit={submit} style={{ marginTop: '1rem' }}>
      <fieldset>
        <legend>Your rating</legend>
        <div className="pick">{[5, 4, 3, 2, 1].map((n) => <label key={n}><input type="radio" name={`r-${booking.id}`} checked={rating === n} onChange={() => setRating(n)} />{'★'.repeat(n)}</label>)}</div>
      </fieldset>
      <label>What was it like?<textarea value={body} onChange={(e) => setBody(e.target.value)} /></label>
      <div className="review-photos">{photos.map((p) => <img key={p} src={p} alt="" />)}</div>
      {photos.length < 4 && (
        <label className="btn btn--outline btn--small" style={{ display: 'inline-flex', justifySelf: 'start' }}>
          {busy ? 'Uploading…' : 'Add photos from the Trip'}<input type="file" accept="image/*" multiple hidden onChange={addPhotos} />
        </label>
      )}
      {err && <p className="form-error">{err}</p>}
      <button className="btn btn--navy" disabled={busy}>Publish my review</button>
    </form>
  );
}

const BOOKING_STATUS = {
  requested: 'Request sent', confirmed: 'Confirmed: awaiting payment', going: 'You’re in', paid: 'Paid',
  pending: 'Awaiting payment', refunded: 'Refunded',
};
function bookingTitle(b) {
  if (b.kind === 'event') return { title: b.event?.title || 'Event', href: b.event ? `/events/${b.event.slug}` : null, when: b.event?.starts_at, where: b.event?.place || b.event?.town };
  if (b.kind === 'go_together') return { title: `${b.event?.title || 'Event'}, with ${b.host?.name || 'a host'}`, href: b.event ? `/events/${b.event.slug}` : null, when: b.event?.starts_at, where: b.event?.place || b.event?.town };
  if (b.kind === 'host_time') return { title: `Book ${b.host?.name || 'a host'}${b.hours ? `, ${b.hours} h` : ''}`, href: b.host ? `/hosts/${b.host.slug}` : null, when: b.starts_at, where: '' };
  return { title: b.trip?.title || 'Trip', href: b.trip ? `/trips/${b.trip.slug}` : null, when: b.trip?.starts_at, where: b.trip?.town };
}

function Bookings() {
  const { user } = useAuth();
  const [tick, setTick] = useState(0);
  const bookings = useAsync(() => getMyBookings(user.id), [user.id, tick]);
  const reviewed = useAsync(() => getMyReviews(user.id), [user.id, tick]);
  const [chats, setChats] = useState({});
  const [reviewing, setReviewing] = useState(null);

  useEffect(() => {
    (bookings.data || []).filter((b) => b.status === 'paid' && b.trip_id).forEach(async (b) => {
      const row = await getChatLink(b.trip_id).catch(() => null);
      setChats((c) => ({ ...c, [b.trip_id]: row?.chat_link || null }));
    });
  }, [bookings.data]);

  async function cancel(id) {
    await cancelMyBooking(id).catch(() => {});
    setTick((t) => t + 1);
  }

  if (bookings.loading) return <Loading />;
  const list = (bookings.data || []).filter((b) => b.status !== 'cancelled');
  if (!list.length) return <div className="empty"><strong>No bookings yet</strong><Link to="/trips">Browse Trips</Link> or see what’s on in the <Link to="/feed">Feed</Link>.</div>;
  const done = new Set((reviewed.data || []).map((r) => r.trip_id));

  return (
    <div className="stack">
      {list.map((b) => {
        const t = bookingTitle(b);
        const past = t.when && new Date(t.when) < new Date();
        const live = b.status === 'paid' || b.status === 'going';
        return (
          <article key={b.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <h3 style={{ margin: 0 }}>{t.href ? <Link to={t.href}>{t.title}</Link> : t.title}</h3>
                <span className="small">{[t.where, formatDate(t.when)].filter(Boolean).join(', ')}. {b.seats} {b.kind === 'trip' ? `seat${b.seats > 1 ? 's' : ''}` : `${b.seats > 1 ? 'people' : 'person'}`}{b.amount_total ? `, ${formatPrice(b.amount_total, b.currency)}` : ''}</span>
              </div>
              <span className={`status-pill ${live ? 'status-pill--live' : ''}`}>{BOOKING_STATUS[b.status] || b.status}</span>
            </div>
            {(b.status === 'requested' || b.status === 'confirmed') && (
              <p className="small" style={{ margin: '.75rem 0 0' }}>We’ll confirm your place and send you how to pay. <button type="button" className="link-btn small" onClick={() => cancel(b.id)}>Cancel request</button></p>
            )}
            {b.status === 'going' && !past && (
              <p className="small" style={{ margin: '.75rem 0 0' }}>See you there. <button type="button" className="link-btn small" onClick={() => cancel(b.id)}>I can’t make it</button></p>
            )}
            {b.kind === 'trip' && b.status === 'paid' && !past && (
              <p style={{ margin: '.75rem 0 0' }}>{chats[b.trip_id] ? <a className="btn btn--navy btn--small" href={chats[b.trip_id]} target="_blank" rel="noreferrer">Open your Trip chat</a> : <span className="small">Your Trip chat link appears here soon.</span>}</p>
            )}
            {b.kind === 'trip' && b.status === 'paid' && past && !done.has(b.trip_id) && (
              reviewing === b.id ? <ReviewForm booking={b} onDone={() => { setReviewing(null); setTick((x) => x + 1); }} />
                : <button className="btn btn--amber btn--small" style={{ marginTop: '.75rem' }} onClick={() => setReviewing(b.id)}>Review your host</button>
            )}
            {b.kind === 'trip' && done.has(b.trip_id) && <p className="small" style={{ margin: '.75rem 0 0' }}>Thanks for your review.</p>}
          </article>
        );
      })}
    </div>
  );
}

const PROFILE_PARTS = [
  ['full_name', 'name'], ['avatar_url', 'photo'], ['home_city', 'home city'], ['languages', 'languages'],
  ['interests', 'interests'], ['towns', 'towns'], ['travel_style', 'travel style'], ['rwanda_from', 'dates in Rwanda'],
];
const filled = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));

// Dashboard hub: profile card on top, then five collapsible sections.
// "Become a host in Rwanda" is gone on purpose — the switch to hosting lives
// in the dashboard header. Every other menu item maps to exactly one section.
const GOING_TO_COUNTRIES = ['Rwanda', 'Kenya', 'Ghana', 'Nigeria', 'South Africa', 'Ivory Coast', 'Morocco'];
const GOING_TO_KEY = 'zn-going-to-v1';
function readGoingTo() {
  try { const v = JSON.parse(localStorage.getItem(GOING_TO_KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
const DASH_SECTIONS_KEY = 'zn-dash-sections-v1';
function readDashSections() {
  try { const v = JSON.parse(localStorage.getItem(DASH_SECTIONS_KEY) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; }
}

function DashRow({ title, sub, badge, to, onClick }) {
  const inner = (
    <>
      <span className="dash-item__text"><b>{title}</b>{sub && <span>{sub}</span>}</span>
      {badge ? <span className="dash-badge">{badge}</span> : null}
      <span className="dash-item__chev" aria-hidden="true">›</span>
    </>
  );
  if (to) return <Link to={to} className="dash-item">{inner}</Link>;
  return <button type="button" className="dash-item" onClick={onClick}>{inner}</button>;
}

function DashSection({ icon, title, badge, open, onToggle, children }) {
  return (
    <section className={`dash-sec${open ? ' is-open' : ''}`}>
      <button type="button" className="dash-sec__head" aria-expanded={open} onClick={onToggle}>
        <span className="dash-sec__icon">{icon}</span>
        <span className="dash-sec__title">{title}</span>
        {badge ? <span className="dash-badge">{badge}</span> : null}
        <span className="dash-sec__chev" aria-hidden="true">›</span>
      </button>
      {open && <div className="dash-sec__body">{children}</div>}
    </section>
  );
}

// Going To: an optional destination + dates picker inside Upcoming trips.
// Stored on this device only (localStorage) — there is no profile field for it
// yet, so it does not feed the matcher. Picking nothing is always fine.
function GoingTo() {
  const [sel, setSel] = useState(readGoingTo);
  const save = (next) => { setSel(next); try { localStorage.setItem(GOING_TO_KEY, JSON.stringify(next)); } catch { /* private mode */ } };
  const pick = (country) => save(sel.country === country ? { ...sel, country: null } : { ...sel, country });
  const setDates = (from, to) => save({ ...sel, from, to });
  return (
    <div className="goingto">
      <h3 style={{ margin: '0 0 .25rem' }}>Going To <span className="hint">(optional — pick a destination)</span></h3>
      <div className="goingto__chips">
        {GOING_TO_COUNTRIES.map((c) => (
          <button key={c} type="button" aria-pressed={sel.country === c} className={sel.country === c ? 'is-on' : ''} onClick={() => pick(c)}>{c}</button>
        ))}
      </div>
      <div className="goingto__dates">
        <label>From<input type="date" value={sel.from || ''} onChange={(e) => setDates(e.target.value, sel.to || '')} /></label>
        <label>To<input type="date" value={sel.to || ''} min={sel.from || undefined} onChange={(e) => setDates(sel.from || '', e.target.value)} /></label>
      </div>
      {sel.country === 'Rwanda' && <p className="small" style={{ margin: '.4rem 0 0' }}>Rwanda · local hosts available</p>}
      {sel.country && sel.country !== 'Rwanda' && <p className="small" style={{ margin: '.4rem 0 0' }}>Hosts coming soon — for now, local hosts are in Rwanda.</p>}
      <p className="small muted" style={{ margin: '.4rem 0 0' }}>Pick nothing and your dashboard is still complete — this only helps us match you with local hosts and travelers there.</p>
    </div>
  );
}

function ProfileCard({ go }) {
  const { profile, host } = useAuth();
  const missing = PROFILE_PARTS.filter(([k]) => !filled(profile?.[k])).map(([, l]) => l);
  const pct = Math.round(((PROFILE_PARTS.length - missing.length) / PROFILE_PARTS.length) * 100);
  return (
    <div className="card">
      <h2 style={{ fontSize: '1.3rem' }}>Your profile</h2>
      <div style={{ display: 'flex', gap: '.7rem', alignItems: 'center', margin: '.6rem 0' }}>
        {profile?.avatar_url ? (
          <img src={profile.avatar_url} alt="" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' }} />
        ) : (
          <span style={{ width: 48, height: 48, borderRadius: '50%', background: '#032F60', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: '1.2rem' }}>{(profile?.full_name || '?').trim().charAt(0).toUpperCase()}</span>
        )}
        <div style={{ minWidth: 0 }}>
          <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile?.full_name || 'Your name'}</strong>
          <span className="small muted">{[profile?.home_city, profile?.country].filter(Boolean).join(', ') || 'Add your home city'}</span>
        </div>
      </div>
      {(profile?.interests || []).length > 0 ? (
        <div className="chips" style={{ margin: '0 0 .6rem' }}>{profile.interests.slice(0, 4).map((x) => <span key={x} className="chip">{x}</span>)}</div>
      ) : (
        <p className="small muted" style={{ margin: '0 0 .6rem' }}>No interests picked yet.</p>
      )}
      <div className="progress" aria-label={`Profile ${pct}% complete`}><i style={{ width: `${pct}%` }} /></div>
      <p className="small" style={{ margin: '.6rem 0' }}>{pct === 100 ? 'Complete — this is what people see on your page.' : `${pct}% complete. People see your page as it is — add the missing pieces so it shows who you are.`}</p>
      {pct < 100 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '.4rem', margin: '.4rem 0 .6rem' }}>
          {missing.slice(0, 4).map((label) => (
            <button key={label} type="button" className="btn btn--outline btn--small" style={{ justifyContent: 'flex-start' }} onClick={() => go('profile')}>+ Add your {label}</button>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn btn--outline btn--small" onClick={() => go('profile')}>Optimize My Profile</button>
        {host?.slug ? <Link className="btn btn--text btn--small" to={`/hosts/${host.slug}`}>See my host page</Link> : profile?.slug && <Link className="btn btn--text btn--small" to={`/travelers/${profile.slug}`}>See my public profile</Link>}
      </div>
    </div>
  );
}

function UpcomingTrip({ bookings, go }) {
  const next = (bookings || []).filter((b) => b.status === 'paid' && b.trip?.starts_at && new Date(b.trip.starts_at) > new Date())
    .sort((a, b) => new Date(a.trip.starts_at) - new Date(b.trip.starts_at))[0];
  return (
    <div className="dash-upcoming">
      <h3 style={{ margin: '0 0 .25rem' }}>Upcoming trips</h3>
      <p className="small muted" style={{ margin: '0 0 .6rem' }}>What you are going on next</p>
      {next ? (
        <>
          <p style={{ margin: 0 }}><strong>{next.trip.title}</strong><br /><span className="small">{next.trip.town}, {formatDate(next.trip.starts_at)}. {next.seats} seat{next.seats > 1 ? 's' : ''}.</span></p>
          <button className="btn btn--navy btn--small" style={{ marginTop: '.8rem' }} onClick={() => go('bookings')}>Trip details and chat</button>
        </>
      ) : (
        <><p className="muted" style={{ margin: 0 }}>No Trip booked yet.</p><Link className="btn btn--amber btn--small" style={{ marginTop: '.6rem' }} to="/trips">Browse Trips</Link></>
      )}
    </div>
  );
}

export default function Me() {
  const { user, profile, host, loading, signOut } = useAuth();
  // The screen lives in the address (?tab=bookings), so the phone's back button works
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const setTab = (k) => setParams(k && k !== 'overview' ? { tab: k } : {});
  useEffect(() => { setMode('traveling'); }, []);
  const trips = useAsync(() => getTrips(), []);
  const bookings = useAsync(() => (user ? getMyBookings(user.id) : Promise.resolve([])), [user?.id]);
  const [aiTick, setAiTick] = useState(0);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState('');
  const [aiAvailable, setAiAvailable] = useState(true);
  const aiRows = useAsync(() => (user ? getAiMatches(user.id).catch(() => []) : Promise.resolve([])), [user?.id, aiTick]);
  const hosts = useAsync(() => getHosts().catch(() => []), []);
  const unreadMsgs = useAsync(() => getUnreadMessages().catch(() => 0), [user?.id]);
  const conversations = useAsync(() => (user ? getConversations().catch(() => []) : Promise.resolve([])), [user?.id]);
  const unreadNotes = useAsync(() => (user ? getUnreadCount(user.id).catch(() => 0) : Promise.resolve(0)), [user?.id]);
  const followCounts = useAsync(() => (user ? getFollowCounts(user.id).catch(() => ({ followers: 0, following: 0 })) : Promise.resolve({ followers: 0, following: 0 })), [user?.id]);
  const unreadTotal = (unreadMsgs.data || 0) + (unreadNotes.data || 0);
  // Sections remember open/closed state on this device. First visit: My trips
  // opens, plus any section with something new (unread messages, matches).
  const [openSecs, setOpenSecs] = useState(() => readDashSections());
  useEffect(() => {
    if (openSecs !== null) return;
    if (unreadMsgs.loading || unreadNotes.loading || aiRows.loading || trips.loading) return;
    const next = { trips: true };
    if (unreadTotal > 0) next.messages = true;
    if ((aiRows.data || []).length > 0) next.matched = true;
    setOpenSecs(next);
  }, [openSecs, unreadTotal, unreadMsgs.loading, unreadNotes.loading, aiRows.loading, trips.loading, aiRows.data]);
  async function runAi() {
    setAiBusy(true); setAiMsg('');
    try { await requestAiMatches(); setAiTick((t) => t + 1); }
    catch (e) { if (e.status === 503) setAiAvailable(false); else setAiMsg(e.message); }
    finally { setAiBusy(false); }
  }
  if (loading) return <div className="container section"><Loading /></div>;
  if (!user) return <Navigate to="/login?next=/me" replace />;

  // Server-state resume, no localStorage: an existing host record means host
  // onboarding continues at its exact missing step on any device (QR handoff).
  // Explicit host intent (?as=host / ?resume=) resumes even if profile_done.
  const hostIntent = params.get('as') === 'host' || params.get('resume');
  if (host && hostIntent && hostResumeState(host).complete && profile?.profile_done) {
    return <Navigate to="/host" replace />;
  }
  if (!profile?.profile_done || hostIntent) return <Onboarding />;

  const current = tab || (profile?.profile_done ? 'overview' : 'profile');
  const upcoming = (trips.data || []).filter((t) => t.status === 'approved' && (!t.starts_at || new Date(t.starts_at) > new Date()));
  const matches = bestTripMatches(profile, upcoming, aiRows.data);
  const hostById = Object.fromEntries((hosts.data || []).map((h) => [h.id, h]));
  const hostMatches = (aiRows.data || []).filter((r) => r.kind === 'host' && hostById[r.target_id])
    .map((r) => ({ host: hostById[r.target_id], score: r.score, reasons: r.reasons }));
  const ai = { on: (aiRows.data || []).some((r) => r.kind === 'trip'), available: aiAvailable, busy: aiBusy, msg: aiMsg, run: runAi };
  const go = (k) => { setTab(k); window.scrollTo(0, 0); };
  const isOpen = (k) => (openSecs === null ? k === 'trips' : !!openSecs[k]);
  const toggleSec = (k) => {
    const next = { ...(openSecs || { trips: true }), [k]: !isOpen(k) };
    setOpenSecs(next);
    try { localStorage.setItem(DASH_SECTIONS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const where = [profile?.home_city, profile?.country].filter(Boolean).join(', ');
  const items = [
    { key: 'overview', label: 'Overview', icon: <IconHome /> },
    { key: 'matches', label: 'Matched for you', icon: <IconSparkle /> },
    { key: 'bookings', label: 'My bookings', icon: <IconTicket /> },
    { key: 'followers', label: 'Followers', icon: <IconUser /> },
    { key: 'profile', label: 'My profile', icon: <IconUser /> },
  ];
  return (
    <>
      <Seo title="Member dashboard" noindex />
      <DashLayout role="member" subtitle={where ? `Member · ${where}` : 'Your matches, bookings and profile.'} items={items} current={current} onSelect={setTab}
        menuKey="overview" menuOnPhonesOnly backTo={(k) => (k === 'overview' ? null : 'overview')}
        switchTo={host ? { to: '/host', label: 'Switch to hosting' } : null}>
        {current === 'overview' && (
          <div className="stack" style={{ gap: '1rem' }}>
            <ProfileCard go={go} />
            {!host && (
              <section className="card stack" aria-label="Become a ZaNiheza Host">
                <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Become a ZaNiheza Host</h2>
                <p className="muted" style={{ margin: 0 }}>Turn your talent and local knowledge into income. Same account, hosting added when you are ready.</p>
                <Link className="btn btn--amber" style={{ justifySelf: 'start' }} to="/hosts">See hosting, then apply</Link>
              </section>
            )}
            <DashSection icon={<IconPlane />} title="My trips" open={isOpen('trips')} onToggle={() => toggleSec('trips')}>
              <UpcomingTrip bookings={bookings.data} go={go} />
              <GoingTo />
              <DashRow title="My bookings" sub="Confirmed places and payments" onClick={() => go('bookings')} />
              <DashRow title="My List" sub="Saved events you want to come back to" to="/feed?g=mylist" />
            </DashSection>
            <DashSection icon={<IconSparkle />} title="Matched for you" badge={matches.length || null} open={isOpen('matched')} onToggle={() => toggleSec('matched')}>
              <div style={{display:'flex',gap:'.75rem',alignItems:'center',padding:'.75rem'}}><img src="/media/ineza-avatar.jpg" alt="Ineza, ZaNiheza AI" style={{width:56,height:56,borderRadius:'50%',objectFit:'cover',border:'3px solid var(--amber)'}} /><span><b>Ineza AI</b><br/><span className="small muted">Hosts and trips picked for you</span></span></div><DashRow title="See my matches" sub="Hosts and trips picked for you" onClick={() => go('matches')} />
              {ai.available && (
                <button type="button" className="dash-item" onClick={ai.run} disabled={ai.busy}>
                  <span className="dash-item__text"><b>{ai.busy ? 'Matching…' : ai.on ? 'Refresh Ineza matches' : 'Get Ineza matches'}</b><span>Fresh picks based on your profile</span></span>
                  <span className="dash-item__chev" aria-hidden="true">›</span>
                </button>
              )}
              {ai.msg && <p className="note" role="status" style={{ margin: '.25rem .6rem' }}>{ai.msg}</p>}
            </DashSection>
            <DashSection icon={<IconUsers />} title="People" open={isOpen('people')} onToggle={() => toggleSec('people')}>
              <DashRow title="Followers" sub="People who follow you" badge={followCounts.data?.followers || null} onClick={() => go('followers')} />
              <DashRow title="Following" sub="People you follow" badge={followCounts.data?.following || null} onClick={() => go('following')} />
              <DashRow title="See the people" sub="Browse hosts and members" to="/people" />
            </DashSection>
            <DashSection icon={<IconFeed />} title="Messages & notifications" badge={unreadTotal || null} open={isOpen('messages')} onToggle={() => toggleSec('messages')}>
              {(conversations.data || []).length > 0 && <DashRow title="Messages" sub="Booking, Wave and group chats" badge={unreadMsgs.data || null} to="/messages" />}
              <DashRow title="Notifications" sub="Matches, bookings and trip updates" badge={unreadNotes.data || null} to="/notifications" />
            </DashSection>
            <button type="button" className="btn btn--outline dash-logout--bottom" onClick={signOut}>Log out</button>
          </div>
        )}
        {current === 'matches' && (
          !profile?.profile_done ? <p className="note">Finish your profile first so we can match you. <button className="btn--text btn" onClick={() => setTab('profile')}>Finish my profile</button></p>
            : trips.loading ? <Loading />
            : (
              <div className="stack">
                {matches.length ? <div className="grid-auto">{matches.map(({ trip, match }) => <TripCard key={trip.id} trip={trip} match={match} />)}</div>
                  : <div className="empty"><strong>No matches yet</strong>Add towns or interests to your profile, or <Link to="/trips">browse all Trips</Link>.</div>}
                {hostMatches.length > 0 && (
                  <div>
                    <h2 style={{ fontSize: '1.6rem', marginBottom: '1rem' }}>Hosts matched for you</h2>
                    <div className="grid-auto">
                      {hostMatches.map(({ host, score, reasons }) => (
                        <Link key={host.id} to={`/hosts/${host.slug || host.id}`} className="card" style={{ textDecoration: 'none', color: 'inherit', display: 'grid', gap: '.5rem' }}>
                          <div className="host-head">
                            <Avatar src={host.photo_url} name={host.name} size="avatar--xl" />
                            <span><strong style={{ color: 'var(--navy)', fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>{host.name}</strong><br /><span className="small">Hosts in {hostPlace(host)}{host.home_country ? `, from ${host.home_country}` : ''}</span></span>
                          </div>
                          <span className="match-badge"><span aria-hidden="true">✦</span><b>{score}%</b> AI match</span>
                          <ul className="reasons">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
        )}
        {current === 'bookings' && <Bookings />}
        {current === 'followers' && (
          <div className="stack" style={{ maxWidth: 640 }}>
            <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Followers</h2>
            <FollowersList userId={user.id} empty="No followers yet. Share your profile, and new followers show up here and in your notifications." />
          </div>
        )}
        {current === 'following' && (
          <div className="stack" style={{ maxWidth: 640 }}>
            <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Following</h2>
            <FollowingList userId={user.id} empty="You are not following anyone yet. Follow hosts and members you want to go with." />
          </div>
        )}
        {current === 'profile' && (
          <div style={{ maxWidth: 820 }} className="stack">
            <ProfileForm onSaved={() => { go('overview'); runAi(); }} />
                      </div>
        )}
      </DashLayout>
    </>
  );
}
