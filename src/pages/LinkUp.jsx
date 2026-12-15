import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import AvatarSetup from '../components/AvatarSetup';
import SinglePlaceField from '../components/SinglePlaceField';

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


const CENTERS = { Lagos: [6.47, 3.42], Kigali: [-1.95, 30.08], Accra: [5.6, -0.19], Nairobi: [-1.29, 36.82] };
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
  const [msg, setMsg] = useState(''); const [setupOpen, setSetupOpen] = useState(false);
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

  const mapRef = useRef(null); const leafletRef = useRef(null);
  useEffect(() => {
    if (view !== 'map') { if (leafletRef.current) { leafletRef.current.remove(); leafletRef.current = null; } return undefined; }
    let cancelled = false;
    async function init() {
      if (!document.querySelector('link[data-leaflet]')) {
        const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; link.dataset.leaflet = '1'; document.head.appendChild(link);
      }
      if (!window.L) await new Promise((resolve, reject) => { const sc = document.createElement('script'); sc.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; sc.onload = resolve; sc.onerror = reject; document.head.appendChild(sc); });
      if (cancelled || !mapRef.current || !window.L) return;
      if (leafletRef.current) { leafletRef.current.remove(); leafletRef.current = null; }
      const map = window.L.map(mapRef.current, { scrollWheelZoom: false }).setView(CENTERS[city], 12);
      leafletRef.current = map;
      window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
      cityVenues.forEach((v) => {
        const lat = v.lat || CENTERS[city][0]; const lng = v.lng || CENTERS[city][1];
        const icon = window.L.divIcon({ className: 'linkup-leaflet-icon', html: `<b style="background:${v.color}">${v.count || '◎'}</b><span>${v.name}</span>`, iconSize: [92, 72], iconAnchor: [46, 36] });
        window.L.marker([lat, lng], { icon }).addTo(map).on('click', () => setSelected(v));
      });
      const pts = cityVenues.map((v) => [v.lat || CENTERS[city][0], v.lng || CENTERS[city][1]]);
      if (pts.length) map.fitBounds(pts, { padding: [85, 85], maxZoom: 13 });
    }
    init().catch(() => {});
    return () => { cancelled = true; if (leafletRef.current) { leafletRef.current.remove(); leafletRef.current = null; } };
  }, [view, city, cityVenues.map((v) => `${v.id}:${v.lat || ''}:${v.lng || ''}`).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  function useMyCity() {
    if (!navigator.geolocation) { setMsg('Location is not available on this device. Choose your city.'); return; }
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude, longitude } = pos.coords;
      const ranked = Object.entries(CENTERS).map(([name, [lat, lng]]) => [name, Math.hypot(latitude - lat, longitude - lng)]).sort((a, b) => a[1] - b[1]);
      const [nearest, distance] = ranked[0];
      if (['Lagos', 'Kigali'].includes(nearest) && distance < 1.5) { setCity(nearest); setMsg(`You are in ${nearest}. Showing your city only, exact location never shared.`); }
      else setMsg(`Nearest ZaNiheza city is ${nearest} soon. Choose Lagos or Kigali to preview, or join the ${nearest} waitlist.`);
    }, () => setMsg('Location permission declined. Choose your city manually.'), { timeout: 8000 });
  }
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
          {['Lagos', 'Kigali'].map((c) => <button key={c} type="button" className={city === c ? 'is-on' : ''} onClick={() => setCity(c)}>{c}</button>)}{['Accra', 'Nairobi'].map((c) => <button key={c} type="button" onClick={() => setMsg(`${c} is next. Join free and choose Going To ${c} so we activate it by demand.`)}>{c} soon</button>)}
          <button type="button" onClick={useMyCity}>Use my city</button><span className="linkup__toggle"><button type="button" className={view === 'map' ? 'is-on' : ''} onClick={() => setView('map')}>Map view</button><button type="button" className={view === 'grid' ? 'is-on' : ''} onClick={() => setView('grid')}>Grid view</button></span>
        </div>
        <div ref={mapRef} className="linkup-map" style={{ display: view === 'map' ? 'block' : 'none' }} aria-label={`${city} venue map`} />
        {view === 'grid' && (
          <div className="linkup-grid">{cityVenues.map((v) => (
            <article key={v.id} className="card linkup-venue"><b className="linkup-venue__count" style={{ background: v.color }}>{v.count}</b>
              <h3>{v.name}</h3><p>{v.area}, {v.city}<br />{v.count ? `${v.count} members here now` : 'Be the first to check in'}</p><span className="tag">{v.category}</span>
              <button type="button" className="btn btn--navy" onClick={() => setSelected(v)}>See who is inside</button></article>))}
          </div>
        )}
        {selected && <div className="card linkup-detail"><h2>{selected.name}</h2><p>{selected.area}, {selected.city} · {selected.category} · {counts[selected.id] || 0} checked in</p>
          <p>Miniature avatars inside appear here after check-in. Group connection in a public venue.</p>
          <button type="button" className="btn btn--amber" onClick={() => checkIn(selected)}>I am here</button></div>}
        <button type="button" className="btn btn--outline linkup-setup-toggle" onClick={() => setSetupOpen(!setupOpen)}>{setupOpen ? 'Close setup layer' : 'Your Link Up setup'}</button>{setupOpen && <div className="grid linkup__panels linkup-setup-layer">
          <div className="card"><h2>I am open to Link Up</h2><p>Auto shows {city} and dates only. Manual check-in joins a venue bubble tonight. Pause anytime.</p>
            <button type="button" className={`linkup-switch ${optIn ? 'is-on' : ''}`} aria-pressed={optIn} onClick={() => saveSettings(!optIn)}><span /></button>
            <p>{optIn ? 'Visible to signed-in members in your city.' : 'Invisible until you turn this on.'}</p></div>
          {!(profile?.avatar_name || avatarName) ? <AvatarSetup /> : <div className="card"><h2>Your avatar</h2><p>{profile?.avatar_name || avatarName} is ready. Edit your miniature avatar and name in your profile.</p><Link className="btn btn--outline" to="/me">Optimize My Profile</Link></div>}
          <div className="card"><h2>Add a venue</h2><p>Travelers create the map. Search and capture places, then check in. Venue data helps us onboard organizers and hosts by demand.</p>
            <SinglePlaceField label="Venue name" value={newVenue} onChange={setNewVenue} placeholder="Type venue, pick match…" city={city} />
            <button type="button" className="btn btn--amber" onClick={addVenue}>Capture venue</button></div>
        </div>}
        {msg && <p className="linkup__msg" role="status">{msg}</p>}
        {!dbReady && <p className="muted">Venue names are seeded for {city}. Live counts and check-ins switch on after the Link Up database migration runs.</p>}
      </div>
    </section>
  );
}
