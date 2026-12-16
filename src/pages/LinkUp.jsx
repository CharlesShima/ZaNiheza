import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { LINKUP_AVATARS } from '../components/AvatarSetup';
import SinglePlaceField from '../components/SinglePlaceField';
import { enqueue, flushQueue, useConnection } from '../lib/offline';
import { PictoNow, PictoGoing, PictoHistory, PictoBell, PictoWave, PictoLeave, PictoInvite, PictoEvents, PictoHere, PictoFilter, PictoVibeAll, PictoVibeCoffee, PictoVibeCreators, PictoVibeCulture, PictoVibeFood, PictoVibeHiking, PictoVibeNightlife, PictoVibePosh } from '../components/Icons';

const SEED = [
  { id: 'seed-detty', slug: 'detty-december-village-lagos', name: 'Detty December Village', city: 'Lagos', area: 'Lagos', category: 'Nightlife', x: 46, y: 42, color: '#D6336C' },
  { id: 'seed-theatre', slug: 'national-theatre-lagos', name: 'National Theatre', city: 'Lagos', area: 'Iganmu', category: 'Culture', x: 22, y: 30, color: '#FEAC2C' },
  { id: 'seed-eko', slug: 'eko-convention-centre', name: 'Eko Convention Centre', city: 'Lagos', area: 'Victoria Island', category: 'Posh', x: 74, y: 34, color: '#6C4FD8' },
  { id: 'seed-lekki', slug: 'lekki-leisure-lake', name: 'Lekki Leisure Lake', city: 'Lagos', area: 'Lekki', category: 'Hiking', x: 66, y: 72, color: '#2E7D4F' },
  { id: 'seed-bk', slug: 'bk-arena-kigali', name: 'BK Arena', city: 'Kigali', area: 'Remera', category: 'Culture', x: 68, y: 38, color: '#C65D3B' },
  { id: 'seed-camp', slug: 'camp-kigali', name: 'Camp Kigali', city: 'Kigali', area: 'Kiyovu', category: 'Culture', x: 38, y: 44, color: '#D6336C' },
  { id: 'seed-zaria', slug: 'zaria-court-kigali', name: 'Zaria Court', city: 'Kigali', area: 'Kigali', category: 'Food', x: 52, y: 66, color: '#FEAC2C' },
  { id: 'seed-onomo', slug: 'onomo-hotel-kigali', name: 'ONOMO Hotel', city: 'Kigali', area: 'Kigali', category: 'Posh', x: 28, y: 70, color: '#6C4FD8' },
];
const POS = Object.fromEntries(SEED.map((v) => [v.slug, v]));
// One spine, three jobs: vibe is the mood, community is the people who
// share it, venue is where that vibe happens. Venues/filters always use
// vibe words (Food, Culture); communities use people words (Foodies).
// Accent + pictogram match the People top row exactly (lib/categories.js),
// so a vibe looks identical on People, Link Up filter, picker and cards.
const VIBES7 = [
  { name: 'Nightlife', community: 'Nightlife', group: 'nightlife', accent: '#D6336C', ink: '#fff', Icon: PictoVibeNightlife },
  { name: 'Food', community: 'Foodies', group: 'food', accent: '#FEAC2C', ink: '#021C3A', Icon: PictoVibeFood },
  { name: 'Culture', community: 'Cultural enthusiasts', group: 'culture', accent: '#C65D3B', ink: '#fff', Icon: PictoVibeCulture },
  { name: 'Coffee', community: 'Coffee mates', group: 'coffee', accent: '#7B4B2A', ink: '#fff', Icon: PictoVibeCoffee },
  { name: 'Hiking', community: 'Hikers', group: 'hikes', accent: '#2E7D4F', ink: '#fff', Icon: PictoVibeHiking },
  { name: 'Posh', community: 'Posh', group: 'posh', accent: '#C9A227', ink: '#021C3A', Icon: PictoVibePosh },
  { name: 'Creators', community: 'Creators', group: 'creators', accent: '#6C4FD8', ink: '#fff', Icon: PictoVibeCreators },
];
// Retags applied in-app now (DB rows follow via migration SQL):
// library is Culture, never Nightlife; people-words become vibe words.
const RETAG = { 'vancouver-public-library-vancouver': 'Culture', 'lekki-leisure-lake': 'Hiking', 'zaria-court-kigali': 'Food', 'onomo-hotel-kigali': 'Posh' };
const vibeOf = (v) => RETAG[v.slug] || ({ Foodies: 'Food', Hikers: 'Hiking', 'Photography & content': 'Creators' }[v.category] || v.category || 'Culture');
const communityOf = (vibe) => VIBES7.find((x) => x.name === vibe) || VIBES7[2];
// Smart suggestion from the place name: pre-selected for one-tap confirm,
// never silently decided. No match means the person must pick.
function suggestVibe(text) {
  const t = ` ${String(text || '').toLowerCase()} `;
  const rules = [
    ['Coffee', /caf|coffee|espresso|roaster/],
    ['Culture', /library|museum|theat|gallery|palace|church|mosque|temple|book|arena|stadium|monument|heritage|cultural/],
    ['Food', /restaurant|market|bakery|grill|kitchen|food|eatery|diner|bistro|chop|amala|suya/],
    ['Nightlife', /club|bar |lounge|pub|disco|night|live music|village/],
    ['Posh', /hotel|rooftop|resort|spa|convention|suites/],
    ['Hiking', /park|trail|lake|beach|mountain|garden|forest|waterfall|hill|falls/],
    ['Creators', /studio|creator|cowork|hub|photo/],
  ];
  return rules.find(([, re]) => re.test(t))?.[0] || '';
}


const CENTERS = { Lagos: [6.47, 3.42], Kigali: [-1.95, 30.08], Vancouver: [49.2827, -123.1207], Accra: [5.6, -0.19], Nairobi: [-1.29, 36.82], Barcelona: [41.387, 2.17] };
// One-tap cities: switching must never depend on typing, Photon being up,
// or location permission. Vancouver first: Charles tests Link Up there.
const QUICK_CITIES = ['Vancouver', 'Kigali', 'Lagos', 'Accra', 'Nairobi'];
// A remembered city only holds while you are plausibly still there. Farther
// than this from it, Link Up asks instead of silently staying (Charles at
// Vancouver Public Library, map stuck on Kigali, 16 Dec 2026).
const FAR_KM = 75;
const AVATAR_SRC = Object.fromEntries(LINKUP_AVATARS.map(([k, , src]) => [k, src]));
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Nearby radius for map panning: Greater Vancouver subdivisions
// (Burnaby, Coquitlam, Richmond...) are one Link Up area, so venues
// within this radius of where the map is looking stay on the map.
const NEARBY_KM = 35;
const kmBetween = (aLat, aLng, bLat, bLng) => {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat); const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function Faces({ people = [], max = 3, teaser = false, count = 0 }) {
  if (teaser) {
    const total = count || people.length;
    if (!total) return null;
    const shown = Math.min(total, max); const extra = Math.max(0, total - shown);
    const keys = ['nightlife-woman', 'culture-woman', 'coffee-man', 'foodie-man'];
    return <span className="linkup-faces linkup-faces--teaser" aria-label={`${total} members checked in. Join free to see who.`}>{Array.from({ length: shown }, (_, i) => (
      <img key={i} src={AVATAR_SRC[keys[i % keys.length]] || AVATAR_SRC['nightlife-woman']} alt="" aria-hidden="true" />
    ))}{extra > 0 && <b>+{extra}</b>}</span>;
  }
  const shown = people.slice(0, max); const extra = Math.max(0, people.length - shown.length);
  if (!people.length) return null;
  return <span className="linkup-faces" aria-label={`${people.length} checked in`}>{shown.map((person) => (
    <img key={person.id} className={person.isOwn ? 'is-own' : ''} src={AVATAR_SRC[person.avatar_key] || AVATAR_SRC['nightlife-woman']} alt={person.isOwn ? 'You' : (person.avatar_name || 'Member')} title={person.isOwn ? 'You' : (person.avatar_name || 'Member')} />
  ))}{extra > 0 && <b>+{extra}</b>}</span>;
}
export default function LinkUp() {
  const { user, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const { venueSlug: pathVenueSlug } = useParams();
  const sharedVenueSlug = pathVenueSlug || searchParams.get('venue') || '';
  const sharedCity = searchParams.get('city') || searchParams.get('c') || '';
  const [city, setCity] = useState(() => sharedCity || localStorage.getItem('zn-linkup-city') || 'Lagos');
  const [view, setView] = useState(() => localStorage.getItem('zn-linkup-view') || 'map');
  const cachedLinkUp = (() => { try { return JSON.parse(localStorage.getItem('zn-linkup-cache') || 'null'); } catch { return null; } })();
  const [venues, setVenues] = useState(cachedLinkUp?.venues?.length ? cachedLinkUp.venues : SEED);
  const [cachedAt, setCachedAt] = useState(cachedLinkUp?.at || null);
  const conn = useConnection();
  const [counts, setCounts] = useState(cachedLinkUp?.counts || {});
  const [peopleByVenue, setPeopleByVenue] = useState(cachedLinkUp?.peopleByVenue || {});
  const [dbReady, setDbReady] = useState(false);
  const [selected, setSelected] = useState(null);
  const [optIn, setOptIn] = useState(() => localStorage.getItem('zn-linkup-optin') === '1');
  const [avatarName, setAvatarName] = useState(() => localStorage.getItem('zn-avatar-name') || '');
  const [avatarKey, setAvatarKey] = useState(() => localStorage.getItem('zn-avatar-key') || 'nightlife-woman');
  const [msg, setMsg] = useState(''); const [setupOpen, setSetupOpen] = useState(false); const [joinPrompt, setJoinPrompt] = useState(null);
  const [tab, setTab] = useState('now'); const [cityInput, setCityInput] = useState(() => sharedCity || localStorage.getItem('zn-linkup-city') || 'Lagos');
  const [centers, setCenters] = useState(() => { try { return { ...CENTERS, ...JSON.parse(localStorage.getItem('zn-linkup-centers') || '{}') }; } catch { return CENTERS; } });
  const [going, setGoing] = useState(() => { try { return JSON.parse(localStorage.getItem('zn-linkup-going') || '[]'); } catch { return []; } });
  const [history, setHistory] = useState(() => { try { return JSON.parse(localStorage.getItem('zn-linkup-history') || '[]'); } catch { return []; } });
  const [firstAt, setFirstAt] = useState({});
  const [ownVenueId, setOwnVenueId] = useState(null);
  const [chrome, setChrome] = useState(true); const chromeTimer = useRef(null); const preservedViewRef = useRef(null);
  // Full-view map, profile style: controls overlay the map, are seen once,
  // then glide out after a selection for a clean view. A handle pill stays
  // visible to pull them back.
  function glideOut(delay = 1100) { clearTimeout(chromeTimer.current); chromeTimer.current = setTimeout(() => { setChrome(false); setFilterOpen(false); }, delay); }
  function showChrome() { clearTimeout(chromeTimer.current); setChrome(true); glideOut(7000); }
  useEffect(() => { glideOut(7000); return () => clearTimeout(chromeTimer.current); }, []);
  // Area label follows the map: pan from Vancouver to Burnaby and the
  // handle says Burnaby, with nearby venues (radius above) still shown.
  const [areaLabel, setAreaLabel] = useState(city);
  const [mapCenter, setMapCenter] = useState(null);
  const reverseTimerRef = useRef(null); const reverseSeqRef = useRef(0);
  const [presence, setPresence] = useState('all'); const [vibeFilter, setVibeFilter] = useState('All vibes');
  const [venueQuery, setVenueQuery] = useState(''); const [filterOpen, setFilterOpen] = useState(false);
  const [detectedCity, setDetectedCity] = useState(null); const [geoStatus, setGeoStatus] = useState('idle');
  const [newVenue, setNewVenue] = useState('');
  const [venuePick, setVenuePick] = useState(null); const [newVibe, setNewVibe] = useState(''); const [vibeTouched, setVibeTouched] = useState(false); const [waves,setWaves]=useState(()=>JSON.parse(localStorage.getItem('zn-waves')||'[]')); const [notify,setNotify]=useState(()=>JSON.parse(localStorage.getItem('zn-linkup-notify')||'[]'));

  useEffect(() => { localStorage.setItem('zn-linkup-city', city); }, [city]);
  // Status messages are temporary: they fade away on their own instead of
  // sitting on Now forever ("Left Vancouver Public Library").
  useEffect(() => { if (!msg) return undefined; const id = setTimeout(() => setMsg(''), 4500); return () => clearTimeout(id); }, [msg]);
  const suggestedVibe = suggestVibe(venuePick?.name || newVenue);
  useEffect(() => { if (!vibeTouched) setNewVibe(suggestedVibe); }, [suggestedVibe, vibeTouched]);
  // Bottom sheets close with Escape, like the apps people already know.
  useEffect(() => { const onKey = (e) => { if (e.key === 'Escape') { setSelected(null); setSetupOpen(false); setJoinPrompt(null); } }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, []);
  useEffect(() => { localStorage.setItem('zn-linkup-going', JSON.stringify(going)); }, [going]);
  useEffect(() => { localStorage.setItem('zn-linkup-history', JSON.stringify(history)); }, [history]);
  function switchCity(next) { setSelected(null); setMsg(''); setCity(next); setAreaLabel(next); setMapCenter(null); preservedViewRef.current = null; }
  // After a user pan, name the area under the map center (Photon
  // reverse, city/subdivision only) and load venues near that center.
  function onMapPanned(center) {
    setMapCenter({ lat: center.lat, lng: center.lng });
    // Instant label from cache (rounded ~1km grid), refresh in background.
    const key = `${center.lat.toFixed(2)},${center.lng.toFixed(2)}`;
    let cache = {}; try { cache = JSON.parse(localStorage.getItem('zn-area-cache') || '{}'); } catch {}
    if (cache[key]) setAreaLabel(cache[key]);
    const seq = ++reverseSeqRef.current;
    clearTimeout(reverseTimerRef.current);
    reverseTimerRef.current = setTimeout(async () => {
      try {
        const r = await fetch(`https://photon.komoot.io/reverse?lat=${center.lat}&lon=${center.lng}&limit=1`);
        const j = await r.json(); const props = j.features?.[0]?.properties || {};
        const name = props.city || props.locality || props.district || props.name;
        if (name) { cache[key] = name; const keys = Object.keys(cache); if (keys.length > 200) delete cache[keys[0]]; try { localStorage.setItem('zn-area-cache', JSON.stringify(cache)); } catch {} }
        if (name && seq === reverseSeqRef.current) setAreaLabel(name);
      } catch { /* keep the last area label */ }
    }, 250);
  }
  // City default order: a shared venue/city link wins outright. Otherwise
  // geolocation is checked on EVERY visit, even when a city was typed by
  // hand before: a remembered manual city (zn-linkup-city-manual) used to
  // switch geolocation off forever, so the map stayed on Kigali while
  // Charles stood in Vancouver. Now: no manual city -> detected city wins;
  // manual city but you are far from it -> a prompt offers the switch and
  // Stay is remembered for a day; manual city and you are near it -> left
  // alone. Exact coordinates are never stored or shared: Photon reverse
  // gives the city name, the map centers on the city, not the person.
  const sharedLinkRef = useRef(Boolean(sharedCity || sharedVenueSlug));
  const manualCityRef = useRef(!sharedLinkRef.current && localStorage.getItem('zn-linkup-city-manual') === '1');
  const geoSucceededRef = useRef(false);
  const profileFallbackRef = useRef(false);
  const [geoSettled, setGeoSettled] = useState(() => sharedLinkRef.current);
  const cityRef = useRef(city); cityRef.current = city;
  const centersRef = useRef(centers); centersRef.current = centers;
  function applyCity(name, lat, lng) {
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      setCenters((prev) => { const next = { ...prev, [name]: [lat, lng] }; localStorage.setItem('zn-linkup-centers', JSON.stringify(next)); return next; });
    }
    setCityInput(name); switchCity(name);
  }
  async function lookupCityCenter(name, countryCode, country) {
    const q = country ? `${name}, ${country}` : name;
    const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5&layer=city`);
    const j = await r.json(); const features = j.features || [];
    const f = features.find((x) => norm(x.properties.name) === norm(name) && (!countryCode || x.properties.countrycode === countryCode))
      || features.find((x) => countryCode && x.properties.countrycode === countryCode) || features[0];
    if (!f) return null;
    const [lng, lat] = f.geometry.coordinates;
    return { name: f.properties.name || name, lat, lng };
  }
  function chooseQuickCity(name) {
    manualCityRef.current = true; localStorage.setItem('zn-linkup-city-manual', '1');
    setDetectedCity(null); applyCity(name, ...CENTERS[name]); setMsg(`Showing ${name}`);
  }
  async function chooseAnyCity() {
    const q = cityInput.trim(); if (!q) return;
    try {
      const found = await lookupCityCenter(q);
      if (!found) { setMsg(`Could not find ${q}. Try another spelling, or tap a city below.`); return; }
      manualCityRef.current = true; localStorage.setItem('zn-linkup-city-manual', '1');
      setDetectedCity(null); applyCity(found.name, found.lat, found.lng); setMsg(`Showing ${found.name}`);
    } catch { setMsg('City search is offline right now. Tap a city below, or try again.'); }
  }
  // Reverse-geocode to a city. Photon down or no city in the answer falls
  // back to the nearest known Link Up city, so detection still works.
  async function resolveDetectedCity(pos) {
    const { latitude: lat, longitude: lng } = pos.coords;
    try {
      const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=1`);
      const j = await r.json(); const p = j.features?.[0]?.properties || {};
      const name = p.city || p.locality || p.district || p.county || p.name;
      if (name) {
        const found = await lookupCityCenter(name, p.countrycode, p.country).catch(() => null);
        if (found) return found;
        if (CENTERS[name]) return { name, lat: CENTERS[name][0], lng: CENTERS[name][1] };
        // City-area center only (1 decimal, ~11 km): never the exact spot.
        return { name, lat: Math.round(lat * 10) / 10, lng: Math.round(lng * 10) / 10 };
      }
    } catch { /* fall through to nearest known city */ }
    const near = Object.entries(CENTERS).map(([name, c]) => ({ name, lat: c[0], lng: c[1], km: kmBetween(lat, lng, c[0], c[1]) }))
      .filter((x) => x.km <= 100).sort((a, b) => a.km - b.km)[0];
    if (near) return near;
    throw new Error('no city');
  }
  function detectCity(userInitiated = false) {
    if (!navigator.geolocation) {
      setGeoStatus('unavailable'); setGeoSettled(true);
      if (userInitiated) setMsg('Location is not available in this browser. Tap a city below.');
      return;
    }
    setGeoStatus('checking');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const found = await resolveDetectedCity(pos);
        geoSucceededRef.current = true; setGeoStatus('done'); setGeoSettled(true);
        const remembered = cityRef.current;
        const rememberedCenter = centersRef.current[remembered] || CENTERS[remembered];
        const farKm = rememberedCenter ? kmBetween(pos.coords.latitude, pos.coords.longitude, rememberedCenter[0], rememberedCenter[1]) : Infinity;
        const different = norm(found.name) !== norm(remembered);
        if (!userInitiated && manualCityRef.current && different && farKm > FAR_KM) {
          let dismissed = null; try { dismissed = JSON.parse(localStorage.getItem('zn-linkup-geo-dismissed') || 'null'); } catch {}
          if (dismissed?.pair === `${found.name}|${remembered}` && Date.now() - dismissed.at < 86400000) return;
          setDetectedCity(found); showChrome();
          return;
        }
        if (!userInitiated && manualCityRef.current) return; // near the remembered city: leave it
        manualCityRef.current = false; localStorage.removeItem('zn-linkup-city-manual');
        setDetectedCity(null); applyCity(found.name, found.lat, found.lng);
        setMsg(`Showing ${found.name}`);
      } catch {
        setGeoStatus('unavailable'); setGeoSettled(true);
        if (userInitiated) setMsg('Could not work out your city. Tap a city below.');
      }
    }, (err) => {
      setGeoStatus(err?.code === 1 ? 'denied' : 'unavailable'); setGeoSettled(true);
      if (userInitiated) setMsg(err?.code === 1
        ? 'Location is off for ZaNiheza. Allow location in your browser settings, or tap Vancouver below.'
        : 'Location timed out. Tap a city below, or try Use my location again.');
    }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
  }
  function acceptDetectedCity() {
    if (!detectedCity) return;
    manualCityRef.current = false; localStorage.removeItem('zn-linkup-city-manual');
    localStorage.removeItem('zn-linkup-geo-dismissed');
    applyCity(detectedCity.name, detectedCity.lat, detectedCity.lng);
    setMsg(`Showing ${detectedCity.name}`); setDetectedCity(null); glideOut(2500);
  }
  function stayInRememberedCity() {
    if (detectedCity) {
      try { localStorage.setItem('zn-linkup-geo-dismissed', JSON.stringify({ pair: `${detectedCity.name}|${cityRef.current}`, at: Date.now() })); } catch {}
    }
    setDetectedCity(null); glideOut(2500);
  }
  useEffect(() => { if (!sharedLinkRef.current) detectCity(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!geoSettled || geoSucceededRef.current || manualCityRef.current || sharedLinkRef.current || profileFallbackRef.current) return;
    const home = profile?.home_city?.trim(); if (!home) return;
    profileFallbackRef.current = true;
    lookupCityCenter(home, null, profile?.country)
      .then((found) => { if (manualCityRef.current) return; if (found) applyCity(found.name, found.lat, found.lng); else applyCity(home); })
      .catch(() => { if (!manualCityRef.current) applyCity(home); });
  }, [profile, geoSettled]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { localStorage.setItem('zn-linkup-view', view); }, [view]);
  useEffect(() => { if (profile?.avatar_name) setAvatarName(profile.avatar_name); if (profile?.avatar_key) setAvatarKey(profile.avatar_key); }, [profile]);

  async function load() {
    if (!user) {
      // Signed-out teaser: venues and counts only, never member
      // identities. Cached people from a signed-in session are dropped.
      setPeopleByVenue({});
      const { data } = await supabase.from('linkup_venues').select('id,slug,name,city,area,category,lat,lng').eq('status', 'active').order('name');
      if (data?.length) {
        setVenues(data.map((v, i) => ({ ...v, category: vibeOf(v), x: POS[v.slug]?.x || 18 + ((i * 17) % 64), y: POS[v.slug]?.y || 26 + ((i * 13) % 52), color: POS[v.slug]?.color || '#032F60' })));
      }
      const { data: teaserCounts } = await supabase.rpc('linkup_teaser_counts');
      if (Array.isArray(teaserCounts)) {
        const c = {}; teaserCounts.forEach((x) => { c[x.venue_id] = Number(x.here_count) || 0; }); setCounts(c);
      }
      return;
    }
    const { data, error } = await supabase.from('linkup_venues').select('*').eq('status', 'active').order('name');
    if (error || !data?.length) { setDbReady(false); return; }
    setDbReady(true);
    setVenues(data.map((v, i) => ({ ...v, category: vibeOf(v), x: POS[v.slug]?.x || 18 + ((i * 17) % 64), y: POS[v.slug]?.y || 26 + ((i * 13) % 52), color: POS[v.slug]?.color || '#032F60' })));
    const { data: settings } = await supabase.from('linkup_settings').select('opted_in,paused').eq('user_id', user.id).maybeSingle();
    if (settings) { const on = Boolean(settings.opted_in && !settings.paused); setOptIn(on); localStorage.setItem('zn-linkup-optin', on ? '1' : '0'); }
    const { data: checks } = await supabase.from('linkup_checkins').select('venue_id,user_id,checked_in_at').gt('expires_at', new Date().toISOString()).order('checked_in_at', { ascending: true });
    // One active check-in per person: if duplicate rows exist, latest wins,
    // so nobody ever shows at two venues at once.
    const latestByUser = new Map();
    (checks || []).forEach((x) => { const prev = latestByUser.get(x.user_id); if (!prev || new Date(x.checked_in_at || 0) >= new Date(prev.checked_in_at || 0)) latestByUser.set(x.user_id, x); });
    const activeChecks = [...latestByUser.values()].sort((a, b) => new Date(a.checked_in_at || 0) - new Date(b.checked_in_at || 0));
    const c = {}; const first = {}; activeChecks.forEach((x) => { c[x.venue_id] = (c[x.venue_id] || 0) + 1; if (!first[x.venue_id] && x.checked_in_at) first[x.venue_id] = x.checked_in_at; }); setCounts(c); setFirstAt(first);
    const ids = [...new Set(activeChecks.map((x) => x.user_id))];
    let profilesById = {};
    if (ids.length) {
      const { data: people } = await supabase.from('profiles').select('id,avatar_name,avatar_key').in('id', ids);
      profilesById = Object.fromEntries((people || []).map((x) => [x.id, x]));
    }
    const grouped = {};
    activeChecks.forEach((x) => {
      const isOwn = x.user_id === user.id;
      const person = { id: x.user_id, isOwn, avatar_name: isOwn ? (profile?.avatar_name || localStorage.getItem('zn-avatar-name') || 'You') : profilesById[x.user_id]?.avatar_name, avatar_key: isOwn ? (profile?.avatar_key || localStorage.getItem('zn-avatar-key') || 'nightlife-woman') : profilesById[x.user_id]?.avatar_key };
      (grouped[x.venue_id] ||= []).push(person);
    });
    Object.values(grouped).forEach((list) => list.sort((a, b) => Number(b.isOwn) - Number(a.isOwn) || String(a.avatar_name || '').localeCompare(String(b.avatar_name || ''))));
    setPeopleByVenue(grouped);
    const at = new Date().toISOString(); setCachedAt(at);
    try { localStorage.setItem('zn-linkup-cache', JSON.stringify({ at, venues: data.map((v, i) => ({ ...v, category: vibeOf(v), x: POS[v.slug]?.x || 18 + ((i * 17) % 64), y: POS[v.slug]?.y || 26 + ((i * 13) % 52), color: POS[v.slug]?.color || '#032F60' })), counts: c, peopleByVenue: grouped })); } catch { /* storage full */ }
  }
  useEffect(() => { flushQueue().then(load); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Venues in the city plus venues near it (Burnaby/Richmond count as
  // Vancouver Link Up) from the first paint, not only after a map pan.
  const allCityVenues = useMemo(() => {
    const anchor = mapCenter || (centers[city] ? { lat: centers[city][0], lng: centers[city][1] } : null);
    return venues.filter((v) => v.city === city
      || (anchor && v.lat != null && v.lng != null && kmBetween(anchor.lat, anchor.lng, Number(v.lat), Number(v.lng)) <= NEARBY_KM))
      .map((v) => ({ ...v, count: counts[v.id] || 0, people: peopleByVenue[v.id] || [] })).sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name)) || String(a.id).localeCompare(String(b.id)));
  }, [venues, city, centers, mapCenter, counts, peopleByVenue]);
  // Presence (who is there) and Vibe (what kind of place) are two
  // questions; they combine: "People here + Culture in Kigali".
  const cityVenues = useMemo(() => allCityVenues.filter((v) =>
    (presence === 'all' || v.count > 0)
    && (vibeFilter === 'All vibes' || vibeOf(v) === vibeFilter)
    && (!venueQuery.trim() || norm(`${v.name} ${v.area || ''} ${vibeOf(v)}`).includes(norm(venueQuery)))), [allCityVenues, presence, vibeFilter, venueQuery]);
  // Shared venue link (/link-up?venue=slug&city=...): open that venue directly.
  useEffect(() => {
    if (!sharedVenueSlug) return;
    const match = allCityVenues.find((v) => v.slug === sharedVenueSlug)
      || venues.find((v) => v.slug === sharedVenueSlug);
    if (!match) return;
    if (match.city && match.city !== city) { setCityInput(match.city); setCity(match.city); }
    setSelected((prev) => prev?.id === match.id ? prev : { ...match, count: counts[match.id] || 0, people: peopleByVenue[match.id] || [] });
  }, [sharedVenueSlug, allCityVenues]); // eslint-disable-line react-hooks/exhaustive-deps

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
      const preserved = preservedViewRef.current?.city === city ? preservedViewRef.current : null;
      const map = window.L.map(mapRef.current, { scrollWheelZoom: false, zoomControl: false }).setView(preserved?.center || (centers[city] || CENTERS.Lagos), preserved?.zoom || 12);
      window.L.control.zoom({ position: 'bottomright' }).addTo(map);
      leafletRef.current = map;
      window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
      const layer = window.L.layerGroup().addTo(map);
      const bubbleHtml = (v) => {
        if (!user) return `<span class="linkup-bubble-pin linkup-bubble-pin--teaser"><b>${v.count || '◎'}</b></span><span class="linkup-pin-label">${esc(v.name)}</span>`;
        const shown = (v.people || []).slice(0, 3);
        const extra = Math.max(0, (v.people || []).length - shown.length);
        const faces = shown.map((person) => `<img class="${person.isOwn ? 'is-own' : ''}" src="${esc(AVATAR_SRC[person.avatar_key] || AVATAR_SRC['nightlife-woman'])}" alt="" title="${esc(person.isOwn ? 'You' : (person.avatar_name || 'Member'))}" />`).join('');
        const own = shown.some((person) => person.isOwn) ? '<em>YOU</em>' : '';
        return `<span class="linkup-bubble-pin" style="background:${esc(v.color)}">${faces || `<b>${v.count || '◎'}</b>`}${extra ? `<b class="linkup-bubble-more">+${extra}</b>` : ''}${own}</span><span class="linkup-pin-label">${esc(v.name)}</span>`;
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
            const icon = window.L.divIcon({ className: 'linkup-leaflet-icon', html: bubbleHtml(v), iconSize: [128, 92], iconAnchor: [64, 30] });
            window.L.marker([cluster.lat, cluster.lng], { icon }).addTo(layer).on('click', () => setSelected(v));
          } else {
            const people = cluster.venues.reduce((n, v) => n + (v.count || 0), 0);
            const icon = window.L.divIcon({ className: 'linkup-leaflet-icon linkup-cluster-icon', html: `<span class="linkup-bubble-pin linkup-cluster-pin"><b>${cluster.venues.length}</b></span><span class="linkup-pin-label">${cluster.venues.length} venues${people ? ` · ${people} here` : ''}</span>`, iconSize: [128, 92], iconAnchor: [64, 30] });
            window.L.marker([cluster.lat, cluster.lng], { icon }).addTo(layer).on('click', () => frameVenues(cluster.venues, 16));
          }
        });
      };
      function frameVenues(list, maxZoom) {
        const pts = list.filter((v) => Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lng)) && v.lat != null && v.lng != null)
          .map((v) => [Number(v.lat), Number(v.lng)]);
        if (!pts.length) { map.setView((centers[city] || CENTERS.Lagos), 12); return; }
        const bounds = window.L.latLngBounds(pts);
        if (bounds.getNorthEast().equals(bounds.getSouthWest())) { map.setView(pts[0], Math.min(16, Math.max(map.getZoom() + 2, 14))); return; }
        // Generous padding: pin bubbles are 128px wide with the venue
        // label underneath, so edge pins need room or labels clip off
        // the side / under the bottom navigation after a cluster tap.
        map.fitBounds(bounds, { paddingTopLeft: [84, 72], paddingBottomRight: [84, 116], maxZoom });
      }
      map.invalidateSize();
      if (!preserved) frameVenues(cityVenues, 13);
      renderMarkers();
      // Re-frame once layout settles (full-height map on phones), so no pin
      // is left outside or below the visible map. After a user pan the
      // view is preserved instead, so nearby-venue updates never yank
      // the map back to the city center.
      requestAnimationFrame(() => { if (!cancelled && leafletRef.current === map) { map.invalidateSize(); if (!preserved) frameVenues(cityVenues, 13); renderMarkers(); } });
      let userDrag = false;
      map.on('dragstart', () => { userDrag = true; });
      map.on('zoomend', renderMarkers);
      map.on('moveend', () => {
        renderMarkers();
        preservedViewRef.current = { city, center: map.getCenter(), zoom: map.getZoom() };
        if (userDrag) { userDrag = false; onMapPanned(map.getCenter()); }
      });
    }
    init().catch(() => {});
    return () => { cancelled = true; if (leafletRef.current) { leafletRef.current.remove(); leafletRef.current = null; } };
  }, [view, city, user, cityVenues.map((v) => `${v.id}:${v.lat || ''}:${v.lng || ''}:${v.count}:${(v.people || []).map((x) => x.id).join(',')}`).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  async function saveSettings(nextOptIn) {
    setOptIn(nextOptIn); localStorage.setItem('zn-linkup-optin', nextOptIn ? '1' : '0');
    if (user && dbReady) await supabase.from('linkup_settings').upsert({ user_id: user.id, opted_in: nextOptIn, auto_city_visible: nextOptIn, city, paused: !nextOptIn });
    setMsg(nextOptIn ? `Open in ${city}` : 'Paused');
  }
  // Here / Going / Leave are one state, never two at once: exactly one
  // lights up. Here wins over Going, Going only lights when not here,
  // and Leave only exists (lit) while here.
  const isHere = (venue) => ownVenueId === venue.id || (peopleByVenue[venue.id] || venue.people || []).some((x) => x.isOwn);
  const isGoing = (venue) => !isHere(venue) && going.some((x) => x.id === venue.id);
  function requireJoin(action, venue) {
    if (user) return false;
    setJoinPrompt({ action, venue: venue || null });
    return true;
  }
  function toggleGoing(venue) {
    if (requireJoin('going', venue)) return;
    if (isHere(venue)) { setMsg('You are here now. Tap Leave first, then Going.'); return; }
    if (going.some((x) => x.id === venue.id)) { setGoing((g) => g.filter((x) => x.id !== venue.id)); setMsg(`Removed ${venue.name} from Going.`); return; }
    setGoing((g) => [{ id: venue.id, name: venue.name, city: venue.city }, ...g.filter((x) => x.id !== venue.id)]);
    enqueue({ kind: 'going', userId: user?.id, venueId: venue.id }); setMsg(`Going to ${venue.name}. Saved under Going.`);
  }
  function toggleNotify(venue) {
    if (requireJoin('notify', venue)) return;
    if (notify.includes(venue.id)) { const next = notify.filter((id) => id !== venue.id); setNotify(next); localStorage.setItem('zn-linkup-notify', JSON.stringify(next)); setMsg(`Notify off: ${venue.name}`); return; }
    notifyMe(venue);
  }
  async function checkIn(venue) {
    if (isHere(venue)) { setMsg(`You are here at ${venue.name}.`); return; }
    if (requireJoin('checkin', venue)) return;
    if (!optIn) await saveSettings(true); if(!(profile?.avatar_name||avatarName)){ const fallback=(profile?.name||user.email||'Traveler').split('@')[0].split(' ')[0]; setAvatarName(fallback); localStorage.setItem('zn-avatar-name',fallback); }
    if (!navigator.onLine) { enqueue({ kind: 'checkin', userId: user.id, venueId: venue.id }); setOwnVenueId(venue.id); setGoing((g) => g.filter((x) => x.id !== venue.id)); setMsg(`Saved offline. You are checked in at ${venue.name}, syncs when signal returns.`); return; }
    if (!dbReady) { setMsg('Check-in database setup is pending. Charles runs the Link Up SQL, then this goes live.'); return; }
    const expires = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
    // One active check-in only: leaving everywhere else first.
    const { error: clearError } = await supabase.from('linkup_checkins').delete().eq('user_id', user.id).neq('venue_id', venue.id);
    if (clearError) { setMsg(clearError.message); return; }
    const { error } = await supabase.from('linkup_checkins').upsert({ user_id: user.id, venue_id: venue.id, visibility: 'members', checked_in_at: new Date().toISOString(), expires_at: expires }, { onConflict: 'user_id,venue_id' });
    if (error) { setMsg(error.message); return; }
    setOwnVenueId(venue.id); setGoing((g) => g.filter((x) => x.id !== venue.id)); setHistory((h) => [{ id: venue.id, name: venue.name, city: venue.city, at: new Date().toISOString() }, ...h.filter((x) => x.id !== venue.id)].slice(0, 30)); setMsg(`Checked in at ${venue.name}`); load();
  }
  async function leave(venue){ if(!user)return; if(!navigator.onLine){ enqueue({kind:'leave',userId:user.id,venueId:venue.id}); setOwnVenueId(null); setSelected(null); setMsg(`Saved offline. Left ${venue.name}, syncs when signal returns.`); return; } if(!dbReady)return; await supabase.from('linkup_checkins').delete().eq('user_id',user.id).eq('venue_id',venue.id); setOwnVenueId(null); setPeopleByVenue((prev) => ({ ...prev, [venue.id]: (prev[venue.id] || []).filter((x) => !x.isOwn) })); setCounts((prev) => ({ ...prev, [venue.id]: Math.max(0, (prev[venue.id] || 1) - 1) })); setSelected(null); setMsg(`Left ${venue.name}`); load(); }
  function wave(person,venue){ if (requireJoin('wave', venue)) return; const w={id:Date.now(),name:person.avatar_name||'Member',venue:venue.name,at:new Date().toISOString()}; const next=[w,...waves]; setWaves(next); localStorage.setItem('zn-waves',JSON.stringify(next)); if(navigator.vibrate)navigator.vibrate(80); setMsg(`Wave sent to ${w.name}`); }
  function notifyMe(venue){ if (requireJoin('notify', venue)) return; const next=[...new Set([...notify,venue.id])]; setNotify(next); localStorage.setItem('zn-linkup-notify',JSON.stringify(next)); setMsg(`Notify on: ${venue.name}`); }
  async function addVenue() {
    const typed = newVenue.trim(); if (!typed) return;
    if (!newVibe) { setMsg('Pick the vibe for this venue first.'); return; }
    if (requireJoin('add-venue', null)) return;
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
      name, city: pick?.city || city, area: pick?.city || city, category: newVibe,
      lat: pick?.lat || null, lng: pick?.lng || null,
      source: 'traveler', created_by: user.id, status: pending ? 'pending' : 'active',
    });
    if (error) { setMsg(error.message); return; }
    setNewVenue(''); setVenuePick(null); setNewVibe(''); setVibeTouched(false); setSetupOpen(false);
    if (pending) setMsg(pick ? `${name} is outside ${city}, so it was sent to pending review. It is not live on the map.` : `${name} has no real place match, so it was sent to pending review. It is not live on the map.`);
    else { setMsg(`${name} captured in ${city}. Travelers just built the map.`); load(); }
  }

  // Smart filter (Charles, 15 Dec): seen at a glance over the full-view
  // map. Sliders button top-left opens Presence + search; the vibe
  // pictogram row (same icons/colors as People) is always visible and
  // scrolls sideways. Presence and Vibe combine.
  const activeFilters = (presence !== 'all' ? 1 : 0) + (vibeFilter !== 'All vibes' ? 1 : 0) + (venueQuery.trim() ? 1 : 0);
  const filterBar = (
    <div className="linkup-filter" role="group" aria-label="Filter venues">
      <div className="linkup-filter__row">
        <button type="button" className={`linkup-filter__smart${filterOpen || activeFilters ? ' is-on' : ''}`} aria-expanded={filterOpen} aria-label="Smart filter: presence and venue search" onClick={() => setFilterOpen(!filterOpen)}>
          <PictoFilter /><span>Filter</span>{activeFilters > 0 && <b>{activeFilters}</b>}
        </button>
        <span className="linkup-vibes" role="group" aria-label="Vibe">
          <button type="button" className={`linkup-vibe${vibeFilter === 'All vibes' ? ' is-on' : ''}`} aria-pressed={vibeFilter === 'All vibes'} onClick={() => { setVibeFilter('All vibes'); setSelected(null); glideOut(); }}>
            <span className="linkup-vibe__ring" style={{ background: '#032F60', color: '#FEAC2C' }}><PictoVibeAll /></span><span className="linkup-vibe__label">All vibes</span>
          </button>
          {VIBES7.map((x) => (
            <button key={x.name} type="button" className={`linkup-vibe${vibeFilter === x.name ? ' is-on' : ''}`} aria-pressed={vibeFilter === x.name} aria-label={`${x.name} venues`} onClick={() => { setVibeFilter(vibeFilter === x.name ? 'All vibes' : x.name); setSelected(null); glideOut(); }}>
              <span className="linkup-vibe__ring" style={{ background: x.accent, color: x.ink }}><x.Icon /></span><span className="linkup-vibe__label">{x.name}</span>
            </button>))}
        </span>
      </div>
      {filterOpen && <div className="linkup-filter__panel">
        <span className="linkup-filter__group"><em>Presence</em><span className="linkup-filter__chips">{[['all', 'All venues'], ['people', 'People here']].map(([k, label]) => <button key={k} type="button" className={presence === k ? 'is-on' : ''} aria-pressed={presence === k} onClick={() => { setPresence(k); setSelected(null); glideOut(); }}>{label}</button>)}</span></span>
        <input aria-label="Search venues" placeholder="Search venue" value={venueQuery} onFocus={() => clearTimeout(chromeTimer.current)} onBlur={() => glideOut(2500)} onChange={(e) => setVenueQuery(e.target.value)} />
        {activeFilters > 0 && <button type="button" className="linkup-filter__clear" onClick={() => { setPresence('all'); setVibeFilter('All vibes'); setVenueQuery(''); setSelected(null); }}>Clear all</button>}
      </div>}
    </div>
  );

  return (
    <section className="section linkup">
      <Seo title="Link Up" description="Link up with your people tonight. Venue bubbles, adult avatars and verified plans, in any city." />
      <div className="container">
        <div className="linkup-head"><h1>Link Up</h1>{(!conn.online || conn.slow) && <span className="linkup-offline" role="status">{conn.online ? 'Slow connection, saving data' : `Offline, showing last known${cachedAt ? `, updated ${Math.max(1, Math.round((Date.now() - Date.parse(cachedAt)) / 60000))} min ago` : ''}`}</span>}<Link className="linkup-help" to="/help#link-up" aria-label="Link Up help">?</Link></div>
        {!user && <div className="linkup-teaser" role="note"><span><strong>Previewing {city}.</strong> See venues and who is out. Join free to check in, say Going, or Wave.</span><Link className="btn btn--amber" to="/join?next=/link-up">Join free</Link></div>}
        <div className={`linkup-stage${chrome ? '' : ' is-clean'}`}>
        <div className="linkup-chrome linkup-chrome--top" aria-hidden={!chrome}>
        <div className="linkup__controls" role="group" aria-label="City">
          <span className="linkup-city-search"><input aria-label="City or town" placeholder="City or town, e.g. Vancouver" value={cityInput} onFocus={() => clearTimeout(chromeTimer.current)} onBlur={() => glideOut(2500)} onChange={(e) => setCityInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { chooseAnyCity(); glideOut(1400); } }} /><button type="button" onClick={() => { chooseAnyCity(); glideOut(1400); }}>Go</button></span>
          <span className="linkup__toggle"><button type="button" className={view === 'map' ? 'is-on' : ''} onClick={() => { setView('map'); glideOut(); }}>Map</button><button type="button" className={view === 'grid' ? 'is-on' : ''} onClick={() => { setView('grid'); glideOut(); }}>Grid</button></span>
          <button type="button" className="linkup-chrome__hide" aria-label="Hide controls" onClick={() => glideOut(0)}>⌃</button>
        </div>
        <div className="linkup-city-quick" role="group" aria-label="Switch city">
          <button type="button" className="linkup-use-location" onClick={() => detectCity(true)} disabled={geoStatus === 'checking'}><PictoHere /><span>{geoStatus === 'checking' ? 'Finding you…' : 'Use my location'}</span></button>
          {QUICK_CITIES.map((name) => <button key={name} type="button" className={city === name ? 'is-on' : ''} aria-pressed={city === name} onClick={() => { chooseQuickCity(name); glideOut(2500); }}>{name}</button>)}
        </div>
        {tab === 'now' && filterBar}
        </div>
        {!chrome && <button type="button" className="linkup-handle" aria-expanded="false" aria-label={`Showing ${areaLabel}. Change city or show Link Up controls`} onClick={showChrome}><PictoHere /><span className="linkup-handle__city">{areaLabel}</span><span className="linkup-handle__change">Change city</span>{vibeFilter !== 'All vibes' ? <span>· {vibeFilter}</span> : null}{tab !== 'now' ? <span>· {tab === 'going' ? 'Going' : 'History'}</span> : null}</button>}
        {detectedCity && <div className="linkup-geo-prompt" role="alertdialog" aria-label={`You look like you are in ${detectedCity.name}. Switch from ${city}?`}>
          <strong>You look like you are in {detectedCity.name}</strong>
          <p>The map is showing {city} venues. Switch to center it on your city? This does not check you in anywhere.</p>
          <span className="linkup-geo-prompt__actions">
            <button type="button" className="btn btn--amber" onClick={acceptDetectedCity}>Switch to {detectedCity.name}</button>
            <button type="button" className="linkup-geo-prompt__stay" onClick={stayInRememberedCity}>Stay in {city}</button>
          </span>
        </div>}
        {tab === 'going' && <div className="linkup-stage__scroll"><div className="card linkup-panel"><h2>Going</h2>{going.length ? going.map((v) => <p key={v.id}><strong>{v.name}</strong> · {v.city} <button type="button" className="btn btn--outline" onClick={() => setGoing((g) => g.filter((x) => x.id !== v.id))}>Remove</button></p>) : <p>No plans yet.</p>}</div></div>}
        {tab === 'history' && <div className="linkup-stage__scroll"><div className="card linkup-panel"><h2>History</h2>{history.length ? history.map((v) => <p key={v.id + v.at}><strong>{v.name}</strong> · {v.city} · {new Date(v.at).toLocaleString()}</p>) : <p>No history yet.</p>}</div></div>}
        <div className="linkup-map-wrap" style={{ display: tab === 'now' && view === 'map' ? 'block' : 'none' }}>
          <div ref={mapRef} className="linkup-map" aria-label={`${city} venue map`} />
          {!cityVenues.length && <div className="linkup-map-empty"><strong>No venues {areaLabel === city ? `in ${city}` : `near ${areaLabel}`} yet</strong>
            <button type="button" className="btn btn--amber" onClick={() => { if (!requireJoin('add-venue', null)) setSetupOpen(true); }}>Add a venue</button></div>}
        </div>
        {tab === 'now' && view === 'grid' && (
          <div className="linkup-stage__scroll"><div className="linkup-grid">{!cityVenues.length && <article className="card linkup-venue"><h3>{allCityVenues.length ? 'No venue matches that filter' : `No venues ${areaLabel === city ? `in ${city}` : `near ${areaLabel}`} yet`}</h3></article>}{cityVenues.map((v) => (
            <article key={v.id} className="card linkup-venue linkup-venue--tap" role="button" tabIndex={0} aria-label={`Open ${v.name}`} onClick={() => setSelected(v)} onKeyDown={(e) => e.key === 'Enter' && setSelected(v)}><b className="linkup-venue__count" style={{ background: v.color }}>{v.count}</b>
              <h3>{v.name}</h3><Faces people={v.people} teaser={!user} count={v.count} /><p>{v.area}, {v.city}<br />{v.count ? `${v.count} here now` : 'No one here yet'}</p><span className="tag linkup-tag-vibe"><span className="linkup-vibe__ring linkup-vibe__ring--sm" style={{ background: communityOf(vibeOf(v)).accent, color: communityOf(vibeOf(v)).ink }}>{(() => { const VibeIcon = communityOf(vibeOf(v)).Icon; return <VibeIcon />; })()}</span>{vibeOf(v)}</span>
              <span className="linkup-actions" onClick={(e) => e.stopPropagation()}>
                <button type="button" className={`linkup-action${isHere(v) ? ' is-active is-active--here' : ''}`} aria-pressed={isHere(v)} onClick={() => checkIn(v)}><PictoHere /><span>{isHere(v) || v.count ? 'I am here' : 'Be first'}</span></button>
                <button type="button" className={`linkup-action${isGoing(v) ? ' is-active is-active--going' : ''}${isHere(v) ? ' is-dim' : ''}`} aria-pressed={isGoing(v)} aria-label={`Going to ${v.name} later`} onClick={() => toggleGoing(v)}><PictoGoing /><span>Going</span></button>
                {isHere(v) && <button type="button" className="linkup-action is-active is-active--leave" aria-label={`Leave ${v.name}`} onClick={() => leave(v)}><PictoLeave /><span>Leave</span></button>}
                {!v.count && !isHere(v) && <button type="button" className={`linkup-action${notify.includes(v.id) ? ' is-active is-active--notify' : ''}`} aria-pressed={notify.includes(v.id)} aria-label={`Notify me about ${v.name}`} onClick={() => toggleNotify(v)}><PictoBell /><span>Notify</span></button>}
              </span></article>))}
          </div></div>
        )}
        <div className="linkup-chrome linkup-chrome--bottom" aria-hidden={!chrome}>
        <div className="linkup-tabs" role="tablist" aria-label="Link Up">
          {[['now', PictoNow, 'Now'], ['going', PictoGoing, 'Going'], ['history', PictoHistory, 'History']].map(([key, Icon, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-on' : ''} onClick={() => { if (key !== 'now' && requireJoin(key, null)) return; setTab(key); setSelected(null); glideOut(); }}><Icon /><span>{label}</span></button>))}
        </div>
        </div>
        </div>
        {selected && <div className="linkup-sheet-backdrop" onClick={() => setSelected(null)}><div className="card linkup-detail linkup-sheet" role="dialog" aria-modal="true" aria-label={selected.name} onClick={(e) => e.stopPropagation()}><span className="linkup-sheet__handle" aria-hidden="true" /><button type="button" className="linkup-sheet__close" aria-label="Close venue" onClick={() => setSelected(null)}>×</button><h2>{selected.name}</h2><p>{selected.area}, {selected.city} · {vibeOf(selected)} · {counts[selected.id] || 0} checked in</p><p className="linkup-community-link"><Link to={`/communities/${communityOf(vibeOf(selected)).group}`}>{communityOf(vibeOf(selected)).community} community →</Link></p>
          {user
            ? <Faces people={peopleByVenue[selected.id] || selected.people || []} max={12} />
            : <button type="button" className="linkup-people-teaser" onClick={() => requireJoin('people', selected)}><Faces teaser count={counts[selected.id] || 0} max={5} /><span>{(counts[selected.id] || 0) ? `${counts[selected.id]} member${(counts[selected.id] || 0) === 1 ? '' : 's'} here now. Join free to see who.` : 'No one here yet. Join free to be first.'}</span></button>}
          {user && firstAt[selected.id] && <p className="muted">First checked in {new Date(firstAt[selected.id]).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.</p>}
          <span className="linkup-actions">
          {user
            ? (peopleByVenue[selected.id]||[]).filter(x=>!x.isOwn).map(person=><button key={person.id} type="button" className="linkup-action" onClick={()=>wave(person,selected)}><PictoWave /><span>Wave {person.avatar_name||''}</span></button>)
            : <button type="button" className="linkup-action" onClick={() => requireJoin('wave', selected)}><PictoWave /><span>Wave</span></button>}
          <button type="button" className={`linkup-action${isHere(selected) ? ' is-active is-active--here' : ''}`} aria-pressed={isHere(selected)} onClick={() => checkIn(selected)}><PictoHere /><span>{isHere(selected) || (counts[selected.id]||0) ? 'I am here' : 'Be first'}</span></button>
          <button type="button" className={`linkup-action${isGoing(selected) ? ' is-active is-active--going' : ''}${isHere(selected) ? ' is-dim' : ''}`} aria-pressed={isGoing(selected)} onClick={() => toggleGoing(selected)}><PictoGoing /><span>Going</span></button>
          {isHere(selected) && <button type="button" className="linkup-action is-active is-active--leave" onClick={() => leave(selected)}><PictoLeave /><span>Leave</span></button>}
          {!(counts[selected.id]||0) && !isHere(selected) && <button type="button" className={`linkup-action${notify.includes(selected.id) ? ' is-active is-active--notify' : ''}`} aria-pressed={notify.includes(selected.id)} onClick={() => toggleNotify(selected)}><PictoBell /><span>Notify</span></button>}
          <a className="linkup-action" href={`https://wa.me/?text=${encodeURIComponent(`Link up with me at ${selected.name}, ${selected.city} on ZaNiheza:\nhttps://zaniheza.com/link-up/${encodeURIComponent(selected.slug || '')}?c=${encodeURIComponent(selected.city)}&v=${encodeURIComponent(vibeOf(selected))}`)}`} target="_blank" rel="noreferrer"><PictoInvite /><span>Invite</span></a>
          <Link className="linkup-action" to={`/feed?city=${city}`}><PictoEvents /><span>Events</span></Link></span></div></div>}
        <button type="button" id="linkup-setup" className="btn btn--outline linkup-setup-toggle" onClick={() => { if (!setupOpen && requireJoin('add-venue', null)) return; setSetupOpen(!setupOpen); }}>{setupOpen ? 'Close setup and Add venue' : 'Link Up setup and Add venue'}</button>{setupOpen && <div className="linkup-sheet-backdrop" onClick={() => setSetupOpen(false)}><div className="grid linkup__panels linkup-setup-layer linkup-sheet" role="dialog" aria-modal="true" aria-label="Link Up setup and Add venue" onClick={(e) => e.stopPropagation()}><span className="linkup-sheet__handle" aria-hidden="true" /><button type="button" className="linkup-sheet__close" aria-label="Close setup" onClick={() => setSetupOpen(false)}>×</button>
          <div className="card"><h2>I am open to Link Up</h2>
            <button type="button" className={`linkup-switch ${optIn ? 'is-on' : ''}`} aria-pressed={optIn} onClick={() => saveSettings(!optIn)}><span /></button>
            <p>{optIn ? 'Visible' : 'Invisible'}</p></div>
          {!(profile?.avatar_name || avatarName) && <div className="card linkup-avatar-prompt"><h2>Avatar</h2><Link className="btn btn--outline" to="/me?tab=profile">Set up in profile</Link></div>}
          <div className="card"><h2>Add a venue</h2>
            <SinglePlaceField label="Venue name" value={newVenue} onChange={setNewVenue} onPick={setVenuePick} placeholder="Type venue, pick the real match…" city={city} />
            <p className="linkup-vibe-label">Venue vibe</p>
            <p className="muted">What kind of place this is, not your vibe. {suggestedVibe && !vibeTouched
              ? <>ZaNiheza suggests <strong>{suggestedVibe}</strong> for this place. Keep it to confirm, or tap another vibe to change it.</>
              : newVibe ? <>You picked <strong>{newVibe}</strong> for this venue.</> : 'Pick the vibe that fits this place.'}</p>
            <span className="linkup-vibe-picker" role="group" aria-label="Venue vibe">{VIBES7.map((x) => <button key={x.name} type="button" className={newVibe === x.name ? 'is-on' : ''} aria-pressed={newVibe === x.name} onClick={() => { setNewVibe(x.name); setVibeTouched(true); }}><span className="linkup-vibe__ring linkup-vibe__ring--sm" style={{ background: x.accent, color: x.ink }}><x.Icon /></span>{x.name}{suggestedVibe === x.name && !vibeTouched ? ' · Suggested' : newVibe === x.name ? ' ✓' : ''}</button>)}</span>
            <button type="button" className="btn btn--amber" onClick={addVenue}>{newVibe ? (suggestedVibe && !vibeTouched ? `Confirm ${newVibe} and add venue` : `Add venue · ${newVibe}`) : 'Add venue'}</button></div>
        </div></div>}
        {joinPrompt && (() => {
          const v = joinPrompt.venue;
          const copy = {
            checkin: [`Check in${v ? ` at ${v.name}` : ''}`, 'Join free to check in and let your people find you there.'],
            going: [`Say Going${v ? ` to ${v.name}` : ''}`, 'Join free to save your plan and see who else is going.'],
            wave: ['Wave to members here', 'Join free to Wave and say hello before you link up.'],
            people: ['See who is here', 'Members see names and avatars. Join free to see who is out tonight.'],
            'add-venue': ['Add a venue', 'Join free to put your spot on the Link Up map.'],
            notify: [`Get notified${v ? ` about ${v.name}` : ''}`, 'Join free and we will tell you when people check in.'],
            goingTab: ['Your Going plans', 'Join free to save plans.'],
            history: ['Your Link Up history', 'Join free to keep your history.'],
          }[joinPrompt.action] || ['Join ZaNiheza', 'Join free to link up in real life.'];
          const next = v?.slug ? `/link-up/${encodeURIComponent(v.slug)}?c=${encodeURIComponent(v.city || city)}` : '/link-up';
          return <div className="linkup-sheet-backdrop" onClick={() => setJoinPrompt(null)}><div className="card linkup-join-sheet linkup-sheet" role="dialog" aria-modal="true" aria-label={copy[0]} onClick={(e) => e.stopPropagation()}><span className="linkup-sheet__handle" aria-hidden="true" /><button type="button" className="linkup-sheet__close" aria-label="Keep exploring" onClick={() => setJoinPrompt(null)}>×</button>
            <p className="linkup-join-sheet__eyebrow">Link Up · {v?.city || city}</p>
            <h2>{copy[0]}</h2><p>{copy[1]}</p>
            <div className="linkup-join-sheet__actions">
              <Link className="btn btn--amber" to={`/join?next=${encodeURIComponent(next)}`}>Join free</Link>
              <Link className="btn btn--outline" to={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>
              <button type="button" className="linkup-join-sheet__keep" onClick={() => setJoinPrompt(null)}>Keep exploring</button>
            </div>
            <p className="muted">Free to join. Your exact location is never shared, only the venue you check in to.</p>
          </div></div>;
        })()}
        {user && waves.length>0 && <div className="card"><h2>Waves {waves.length}</h2>{waves.slice(0,5).map(w=><p key={w.id}>{w.name} · {w.venue}</p>)}</div>}{msg && <p className="linkup__msg" role="status">{msg}</p>}
      </div>
    </section>
  );
}
