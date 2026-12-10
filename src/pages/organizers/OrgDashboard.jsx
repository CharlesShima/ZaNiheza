import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Seo from '../../components/Seo';
import ConfirmButton from '../../components/ConfirmButton';
import { Loading } from '../../components/Common';
import EventForm, { CopyLink, CURRENCIES, inviteUrl } from '../../components/EventForm';
import { useAuth } from '../../lib/auth';
import { useAsync } from '../../lib/useAsync';
import AuthPanel from '../../components/AuthPanel';
import { orgPath } from '../../lib/organizerSite';
import { cancelEvent, deleteMyEvent, getMyOrganizer, getOrganizerAnalytics, getOrganizerBookings, getOrganizerEvents, removeJoiner, saveOrganizer } from '../../lib/api';
import OrgStats from '../../components/OrgStats';
import MessageButton from '../../components/MessageButton';
import { formatDate, formatPrice, formatTime, initials } from '../../lib/format';
import { ORG_TYPES } from './OrgJoin';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
const STATUS = { approved: 'Live', pending: 'Waiting for review', draft: 'Draft', cancelled: 'Cancelled', rejected: 'Not approved' };

// Organizers sell in RWF by default; this sets the currency new events start with
function CurrencyCard({ org, onSaved }) {
  const [cur, setCur] = useState(org.currency || 'RWF');
  const [msg, setMsg] = useState('');
  async function save(value) {
    setCur(value); setMsg('');
    try { await saveOrganizer(org.owner_id, { currency: value }, org.id); setMsg('Saved'); onSaved(value); }
    catch (e) { setMsg(`Not saved: ${e.message}`); }
  }
  return (
    <section className="card stack">
      <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Ticket currency</h2>
      <label className="form">Your events start in
        <select value={cur} onChange={(e) => save(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
      </label>
      <p className="small muted" style={{ margin: 0 }}>Rwandan francs (RWF) unless you choose otherwise. You can still change it on any single event.{msg && <b> {msg}.</b>}</p>
    </section>
  );
}

export default function OrgDashboard() {
  const { user, loading, signOut } = useAuth();
  const [tab, setTab] = useState('overview');
  const [tick, setTick] = useState(0);
  const [currency, setCurrency] = useState(null);
  const org = useAsync(() => (user ? getMyOrganizer(user.id).catch(() => null) : Promise.resolve(null)), [user?.id]);
  const events = useAsync(() => (org.data ? getOrganizerEvents(org.data.id) : Promise.resolve([])), [org.data?.id, tick]);
  const guests = useAsync(() => (org.data ? getOrganizerBookings().catch(() => []) : Promise.resolve([])), [org.data?.id, tick]);
  const quick = useAsync(() => (org.data ? getOrganizerAnalytics(30).catch(() => null) : Promise.resolve(null)), [org.data?.id]);
  const [err, setErr] = useState('');

  if (loading || org.loading) return <div className="container section"><Loading /></div>;
  if (!user) {
    return (
      <section className="section container" style={{ maxWidth: 560 }}>
        <Seo title="Organizer sign-in" noindex />
        <h1>Organizer sign-in</h1>
        <p className="lead">Sign in to manage your events. New here? <a href={orgPath('/join')}>Create your organizer account</a>.</p>
        <div className="card"><AuthPanel next={orgPath('/dashboard')} big /></div>
      </section>
    );
  }
  const o = org.data;
  if (!o) return <Navigate to={orgPath('/join')} replace />;
  const verified = o.status === 'approved';
  const list = events.data || [];
  const upcoming = list.filter((e) => e.status !== 'cancelled' && new Date(e.starts_at) > new Date());
  const going = (guests.data || []).filter((g) => g.status === 'going').reduce((n, g) => n + g.seats, 0);
  const sold = (guests.data || []).filter((g) => g.status === 'paid').reduce((n, g) => n + g.seats, 0);
  const typeLabel = ORG_TYPES.find(([k]) => k === o.type)?.[1] || 'Venue';
  const go = (k) => { setTab(k); window.scrollTo(0, 0); };

  async function cancel(id) {
    await cancelEvent(id);
    setTick((t) => t + 1);
  }
  async function remove(id) {
    setErr('');
    try { await deleteMyEvent(id); setTick((t) => t + 1); } catch (x) { setErr(x.message); }
  }
  async function removeGuest(id) {
    setErr('');
    try { await removeJoiner(id); setTick((t) => t + 1); } catch (x) { setErr(x.message); }
  }

  const menu = [['create', '+ Create event'], ['overview', 'Overview'], ['events', 'Events'], ['guests', 'Tickets and guests'], ['analytics', 'Analytics'], ['page', 'Venue page']];
  return (
    <>
      <Seo title="Organizer dashboard" noindex />
      <section className="org-hero">
        <div className="container org-hero__inner">
          <div className="org-hero__who">
            {o.logo_url ? <img src={o.logo_url} alt="" /> : <span>{initials(o.name)}</span>}
            <div><p>Organizer dashboard</p><h1>{o.name}</h1><span>{typeLabel} · {[o.town, o.district].filter(Boolean).join(', ')}</span></div>
          </div>
          <button type="button" className="btn btn--text org-hero__out" onClick={signOut}>Log out</button>
        </div>
      </section>
      <div className="container dash-body">
        <nav className="dash-side" aria-label="Organizer menu">
          {menu.map(([k, label]) => (
            <button key={k} type="button" className={[tab === k ? 'is-on' : '', k === 'create' ? 'dash-side__accent' : ''].join(' ').trim()} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><span>{label}</span></button>
          ))}
        </nav>
        <div className="dash-main">
          {tab === 'overview' && (
            <div className="stack" style={{ gap: '1.5rem' }}>
              <div className={`verify-banner${verified ? ' verify-banner--ok' : ''}`} role="status">
                <span className="verify-banner__icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg></span>
                <span><b>{verified ? 'Your venue is verified' : o.status === 'pending' ? 'Verification under review' : `Status: ${o.status}`}</b><span>{verified ? 'Public events go live after a quick review; link-only events go live straight away.' : 'We’ll call to confirm your business. Draft events now; they go live once you’re verified.'}</span></span>
              </div>
              <div className="stat-cards">
                <div className="stat-card"><b>{upcoming.length}</b><span>upcoming events</span></div>
                <div className="stat-card"><b>{sold}</b><span>paid places</span></div>
                <div className="stat-card"><b>{going}</b><span>“I’m in” for free events</span></div>
                <button type="button" className="stat-card stat-card--link" onClick={() => go('analytics')}><b>{quick.data ? Number(quick.data.views) || 0 : '…'}</b><span>event page views, last 30 days</span></button>
                <button type="button" className="stat-card stat-card--link" onClick={() => go('analytics')}><b>{quick.data ? Number(quick.data.saves) || 0 : '…'}</b><span>saved to My List</span></button>
              </div>
              <div className="dash-grid">
                <section className="card stack">
                  <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Create an event</h2>
                  <p className="muted" style={{ margin: 0 }}>A music night, a tasting, a workshop. Free or paid, public or link-only.</p>
                  <button type="button" className="btn btn--amber btn--small" style={{ justifySelf: 'start' }} onClick={() => go('create')}>+ Create event</button>
                </section>
                <section className="card stack">
                  <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Co-host with a youth host</h2>
                  <p className="muted" style={{ margin: 0 }}>Invite a verified ZaNiheza host to lead your event and welcome travelers. Email us to arrange it while we build this into the dashboard.</p>
                  <a className="btn btn--outline btn--small" style={{ justifySelf: 'start' }} href={`mailto:muraho@zaniheza.com?subject=${encodeURIComponent(`Co-host request: ${o.name}`)}`}>Ask for a co-host</a>
                </section>
                <section className="card stack">
                  <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Your venue page</h2>
                  <div className="url-box">{SITE.replace(/^https?:\/\//, '')}/venues/{o.slug}</div>
                  <p className="muted" style={{ margin: 0 }}>{verified ? 'Photos and every upcoming event in one link.' : 'Goes live once you’re verified.'}</p>
                  {verified && <Link className="btn btn--navy btn--small" style={{ justifySelf: 'start' }} to={`/venues/${o.slug}`}>View my page</Link>}
                </section>
              </div>
            </div>
          )}
          {tab === 'create' && <div style={{ maxWidth: 820 }}><EventForm poster={{ posted_by: 'organizer', organizer_id: o.id }} verified={verified} defaultTown={o.town} defaultCurrency={currency || o.currency || 'RWF'} maxCapacity={o.capacity || 5000} onCreated={() => setTick((t) => t + 1)} /></div>}
          {tab === 'events' && (
            <div className="stack">
              <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Events</h2>
              {!list.length ? <div className="empty"><strong>No events yet</strong><button type="button" className="btn btn--amber btn--small" onClick={() => go('create')}>Create your first event</button></div> : (
                <ul className="data-list data-list--thumbs">
                  {list.map((e) => (
                    <li key={e.id}>
                      <span className="row-thumb">{e.cover_image ? <img src={e.cover_image} alt="" loading="lazy" /> : <span aria-hidden="true">{(e.title || '?')[0]}</span>}</span>
                      <span><strong><Link to={`/events/${e.slug}${e.visibility === 'link' ? `?invite=${e.link_token}` : ''}`}>{e.title}</Link></strong><br />
                        <span className="small">{formatDate(e.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}, {formatTime(e.starts_at)} · {Number(e.price) > 0 ? formatPrice(e.price, e.currency) : 'Free'} · {e.visibility === 'link' ? 'Link only' : 'Public'} · {e.going_count} going</span></span>
                      <span className="row-actions">
                        <span className={`status-pill ${e.status === 'approved' ? 'status-pill--live' : ''}`}>{STATUS[e.status] || e.status}</span>
                        {e.status === 'approved' && <CopyLink url={inviteUrl(e)} label={e.visibility === 'link' ? 'Copy invite' : 'Copy link'} />}
                        {e.status !== 'cancelled' && e.status === 'approved' && new Date(e.starts_at) > new Date() && <ConfirmButton question="Cancel this event? Everyone who joined sees it’s cancelled." yes="Cancel event" no="Keep it" onConfirm={() => cancel(e.id)}>Cancel</ConfirmButton>}
                        {['cancelled', 'draft', 'pending', 'rejected'].includes(e.status) && <ConfirmButton question="Delete this event? It disappears from your list for good." yes="Delete" no="Keep it" onConfirm={() => remove(e.id)}>Delete</ConfirmButton>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {err && <p className="form-error" role="alert">{err}</p>}
            </div>
          )}
          {tab === 'analytics' && <OrgStats />}
          {tab === 'guests' && (
            <div className="stack">
              <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Tickets and guests</h2>
              {!(guests.data || []).length ? <div className="empty"><strong>No guests yet</strong>When travelers join or request a place, their names appear here.</div> : (
                <ul className="data-list">
                  {guests.data.map((g) => (
                    <li key={g.id}>
                      <span><strong>{g.full_name || g.first_name || 'Traveler'}</strong>, {g.seats} {g.seats > 1 ? 'people' : 'person'}<br /><span className="small">{g.title}, {formatDate(g.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}</span></span>
                      <span className="row-actions">
                        <span className={`status-pill ${g.status === 'paid' || g.status === 'going' ? 'status-pill--live' : ''}`}>{{ requested: 'Requested', confirmed: 'Confirmed', going: 'Going', paid: 'Paid', refunded: 'Refunded' }[g.status] || g.status}</span>
                        <MessageButton userId={g.user_id} />
                        {['going', 'requested', 'confirmed'].includes(g.status) && new Date(g.starts_at) > new Date() && <ConfirmButton question={`Remove ${(g.full_name || g.first_name || 'this guest').split(' ')[0]} from the list?`} yes="Remove" no="Keep" onConfirm={() => removeGuest(g.id)}>Remove</ConfirmButton>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {err && <p className="form-error" role="alert">{err}</p>}
              <p className="small muted" style={{ margin: 0 }}>Paid requests are confirmed by ZaNiheza, who collects payment and pays you out after the event.</p>
            </div>
          )}
          {tab === 'page' && (
            <div className="stack" style={{ maxWidth: 720 }}>
              <section className="card stack">
                <h2 style={{ fontSize: '1.4rem', margin: 0 }}>Your venue page</h2>
                <div className="url-box">{SITE.replace(/^https?:\/\//, '')}/venues/{o.slug}</div>
                {verified ? <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}><Link className="btn btn--navy btn--small" to={`/venues/${o.slug}`}>View my page</Link><CopyLink url={`${SITE}/venues/${o.slug}`} label="Copy link" /></div> : <p className="muted" style={{ margin: 0 }}>Goes live once you’re verified.</p>}
                <p className="small muted" style={{ margin: 0 }}>To change your name, photos or details, email muraho@zaniheza.com while we finish the editing screen.</p>
              </section>
              <CurrencyCard org={{ ...o, currency: currency || o.currency }} onSaved={setCurrency} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
