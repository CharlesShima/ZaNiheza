import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

const SEED = [
  { id: 'seed-detty', slug: 'detty-december-village-lagos', name: 'Detty December Village', city: 'Lagos', area: 'Lagos', category: 'Nightlife', x: 46, y: 42, color: '#D6336C' },
  { id: 'seed-theatre', slug: 'national-theatre-lagos', name: 'National Theatre', city: 'Lagos', area: 'Iganmu', category: 'Culture', x: 22, y: 30, color: '#FEAC2C' },
  { id: 'seed-eko', slug: 'eko-convention-centre', name: 'Eko Convention Centre', city: 'Lagos', area: 'Victoria Island', category: 'Posh', x: 74, y: 34, color: '#6C4FD8' },
  { id: 'seed-lekki', slug: 'lekki-leisure-lake', name: 'Lekki Leisure Lake', city: 'Lagos', area: 'Lekki', category: 'Foodies', x: 66, y: 72, color: '#2E7D4F' },
  { id: 'seed-bk', slug: 'bk-arena-kigali', name: 'BK Arena', city: 'Kigali', area: 'Remera', category: 'Culture', x: 68, y: 38, color: '#C65D3B' },
  { id: 'seed-camp', slug: 'camp-kigali', name: 'Camp Kigali', city: 'Kigali', area: 'Kiyovu', category: 'Culture', x: 38, y: 44, color: '#D6336C' },
  { id: 'seed-zaria', slug: 'zaria-court-kigali', name: 'Zaria Court', city: 'Kigali', area: 'Kigali', category: 'Foodies', x: 52, y: 66, color: '#FEAC2C' },
  { id: 'seed-onomo', slug: 'onomo-hotel-kigali', name: 'ONOMO Hotel', city: 'Kigali', area: 'Kigali', category: 'Creators', x: 28, y: 70, color: '#6C4FD8' },
];
const POS = Object.fromEntries(SEED.map((v) => [v.slug, v]));
const AVATARS = [
  ['nightlife-woman', 'Nightlife woman', '♪', '#D6336C'], ['foodie-man', 'Foodies', '🍽', '#2E7D4F'],
  ['culture-woman', 'Culture', '✦', '#C65D3B'], ['hiker-man', 'Hikers', '⛰', '#2E7D4F'],
  ['posh-woman', 'Posh', '◆', '#C9A227'], ['coffee-man', 'Coffee', '☕', '#7B4B2A'],
  ['creator-woman', 'Creators', '◎', '#6C4FD8'], ['nightlife-man', 'Nightlife man', '♫', '#D6336C'],
];

export default function LinkUp() {
  const { user, profile } = useAuth();
  const [city, setCity] = useState(() => localStorage.getItem('zn-linkup-city') || 'Lagos');
  const [view, setView] = useState(() => localStorage.getItem('zn-linkup-view') || 'map');
  const [venues, setVenues] = useState(SEED);
  const [counts, setCounts] = useState({});
  const [dbReady, setDbReady] = useState(false);
  const [selected, setSelected] = useState(null);
  const [optIn, setOptIn] = useState(() => localStorage.getItem('zn-linkup-optin') === '1');
  const [avatarName, setAvatarName] = useState(() => localStorage.getItem('zn-avatar-name') || '');
  const [avatarKey, setAvatarKey] = useState(() => localStorage.getItem('zn-avatar-key') || 'nightlife-woman');
  const [msg, setMsg] = useState('');
  const [newVenue, setNewVenue] = useState('');

  useEffect(() => { localStorage.setItem('zn-linkup-city', city); }, [city]);
  useEffect(() => { localStorage.setItem('zn-linkup-view', view); }, [view]);
  useEffect(() => { if (profile?.avatar_name) setAvatarName(profile.avatar_name); if (profile?.avatar_key) setAvatarKey(profile.avatar_key); }, [profile]);

  async function load() {
    if (!user) return;
    const { data, error } = await supabase.from('linkup_venues').select('*').eq('status', 'active').order('name');
    if (error || !data?.length) { setDbReady(false); return; }
    setDbReady(true);
    setVenues(data.map((v, i) => ({ ...v, x: POS[v.slug]?.x || 18 + ((i * 17) % 64), y: POS[v.slug]?.y || 26 + ((i * 13) % 52), color: POS[v.slug]?.color || '#032F60' })));
    const { data: checks } = await supabase.from('linkup_checkins').select('venue_id').gt('expires_at', new Date().toISOString());
    const c = {}; (checks || []).forEach((x) => { c[x.venue_id] = (c[x.venue_id] || 0) + 1; }); setCounts(c);
  }
  useEffect(() => { load(); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const cityVenues = useMemo(() => venues.filter((v) => v.city === city)
    .map((v) => ({ ...v, count: counts[v.id] || 0 })).sort((a, b) => b.count - a.count), [venues, city, counts]);

  async function saveSettings(nextOptIn) {
    setOptIn(nextOptIn); localStorage.setItem('zn-linkup-optin', nextOptIn ? '1' : '0');
    if (user && dbReady) await supabase.from('linkup_settings').upsert({ user_id: user.id, opted_in: nextOptIn, auto_city_visible: nextOptIn, city, paused: !nextOptIn });
    setMsg(nextOptIn ? `You are open to Link Up in ${city}. City only until you check in.` : 'Link Up paused. You are invisible.');
  }
  async function saveAvatar() {
    localStorage.setItem('zn-avatar-name', avatarName.trim()); localStorage.setItem('zn-avatar-key', avatarKey);
    if (user) {
      const { error } = await supabase.from('profiles').update({ avatar_name: avatarName.trim() || null, avatar_key: avatarKey }).eq('id', user.id);
      setMsg(error ? 'Avatar saved on this device. Database setup pending for sync.' : `Your avatar is ${avatarName.trim() || 'ready'}.`);
    } else setMsg('Avatar saved on this device. Join free to sync it.');
  }
  async function checkIn(venue) {
    if (!user) { setMsg('Join free or sign in first. Link Up is members only.'); return; }
    if (!optIn) { setMsg('Turn on I am open to Link Up first.'); return; }
    if (!dbReady) { setMsg('Check-in database setup is pending. Charles runs the Link Up SQL, then this goes live.'); return; }
    const expires = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
    const { error } = await supabase.from('linkup_checkins').upsert({ user_id: user.id, venue_id: venue.id, visibility: 'members', expires_at: expires }, { onConflict: 'user_id,venue_id' });
    if (error) { setMsg(error.message); return; }
    setMsg(`Checked in at ${venue.name}. Your avatar joins the bubble tonight.`); load();
  }
  async function addVenue() {
    const name = newVenue.trim(); if (!name) return;
    if (!user) { setMsg('Join free or sign in first.'); return; }
    if (!dbReady) { setMsg('Venue capture database setup is pending.'); return; }
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${city.toLowerCase()}`;
    const { error } = await supabase.from('linkup_venues').insert({ slug, name, city, area: city, category: 'Nightlife', source: 'traveler', created_by: user.id });
    if (error) { setMsg(error.message); return; }
    setNewVenue(''); setMsg(`${name} captured. Travelers just built the map.`); load();
  }

  return (
    <section className="section linkup">
      <Seo title="Link Up" description="Link up with your people tonight. Venue bubbles, miniature avatars and verified plans in Lagos and Kigali." />
      <div className="container">
        <div className="section-head"><span className="kicker">Link Up</span><h1>Link up with your people tonight.</h1>
        <p>Public venues, small groups, same vibe. Never dating, never a crowd. Signed-in members only, exact location never shared.</p></div>
        {!user && <div className="card linkup__gate"><strong>Members only.</strong><p>Join free, become one of the People, name your avatar, then Link Up.</p><Link className="btn btn--amber" to="/join?next=/link-up">Join free</Link></div>}
        <div className="linkup__controls" role="group" aria-label="City">
          {['Lagos', 'Kigali'].map((c) => <button key={c} type="button" className={city === c ? 'is-on' : ''} onClick={() => setCity(c)}>{c}</button>)}
          <span className="linkup__toggle"><button type="button" className={view === 'map' ? 'is-on' : ''} onClick={() => setView('map')}>Map view</button><button type="button" className={view === 'grid' ? 'is-on' : ''} onClick={() => setView('grid')}>Grid view</button></span>
        </div>
        {view === 'map' ? (
          <div className="linkup-map" aria-label={`${city} venue map`}>
            <div className="linkup-map__road" /><div className="linkup-map__road linkup-map__road--2" />
            {cityVenues.map((v) => (
              <button key={v.id} type="button" className="linkup-bubble" style={{ left: `${v.x}%`, top: `${v.y}%` }} onClick={() => setSelected(v)}>
                <b style={{ background: v.color, width: 52 + Math.min(34, v.count * 2), height: 52 + Math.min(34, v.count * 2) }}>{v.count || '◎'}</b><span>{v.name}</span>
              </button>))}
            <span className="linkup-map__attr">Map data © OpenStreetMap contributors</span>
          </div>
        ) : (
          <div className="linkup-grid">{cityVenues.map((v) => (
            <article key={v.id} className="card linkup-venue"><b className="linkup-venue__count" style={{ background: v.color }}>{v.count}</b>
              <h3>{v.name}</h3><p>{v.area}, {v.city}<br />{v.count ? `${v.count} members here now` : 'Be the first to check in'}</p><span className="tag">{v.category}</span>
              <button type="button" className="btn btn--navy" onClick={() => setSelected(v)}>See who is inside</button></article>))}
          </div>
        )}
        {selected && <div className="card linkup-detail"><h2>{selected.name}</h2><p>{selected.area}, {selected.city} · {selected.category} · {counts[selected.id] || 0} checked in</p>
          <p>Miniature avatars inside appear here after check-in. Group connection in a public venue.</p>
          <button type="button" className="btn btn--amber" onClick={() => checkIn(selected)}>I am here</button></div>}
        <div className="grid linkup__panels">
          <div className="card"><h2>I am open to Link Up</h2><p>Auto shows {city} and dates only. Manual check-in joins a venue bubble tonight. Pause anytime.</p>
            <button type="button" className={`linkup-switch ${optIn ? 'is-on' : ''}`} aria-pressed={optIn} onClick={() => saveSettings(!optIn)}><span /></button>
            <p>{optIn ? 'Visible to signed-in members in your city.' : 'Invisible until you turn this on.'}</p></div>
          <div className="card"><h2>Name your avatar</h2><div className="linkup-avatars">{AVATARS.map(([key, label, icon, color]) => (
            <button key={key} type="button" className={avatarKey === key ? 'is-on' : ''} onClick={() => setAvatarKey(key)}><b style={{ background: color }}>{icon}</b><span>{label}</span></button>))}</div>
            <label>Avatar name<input value={avatarName} onChange={(e) => setAvatarName(e.target.value)} placeholder="Lagos Ada" maxLength="32" /></label>
            <button type="button" className="btn btn--navy" onClick={saveAvatar}>Save avatar</button></div>
          <div className="card"><h2>Add a venue</h2><p>Travelers create the map. Search and capture places, then check in. Venue data helps us onboard organizers and hosts by demand.</p>
            <label>Venue name<input value={newVenue} onChange={(e) => setNewVenue(e.target.value)} placeholder="Club or place name" /></label>
            <button type="button" className="btn btn--amber" onClick={addVenue}>Capture venue</button></div>
        </div>
        {msg && <p className="linkup__msg" role="status">{msg}</p>}
        {!dbReady && <p className="muted">Venue names are seeded for {city}. Live counts and check-ins switch on after the Link Up database migration runs.</p>}
      </div>
    </section>
  );
}
