import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import PhotoField from '../components/PhotoField';
import GalleryField from '../components/GalleryField';
import DashLayout from '../components/DashLayout';
import { FollowersList } from '../components/Followers';
import { AlbumsEditor } from '../components/Albums';
import Onboarding from './Onboarding';
import { IconHome, IconSparkle, IconTicket, IconUser } from '../components/Icons';
import { Avatar, Loading, Pick, TripCard } from '../components/Common';
import AvatarPicker from '../components/AvatarPicker';
import { useAuth } from '../lib/auth';
import { setMode } from '../lib/mode';
import { friendlyError, normalizePhone, phoneLooksRight } from '../lib/phone';
import { supabase, uploadImage } from '../lib/supabase';
import { useAsync } from '../lib/useAsync';
import { cancelMyBooking, getAiMatches, getChatLink, getHosts, getMyBookings, getMyReviews, getTrips, requestAiMatches } from '../lib/api';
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
      <p className="muted" style={{ margin: 0 }}>8 quick questions. We use them to match you with Trips and travel buddies.</p>
      <div className="form-grid">
        <label>1. Your name<input value={v.full_name} onChange={ev('full_name')} autoComplete="name" required /></label>
        <label>Phone (WhatsApp) <span className="hint">(optional, private)</span><input type="tel" inputMode="tel" autoComplete="tel" value={v.phone} placeholder="+250 788 123 456" onChange={ev('phone')} onBlur={() => set('phone')(normalizePhone(v.phone))} /></label>
        <PhotoField label="2. Your photo (recommended)" value={v.avatar_url} onChange={set('avatar_url')} userId={user.id} />
        {!v.avatar_url && (
          <details className="avatar-fallback">
            <summary>Prefer not to show a photo?</summary>
            <p className="small muted">Your real photo comes first — people meet you in person, and photo profiles show first in People. But if you’d rather not show a photo, pick an illustrated avatar instead. It’s a fallback only, not a replacement for a photo.</p>
            <AvatarPicker value={v.avatar_illustration} onChange={set('avatar_illustration')} interests={v.interests} />
          </details>
        )}
        <PhotoField label="Cover photo for your page (optional)" value={v.cover_url} onChange={set('cover_url')} userId={user.id} round={false} kind="cover" />
        <label className="span-2">One line about you <span className="hint">(optional, up to 120 characters)</span><input maxLength={120} value={v.tagline} onChange={ev('tagline')} placeholder="e.g. Here for the music, the markets and every street-food stall" /></label>
        <label>3. Home city<input value={v.home_city} onChange={ev('home_city')} autoComplete="address-level2" /></label>
        <label>Country<input value={v.country} onChange={ev('country')} autoComplete="country-name" /></label>
      </div>
      <Pick legend="4. Languages you speak" options={LANGUAGES} value={v.languages} onChange={set('languages')} />
      <Pick legend="5. What you love" options={INTERESTS} value={v.interests} onChange={set('interests')} />
      <Pick legend="6. Towns you’d love to see" options={TOWNS} value={v.towns} onChange={set('towns')} />
      <label>7. Travel style
        <select value={v.travel_style} onChange={ev('travel_style')}>
          <option value="">Choose one</option>
          {TRAVEL_STYLES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>8. Your dates in Rwanda <span className="hint">(leave empty if not sure yet)</span></legend>
        <div className="form-grid">
          <label>Arriving<input type="date" value={v.rwanda_from} onChange={ev('rwanda_from')} /></label>
          <label>Leaving<input type="date" value={v.rwanda_to} min={v.rwanda_from || undefined} onChange={ev('rwanda_to')} /></label>
        </div>
      </fieldset>
      <label className="check"><input type="checkbox" checked={v.is_public} onChange={ev('is_public')} /> Show my profile in People (first name, photo, city, interests, followers)</label>
      <label className="check"><input type="checkbox" checked={v.buddy_matching} onChange={ev('buddy_matching')} /> Match me with a travel buddy for solo trips</label>
      <label className="check"><input type="checkbox" checked={v.share_trips} onChange={ev('share_trips')} /> Show the Trips I’ve booked on my public page, so others can join me</label>
      <label className="check"><input type="checkbox" checked={v.list_public} onChange={ev('list_public')} /> Show My List (the events I saved) on my public page</label>
      {msg && <p className={msg === 'Saved.' ? 'form-ok' : 'form-error'} role="status">{msg}</p>}
      <button className="btn btn--navy" disabled={busy}>{busy ? 'Saving…' : 'Save my profile'}</button>
    </form>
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
      reviewer_name: (profile?.full_name || '').split(' ')[0] || 'Traveler',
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

function Overview({ matches, bookings, go, hostMatches, ai }) {
  const { profile } = useAuth();
  const missing = PROFILE_PARTS.filter(([k]) => !filled(profile?.[k])).map(([, l]) => l);
  const pct = Math.round(((PROFILE_PARTS.length - missing.length) / PROFILE_PARTS.length) * 100);
  const next = (bookings || []).filter((b) => b.status === 'paid' && b.trip?.starts_at && new Date(b.trip.starts_at) > new Date())
    .sort((a, b) => new Date(a.trip.starts_at) - new Date(b.trip.starts_at))[0];
  return (
    <div className="stack" style={{ gap: '1.5rem' }}>
      <div className="dash-grid">
        <div className="card">
          <h2 style={{ fontSize: '1.3rem' }}>Your next Trip</h2>
          {next ? (
            <>
              <p style={{ margin: 0 }}><strong>{next.trip.title}</strong><br /><span className="small">{next.trip.town}, {formatDate(next.trip.starts_at)}. {next.seats} seat{next.seats > 1 ? 's' : ''}.</span></p>
              <button className="btn btn--navy btn--small" style={{ marginTop: '.8rem' }} onClick={() => go('bookings')}>Trip details and chat</button>
            </>
          ) : (
            <><p className="muted">No Trip booked yet.</p><Link className="btn btn--amber btn--small" to="/trips">Browse Trips</Link></>
          )}
        </div>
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
            <button className="btn btn--outline btn--small" onClick={() => go('profile')}>Edit my profile</button>
            {profile?.slug && <Link className="btn btn--text btn--small" to={`/travelers/${profile.slug}`}>See my public profile</Link>}
          </div>
        </div>
        <div className="card">
          <h2 style={{ fontSize: '1.3rem' }}>People</h2>
          <p className="muted">Meet members, follow hosts, and see what’s on in the Feed.</p>
          <Link className="btn btn--outline btn--small" to="/people">See the people</Link>
        </div>
      </div>
      <div>
        <div className="section-head section-head--row" style={{ marginBottom: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Matched for you</h2>
            <p className="small" style={{ margin: '.2rem 0 0' }}>{ai.on ? '✦ AI-matched to your profile, with the reasons why.' : 'Matched by your towns, dates, interests and languages.'}</p>
          </div>
          <span style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
            {ai.available && <button className="btn btn--outline btn--small" onClick={ai.run} disabled={ai.busy}>{ai.busy ? 'Matching…' : ai.on ? 'Refresh AI matches' : '✦ Get AI matches'}</button>}
            {matches.length > 3 && <button className="btn btn--text" onClick={() => go('matches')}>See all {matches.length}</button>}
          </span>
        </div>
        {ai.msg && <p className="note" role="status">{ai.msg}</p>}
        {matches.length ? <div className="grid-auto">{matches.slice(0, 3).map(({ trip, match }) => <TripCard key={trip.id} trip={trip} match={match} />)}</div>
          : <div className="empty"><strong>No matches yet</strong>Add towns, interests or your dates in Rwanda, or <Link to="/trips">browse all Trips</Link>.</div>}
      </div>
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
  );
}

export default function Me() {
  const { user, profile, host, loading } = useAuth();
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
  async function runAi() {
    setAiBusy(true); setAiMsg('');
    try { await requestAiMatches(); setAiTick((t) => t + 1); }
    catch (e) { if (e.status === 503) setAiAvailable(false); else setAiMsg(e.message); }
    finally { setAiBusy(false); }
  }
  if (loading) return <div className="container section"><Loading /></div>;
  if (!user) return <Navigate to="/login?next=/me" replace />;

  if (!profile?.profile_done && !host) return <Onboarding />;

  const current = tab || (profile?.profile_done ? 'overview' : 'profile');
  const upcoming = (trips.data || []).filter((t) => t.status === 'approved' && (!t.starts_at || new Date(t.starts_at) > new Date()));
  const matches = bestTripMatches(profile, upcoming, aiRows.data);
  const hostById = Object.fromEntries((hosts.data || []).map((h) => [h.id, h]));
  const hostMatches = (aiRows.data || []).filter((r) => r.kind === 'host' && hostById[r.target_id])
    .map((r) => ({ host: hostById[r.target_id], score: r.score, reasons: r.reasons }));
  const ai = { on: (aiRows.data || []).some((r) => r.kind === 'trip'), available: aiAvailable, busy: aiBusy, msg: aiMsg, run: runAi };
  const go = (k) => { setTab(k); window.scrollTo(0, 0); };

  const where = [profile?.home_city, profile?.country].filter(Boolean).join(', ');
  const items = [
    { key: 'overview', label: 'Overview', icon: <IconHome /> },
    { key: 'matches', label: 'Matched for you', icon: <IconSparkle /> },
    { key: 'bookings', label: 'My bookings', icon: <IconTicket /> },
    { key: 'followers', label: 'Followers', icon: <IconUser /> },
    { key: 'profile', label: 'My profile', icon: <IconUser /> },
  ];
  // Phones: the Me screen is the hub (like Airbnb's Profile), listing the other screens
  const menuItems = [
    { key: 'matches', label: 'Matched for you', icon: <IconSparkle /> },
    { key: 'bookings', label: 'My bookings', icon: <IconTicket /> },
    { key: 'mylist', label: 'My List', icon: <IconTicket />, to: '/feed?g=mylist' },
    { key: 'messages', label: 'Messages', icon: <IconSparkle />, to: '/messages' },
    { key: 'notifications', label: 'Notifications', icon: <IconSparkle />, to: '/notifications' },
    { key: 'followers', label: 'Followers', icon: <IconUser /> },
    { key: 'profile', label: 'Edit my profile', icon: <IconUser /> },
    profile?.slug && { key: 'public', label: 'See my public profile', icon: <IconUser />, to: `/travelers/${profile.slug}` },
    !host && { key: 'host', label: 'Become a host in Rwanda', icon: <IconHome />, to: '/host' },
  ].filter(Boolean);

  return (
    <>
      <Seo title="Traveler dashboard" noindex />
      <DashLayout role="traveler" subtitle={where ? `Traveling from ${where}` : 'Your matches, bookings and profile.'} items={items} current={current} onSelect={setTab}
        menuKey="overview" menuItems={menuItems} menuOnPhonesOnly backTo={(k) => (k === 'overview' ? null : 'overview')}
        switchTo={host ? { to: '/host', label: 'Switch to hosting' } : null}>
        {current === 'overview' && <Overview matches={matches} bookings={bookings.data} go={go} hostMatches={hostMatches} ai={ai} />}
        {current === 'matches' && (
          !profile?.profile_done ? <p className="note">Finish your profile first so we can match you. <button className="btn--text btn" onClick={() => setTab('profile')}>Finish my profile</button></p>
            : trips.loading ? <Loading />
            : matches.length ? <div className="grid-auto">{matches.map(({ trip, match }) => <TripCard key={trip.id} trip={trip} match={match} />)}</div>
            : <div className="empty"><strong>No matches yet</strong>Add towns, interests or your dates in Rwanda to your profile, or <Link to="/trips">browse all Trips</Link>.</div>
        )}
        {current === 'bookings' && <Bookings />}
        {current === 'followers' && (
          <div className="stack" style={{ maxWidth: 640 }}>
            <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Followers</h2>
            <FollowersList userId={user.id} empty="No followers yet. Share your profile, and new followers show up here and in your notifications." />
          </div>
        )}
        {current === 'profile' && (
          <div style={{ maxWidth: 820 }} className="stack">
            <ProfileForm onSaved={() => { go('overview'); runAi(); }} />
            <AlbumsEditor />
            <Link className="btn btn--outline dash-wide-only" to="/host">{host ? 'Switch to hosting' : 'Become a host in Rwanda'}</Link>
          </div>
        )}
      </DashLayout>
    </>
  );
}
