import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { LINKUP_AVATARS } from '../components/AvatarSetup';
import SinglePlaceField from '../components/SinglePlaceField';
import { PictoNow, PictoGoing, PictoHistory, PictoBell, PictoWave, PictoLeave, PictoInvite, PictoEvents, PictoHere } from '../components/Icons';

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


const CENTERS = { Lagos: [6.47, 3.42], Kigali: [-1.95, 30.08], Accra: [5.6, -0.19], Nairobi: [-1.29, 36.82], Barcelona: [41.387, 2.17] };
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
  const [tab, setTab] = useState('now'); const [cityInput, setCityInput] = useState('');
  const [centers, setCenters] = useState(() => { try { return { ...CENTERS, ...JSON.parse(localStorage.getItem('zn-linkup-centers') || '{}') }; } catch { return CENTERS; } });
  const [going, setGoing] = useState(() => { try { return JSON.parse(localStorage.getItem('zn-linkup-going') || '[]'); } catch { return []; } });
  const [history, setHistory] = useState(() => { try { return JSON.parse(localStorage.getItem('zn-linkup-history') || '[]'); } catch { return []; } });
  const [firstAt, setFirstAt] = useState({});
  const [newVenue, setNewVenue] = useState('');
  const [venuePick, setVenuePick] = useState(null); const [waves,setWaves]=useState(()=>JSON.parse(localStorage.getItem('zn-waves')||'[]')); const [notify,setNotify]=useState(()=>JSON.parse(localStorage.getItem('zn-linkup-notify')||'[]'));

  useEffect(() => { localStorage.setItem('zn-linkup-city', city); }, [city]);
  useEffect(() => { localStorage.setItem('zn-linkup-going', JSON.stringify(going)); }, [going]);
  useEffect(() => { localStorage.setItem('zn-linkup-history', JSON.stringify(history)); }, [history]);
  function switchCity(next) { setSelected(null); setMsg(''); setCity(next); }
  async function chooseAnyCity() {
    const q = cityInput.trim(); if (!q) return;
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1&layer=city`);
      const j = await r.json(); const f = j.features?.[0];
      if (!f) { setMsg(`Could not find ${q}. Try another spelling.`); return; }
      const name = f.properties.name || q; const [lng, lat] = f.geometry.coordinates;
      const next = { ...centers, [name]: [lat, lng] }; setCenters(next); localStorage.setItem('zn-linkup-centers', JSON.stringify(next));
      setCityInput(''); switchCity(name); setMsg(`${name} is open for Link Up. Travelers can link up anywhere; add a real venue to start the map.`);
    } catch { setMsg('City search is offline right now. Try again.'); }
  }
  useEffect(() => { localStorage.setItem('zn-linkup-view', view); }, [view]);
  useEffect(() => { if (profile?.avatar_name) setAvatarName(profile.avatar_name); if (profile?.avatar_key) setAvatarKey(profile.avatar_key); }, [profile]);

  async function load() {
    if (!user) return;
    const { data, error } = await supabase.from('linkup_venues').select('*').eq('status', 'active').order('name');
    if (error || !data?.length) { setDbReady(false); return; }
    setDbReady(true);
    setVenues(data.map((v, i) => ({ ...v, x: POS[v.slug]?.x || 18 + ((i * 17) % 64), y: POS[v.slug]?.y || 26 + ((i * 13) % 52), color: POS[v.slug]?.color || '#032F60' })));
    const { data: checks } = await supabase.from('linkup_checkins').select('venue_id,user_id,checked_in_at').gt('expires_at', new Date().toISOString()).order('checked_in_at', { ascending: true });
    const c = {}; const first = {}; (checks || []).forEach((x) => { c[x.venue_id] = (c[x.venue_id] || 0) + 1; if (!first[x.venue_id] && x.checked_in_at) first[x.venue_id] = x.checked_in_at; }); setCounts(c); setFirstAt(first);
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
      const map = window.L.map(mapRef.current, { scrollWheelZoom: false }).setView((centers[city] || CENTERS.Lagos), 12);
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
          const lat = v.lat || (centers[city] || CENTERS.Lagos)[0]; const lng = v.lng || (centers[city] || CENTERS.Lagos)[1];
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
      const pts = cityVenues.map((v) => [v.lat || (centers[city] || CENTERS.Lagos)[0], v.lng || (centers[city] || CENTERS.Lagos)[1]]);
      if (pts.length) map.fitBounds(pts, { padding: [85, 85], maxZoom: 13 });
      renderMarkers();
      map.on('zoomend moveend', renderMarkers);
    }
    init().catch(() => {});
    return () => { cancelled = true; if (leafletRef.current) { leafletRef.current.remove(); leafletRef.current = null; } };
  }, [view, city, cityVenues.map((v) => `${v.id}:${v.lat || ''}:${v.lng || ''}:${v.count}:${(v.people || []).map((x) => x.id).join(',')}`).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  function useMyCity() {
    if (!navigator.geolocation) { setMsg('Location is not available on this device. Choose any city.'); return; }
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      try {
        const r = await fetch(`https://photon.komoot.io/reverse?lat=${latitude}&lon=${longitude}`);
        const j = await r.json(); const props = j.features?.[0]?.properties || {};
        const name = props.city || props.name || 'My city';
        const next = { ...centers, [name]: [latitude, longitude] }; setCenters(next); localStorage.setItem('zn-linkup-centers', JSON.stringify(next));
        switchCity(name); setMsg(`You are in ${name}. Showing your city only, exact location never shared.`);
      } catch { setMsg('Could not name your city. Choose any city manually.'); }
    }, () => setMsg('Location permission declined. Choose any city manually.'), { timeout: 8000 });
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
    // One active check-in only: leaving everywhere else first.
    await supabase.from('linkup_checkins').delete().eq('user_id', user.id).neq('venue_id', venue.id);
    const { error } = await supabase.from('linkup_checkins').upsert({ user_id: user.id, venue_id: venue.id, visibility: 'members', expires_at: expires }, { onConflict: 'user_id,venue_id' });
    if (error) { setMsg(error.message); return; }
    setGoing((g) => g.filter((x) => x.id !== venue.id)); setHistory((h) => [{ id: venue.id, name: venue.name, city: venue.city, at: new Date().toISOString() }, ...h.filter((x) => x.id !== venue.id)].slice(0, 30)); setMsg(`Checked in at ${venue.name}. One place at a time, your avatar joins the bubble tonight.`); load();
  }
  async function leave(venue){ if(!user||!dbReady)return; await supabase.from('linkup_checkins').delete().eq('user_id',user.id).eq('venue_id',venue.id); setSelected(null); setMsg(`Left ${venue.name}. You are invisible there.`); load(); }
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
    const center = (centers[city] || CENTERS.Lagos);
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
      <Seo title="Link Up" description="Link up with your people tonight. Venue bubbles, adult avatars and verified plans, in any city." />
      <div className="container">
        <div className="section-head"><span className="kicker">Link Up</span><h1>Link up with your people tonight.</h1>
        <p>Public venues, small groups, same vibe. Never dating, never a crowd. Signed-in members only, exact location never shared.</p></div>
        {!user && <div className="card linkup__gate"><strong>Members only.</strong><p>Join free, become one of the People, name your avatar, then Link Up.</p><Link className="btn btn--amber" to="/join?next=/link-up">Join free</Link></div>}
        <div className="linkup__controls" role="group" aria-label="City">
          {['Lagos', 'Kigali', 'Barcelona'].map((c) => <button key={c} type="button" className={city === c ? 'is-on' : ''} onClick={() => switchCity(c)}>{c}</button>)}
          {!['Lagos','Kigali','Barcelona'].includes(city) && <button type="button" className="is-on">{city}</button>}
          <span className="linkup-city-search"><input aria-label="Choose any city" placeholder="Any city, e.g. Barcelona" value={cityInput} onChange={(e) => setCityInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && chooseAnyCity()} /><button type="button" onClick={chooseAnyCity}>Go</button></span>
          <button type="button" onClick={useMyCity}>Use my city</button><span className="linkup__toggle"><button type="button" className={view === 'map' ? 'is-on' : ''} onClick={() => setView('map')}>Map</button><button type="button" className={view === 'grid' ? 'is-on' : ''} onClick={() => setView('grid')}>Grid</button></span>
        </div>
        <div className="linkup-tabs" role="tablist" aria-label="Link Up">
          {[['now', PictoNow, 'Now'], ['going', PictoGoing, 'Going'], ['history', PictoHistory, 'History']].map(([key, Icon, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-on' : ''} onClick={() => { setTab(key); setSelected(null); }}><Icon /><span>{label}</span></button>))}
        </div>
        {tab === 'going' && <div className="card linkup-panel"><h2>Going</h2>{going.length ? going.map((v) => <p key={v.id}><strong>{v.name}</strong> · {v.city} <button type="button" className="btn btn--outline" onClick={() => setGoing((g) => g.filter((x) => x.id !== v.id))}>Remove</button></p>) : <p>No plans yet. Tap the Going pictogram on a venue to save it for later.</p>}</div>}
        {tab === 'history' && <div className="card linkup-panel"><h2>History</h2>{history.length ? history.map((v) => <p key={v.id + v.at}><strong>{v.name}</strong> · {v.city} · {new Date(v.at).toLocaleString()}</p>) : <p>Places you checked in will show here, separate from Now.</p>}</div>}
        <div ref={mapRef} className="linkup-map" style={{ display: tab === 'now' && view === 'map' ? 'block' : 'none' }} aria-label={`${city} venue map`} />
        {tab === 'now' && view === 'grid' && (
          <div className="linkup-grid">{!cityVenues.length && <article className="card linkup-venue"><h3>No venues in {city} yet</h3><p>Be the first to add a real venue below. Travelers build the map anywhere.</p></article>}{cityVenues.map((v) => (
            <article key={v.id} className="card linkup-venue linkup-venue--tap" role="button" tabIndex={0} aria-label={`Open ${v.name}`} onClick={() => setSelected(v)} onKeyDown={(e) => e.key === 'Enter' && setSelected(v)}><b className="linkup-venue__count" style={{ background: v.color }}>{v.count}</b>
              <h3>{v.name}</h3><Faces people={v.people} /><p>{v.area}, {v.city}<br />{v.count ? `${v.count} here now` : 'No one here yet'}</p><span className="tag">{v.category}</span>
              <span className="linkup-actions" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="linkup-action is-main" onClick={() => checkIn(v)}><PictoHere /><span>{v.count ? 'I am here' : 'Be first'}</span></button>
                <button type="button" className="linkup-action" aria-label={`Going to ${v.name} later`} onClick={() => { setGoing((g) => [{ id: v.id, name: v.name, city: v.city }, ...g.filter((x) => x.id !== v.id)]); setMsg(`Saved ${v.name} under Going.`); }}><PictoGoing /><span>Going</span></button>
                {!v.count && <button type="button" className="linkup-action" aria-label={`Notify me about ${v.name}`} onClick={() => notifyMe(v)}><PictoBell /><span>Notify</span></button>}
              </span></article>))}
          </div>
        )}
        {selected && <div className="card linkup-detail"><h2>{selected.name}</h2><p>{selected.area}, {selected.city} · {selected.category} · {counts[selected.id] || 0} checked in</p>
          <Faces people={peopleByVenue[selected.id] || selected.people || []} max={12} /><p>{(peopleByVenue[selected.id] || []).length ? 'Checked in now. Group connection in a public venue.' : 'Adult avatars inside appear here after check-in. Group connection in a public venue.'}</p>
          {firstAt[selected.id] && <p className="muted">First checked in {new Date(firstAt[selected.id]).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.</p>}
          <span className="linkup-actions">
          {(peopleByVenue[selected.id]||[]).filter(x=>!x.isOwn).map(person=><button key={person.id} type="button" className="linkup-action" onClick={()=>wave(person,selected)}><PictoWave /><span>Wave {person.avatar_name||''}</span></button>)}
          <button type="button" className="linkup-action is-main" onClick={() => checkIn(selected)}><PictoHere /><span>{(counts[selected.id]||0) ? 'I am here' : 'Be first'}</span></button>
          <button type="button" className="linkup-action" onClick={() => { setGoing((g) => [{ id: selected.id, name: selected.name, city: selected.city }, ...g.filter((x) => x.id !== selected.id)]); setMsg(`Saved ${selected.name} under Going.`); }}><PictoGoing /><span>Going</span></button>
          {(peopleByVenue[selected.id]||[]).some(x=>x.isOwn) && <button type="button" className="linkup-action" onClick={() => leave(selected)}><PictoLeave /><span>Leave</span></button>}
          {!(counts[selected.id]||0) && <button type="button" className="linkup-action" onClick={() => notifyMe(selected)}><PictoBell /><span>Notify</span></button>}
          <a className="linkup-action" href={`https://wa.me/?text=${encodeURIComponent('Link up with me at '+selected.name+' on ZaNiheza: https://zaniheza.com/link-up')}`} target="_blank" rel="noreferrer"><PictoInvite /><span>Invite</span></a>
          <Link className="linkup-action" to={`/feed?city=${city}`}><PictoEvents /><span>Events</span></Link></span></div>}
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
