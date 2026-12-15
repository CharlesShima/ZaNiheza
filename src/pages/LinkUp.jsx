import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { LINKUP_AVATARS } from '../components/AvatarSetup';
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
const AVATAR_SRC = Object.fromEntries(LINKUP_AVATARS.map(([k, , src]) => [k, src]));
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function Faces({ people = [], max = 3 }) {
  const shown = people.slice(0, max); const extra = Math.max(0, people.length - shown.length);
  if (!people.length) return null;
  return <span className="linkup-faces" aria-label={`${people.length} checked in`}>{shown.map((person) => (
    <img key={person.id} className={person.isOwn ? 'is-own' : ''} src={AVATAR_SRC[person.avatar_key] || AVATAR_SRC['nightlife-woman']} alt={person.isOwn ? 'You' : (person.avatar_name || 'Member')} title={person.isOwn ? 'You' : (person.avatar_name || 'Member')} />
  ))}{extra > 0 && <b>+{extra}</b>}</span>;
}
export default function LinkUp() {
  const { user, profile } = useAuth();
  const [city, setCity] = useState(() => localStorage.getItem('zn-linkup-city') || 'Lagos');
  const [view, setView] = useState(() => localStorage.getItem('zn-linkup-view') || 'map');
  const [venues, setVenues] = useState(SEED);
  const [counts, setCounts] = useState({});
  const [peopleByVenue, setPeopleByVenue] = useState({});
  const [dbReady, setDbReady] = useState(false);
  const [selected, setSelected] = useState(null);
  const [optIn, setOptIn] = useState(() => localStorage.getItem('zn-linkup-optin') === '1');
  const [avatarName, setAvatarName] = useState(() => localStorage.getItem('zn-avatar-name') || '');
  const [avatarKey, setAvatarKey] = useState(() => localStorage.getItem('zn-avatar-key') || 'nightlife-woman');
  const [msg, setMsg] = useState(''); const [setupOpen, setSetupOpen] = useState(false);
  const [newVenue, setNewVenue] = useState('');
  const [venuePick, setVenuePick] = useState(null); const [waves,setWaves]=useState(()=>JSON.parse(localStorage.getItem('zn-waves')||'[]')); const [notify,setNotify]=useState(()=>JSON.parse(localStorage.getItem('zn-linkup-notify')||'[]'));

  useEffect(() => { localStorage.setItem('zn-linkup-city', city); }, [city]);
  useEffect(() => { localStorage.setItem('zn-linkup-view', view); }, [view]);
  useEffect(() => { if (profile?.avatar_name) setAvatarName(profile.avatar_name); if (profile?.avatar_key) setAvatarKey(profile.avatar_key); }, [profile]);

  async function load() {
    if (!user) return;
    const { data, error } = await supabase.from('linkup_venues').select('*').eq('status', 'active').order('name');
    if (error || !data?.length) { setDbReady(false); return; }
    setDbReady(true);
    setVenues(data.map((v, i) => ({ ...v, x: POS[v.slug]?.x || 18 + ((i * 17) % 64), y: POS[v.slug]?.y || 26 + ((i * 13) % 52), color: POS[v.slug]?.color || '#032F60' })));
    const { data: checks } = await supabase.from('linkup_checkins').select('venue_id,user_id').gt('expires_at', new Date().toISOString());
    const c = {}; (checks || []).forEach((x) => { c[x.venue_id] = (c[x.venue_id] || 0) + 1; }); setCounts(c);
    const ids = [...new Set((checks || []).map((x) => x.user_id))];
    let profilesById = {};
    if (ids.length) {
      const { data: people } = await supabase.from('profiles').select('id,avatar_name,avatar_key').in('id', ids);
      profilesById = Object.fromEntries((people || []).map((x) => [x.id, x]));
    }
    const grouped = {};
    (checks || []).forEach((x) => {
      const isOwn = x.user_id === user.id;
      const person = { id: x.user_id, isOwn, avatar_name: isOwn ? (profile?.avatar_name || localStorage.getItem('zn-avatar-name') || 'You') : profilesById[x.user_id]?.avatar_name, avatar_key: isOwn ? (profile?.avatar_key || localStorage.getItem('zn-avatar-key') || 'nightlife-woman') : profilesById[x.user_id]?.avatar_key };
      (grouped[x.venue_id] ||= []).push(person);
    });
    Object.values(grouped).forEach((list) => list.sort((a, b) => Number(b.isOwn) - Number(a.isOwn)));
    setPeopleByVenue(grouped);
  }
  useEffect(() => { load(); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const cityVenues = useMemo(() => venues.filter((v) => v.city === city)
    .map((v) => ({ ...v, count: counts[v.id] || 0, people: peopleByVenue[v.id] || [] })).sort((a, b) => b.count - a.count), [venues, city, counts, peopleByVenue]);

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
      const layer = window.L.layerGroup().addTo(map);
      const bubbleHtml = (v) => {
        const shown = (v.people || []).slice(0, 3);
        const extra = Math.max(0, (v.people || []).length - shown.length);
        const faces = shown.map((person) => `<img class="${person.isOwn ? 'is-own' : ''}" src="${esc(AVATAR_SRC[person.avatar_key] || AVATAR_SRC['nightlife-woman'])}" alt="" title="${esc(person.isOwn ? 'You' : (person.avatar_name || 'Member'))}" />`).join('');
        const own = shown.some((person) => person.isOwn) ? '<em>YOU</em>' : '';
        return `<span class="linkup-bubble-pin" style="background:${esc(v.color)}">${faces || `<b>${v.count || '◎'}</b>`}${extra ? `<b class="linkup-bubble-more">+${extra}</b>` : ''}${own}</span><span>${esc(v.name)}</span>`;
      };
      const renderMarkers = () => {
        layer.clearLayers();
        // Pixel clustering: nearby venue bubbles collapse into one tappable
        // cluster; tapping zooms in and they spread apart. No overlap pile-up.
        const clusters = [];
        cityVenues.forEach((v) => {
          const lat = v.lat || CENTERS[city][0]; const lng = v.lng || CENTERS[city][1];
          const pt = map.latLngToContainerPoint([lat, lng]);
          const hit = clusters.find((c) => Math.hypot(c.pt.x - pt.x, c.pt.y - pt.y) < 78);
          if (hit) hit.venues.push(v); else clusters.push({ pt, lat, lng, venues: [v] });
        });
        clusters.forEach((cluster) => {
          if (cluster.venues.length === 1) {
            const v = cluster.venues[0];
            const icon = window.L.divIcon({ className: 'linkup-leaflet-icon', html: bubbleHtml(v), iconSize: [104, 78], iconAnchor: [52, 39] });
            window.L.marker([cluster.lat, cluster.lng], { icon }).addTo(layer).on('click', () => setSelected(v));
          } else {
            const people = cluster.venues.reduce((n, v) => n + (v.count || 0), 0);
            const icon = window.L.divIcon({ className: 'linkup-leaflet-icon linkup-cluster-icon', html: `<span class="linkup-bubble-pin linkup-cluster-pin"><b>${cluster.venues.length}</b></span><span>${cluster.venues.length} venues${people ? ` · ${people} here` : ''}</span>`, iconSize: [104, 78], iconAnchor: [52, 39] });
            window.L.marker([cluster.lat, cluster.lng], { icon }).addTo(layer).on('click', () => map.setView([cluster.lat, cluster.lng], Math.min(17, map.getZoom() + 2)));
          }
        });
      };
      const pts = cityVenues.map((v) => [v.lat || CENTERS[city][0], v.lng || CENTERS[city][1]]);
      if (pts.length) map.fitBounds(pts, { padding: [85, 85], maxZoom: 13 });
      renderMarkers();
      map.on('zoomend moveend', renderMarkers);
    }
    init().catch(() => {});
    return () => { cancelled = true; if (leafletRef.current) { leafletRef.current.remove(); leafletRef.current = null; } };
  }, [view, city, cityVenues.map((v) => `${v.id}:${v.lat || ''}:${v.lng || ''}:${v.count}:${(v.people || []).map((x) => x.id).join(',')}`).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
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
  async function checkIn(venue) {
    if (!user) { setMsg('Join free or sign in first. Link Up is members only.'); return; }
    if (!optIn) await saveSettings(true); if(!(profile?.avatar_name||avatarName)){ const fallback=(profile?.name||user.email||'Traveler').split('@')[0].split(' ')[0]; setAvatarName(fallback); localStorage.setItem('zn-avatar-name',fallback); }
    if (!dbReady) { setMsg('Check-in database setup is pending. Charles runs the Link Up SQL, then this goes live.'); return; }
    const expires = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
    const { error } = await supabase.from('linkup_checkins').upsert({ user_id: user.id, venue_id: venue.id, visibility: 'members', expires_at: expires }, { onConflict: 'user_id,venue_id' });
    if (error) { setMsg(error.message); return; }
    setMsg(`Checked in at ${venue.name}. Your avatar joins the bubble tonight.`); load();
  }
  async function leave(venue){ if(!user||!dbReady)return; await supabase.from('linkup_checkins').delete().eq('user_id',user.id).eq('venue_id',venue.id); setMsg(`Left ${venue.name}. You are invisible there.`); load(); }
  function wave(person,venue){ const w={id:Date.now(),name:person.avatar_name||'Member',venue:venue.name,at:new Date().toISOString()}; const next=[w,...waves]; setWaves(next); localStorage.setItem('zn-waves',JSON.stringify(next)); if(navigator.vibrate)navigator.vibrate(80); setMsg(`Wave sent to ${w.name} at ${venue.name}. Chat opens only if they accept.`); }
  function notifyMe(venue){ const next=[...new Set([...notify,venue.id])]; setNotify(next); localStorage.setItem('zn-linkup-notify',JSON.stringify(next)); setMsg(`We will notify you when someone checks in at ${venue.name}.`); }
  async function addVenue() {
    const typed = newVenue.trim(); if (!typed) return;
    if (!user) { setMsg('Join free or sign in first.'); return; }
    if (!dbReady) { setMsg('Venue capture database setup is pending.'); return; }
    const pick = venuePick;
    const name = pick?.name || typed.split(',')[0].trim();
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${city.toLowerCase()}`;
    const duplicate = venues.find((v) => v.city === city && (v.slug === slug || norm(v.name) === norm(name)
      || (pick && v.lat && v.lng && Math.hypot(v.lat - pick.lat, v.lng - pick.lng) < 0.0015)));
    if (duplicate) {
      setSelected({ ...duplicate, count: counts[duplicate.id] || 0, people: peopleByVenue[duplicate.id] || [] });
      setMsg(`${duplicate.name} is already on the ${city} map. No duplicate added.`);
      return;
    }
    const center = CENTERS[city];
    const cityMatches = pick && (norm(pick.label).includes(norm(city)) || Math.hypot(pick.lat - center[0], pick.lng - center[1]) < 0.75);
    const pending = !pick || !cityMatches;
    const { error } = await supabase.from('linkup_venues').insert({
      slug: pending ? `${slug}-pending-${Date.now().toString(36)}` : slug,
      name, city: pick?.city || city, area: pick?.city || city, category: 'Nightlife',
      lat: pick?.lat || null, lng: pick?.lng || null,
      source: 'traveler', created_by: user.id, status: pending ? 'pending' : 'active',
    });
    if (error) { setMsg(error.message); return; }
    setNewVenue(''); setVenuePick(null);
    if (pending) setMsg(pick ? `${name} is outside ${city}, so it was sent to pending review. It is not live on the map.` : `${name} has no real place match, so it was sent to pending review. It is not live on the map.`);
    else { setMsg(`${name} captured in ${city}. Travelers just built the map.`); load(); }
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
              <h3>{v.name}</h3><Faces people={v.people} /><p>{v.area}, {v.city}<br />{v.count ? `${v.count} members here now` : 'Be the first to check in'}</p><span className="tag">{v.category}</span>
              <button type="button" className="btn btn--amber" onClick={() => checkIn(v)}>{v.count?'I am here':'Be first here'}</button> <button type="button" className="btn btn--navy" onClick={() => setSelected(v)}>See who is inside</button>{!v.count && <button type="button" className="btn btn--outline" onClick={() => notifyMe(v)}>Notify me</button>}</article>))}
          </div>
        )}
        {selected && <div className="card linkup-detail"><h2>{selected.name}</h2><p>{selected.area}, {selected.city} · {selected.category} · {counts[selected.id] || 0} checked in</p>
          <Faces people={peopleByVenue[selected.id] || selected.people || []} max={12} /><p>{(peopleByVenue[selected.id] || []).length ? 'Checked in now. Group connection in a public venue.' : 'Miniature avatars inside appear here after check-in. Group connection in a public venue.'}</p>
          {(peopleByVenue[selected.id]||[]).filter(x=>!x.isOwn).map(person=><button key={person.id} type="button" className="btn btn--outline" onClick={()=>wave(person,selected)}>Wave to {person.avatar_name||'member'}</button>)}
          <button type="button" className="btn btn--amber" onClick={() => checkIn(selected)}>I am here</button> <button type="button" className="btn btn--outline" onClick={() => leave(selected)}>Leave</button> <button type="button" className="btn btn--outline" onClick={() => notifyMe(selected)}>Notify me</button> <a className="btn btn--outline" href={`https://wa.me/?text=${encodeURIComponent('Link up with me at '+selected.name+' on ZaNiheza: https://zaniheza.com/link-up')}`} target="_blank" rel="noreferrer">Invite</a> <Link className="btn btn--outline" to={`/feed?city=${city}`}>Events today in {city}</Link></div>}
        <button type="button" className="btn btn--outline linkup-setup-toggle" onClick={() => setSetupOpen(!setupOpen)}>{setupOpen ? 'Close setup and Add venue' : 'Link Up setup and Add venue'}</button>{setupOpen && <div className="grid linkup__panels linkup-setup-layer">
          <div className="card"><h2>I am open to Link Up</h2><p>Auto shows {city} and dates only. Manual check-in joins a venue bubble tonight. Pause anytime.</p>
            <button type="button" className={`linkup-switch ${optIn ? 'is-on' : ''}`} aria-pressed={optIn} onClick={() => saveSettings(!optIn)}><span /></button>
            <p>{optIn ? 'Visible to signed-in members in your city.' : 'Invisible until you turn this on.'}</p></div>
          {!(profile?.avatar_name || avatarName) && <div className="card linkup-avatar-prompt"><h2>Set up avatar for Link Me Up</h2><p>Your miniature avatar lives with your photo and cover in profile settings.</p><Link className="btn btn--outline" to="/me?tab=profile">Set up in profile</Link></div>}
          <div className="card"><h2>Add a venue</h2><p>Pick a real Photon / OpenStreetMap match in {city}. No match or out-of-city venues go to pending review, never live.</p>
            <SinglePlaceField label="Venue name" value={newVenue} onChange={setNewVenue} onPick={setVenuePick} placeholder="Type venue, pick the real match…" city={city} />
            <button type="button" className="btn btn--amber" onClick={addVenue}>Add venue</button></div>
        </div>}
        {waves.length>0 && <div className="card"><h2>Waves {waves.length}</h2>{waves.slice(0,5).map(w=><p key={w.id}>Wave to {w.name} at {w.venue}. Waiting for acceptance.</p>)}</div>}{msg && <p className="linkup__msg" role="status">{msg}</p>}
        {!dbReady && <p className="muted">Venue names are seeded for {city}. Live counts and check-ins switch on after the Link Up database migration runs.</p>}
      </div>
    </section>
  );
}
