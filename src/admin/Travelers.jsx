import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, run } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { formatDate, formatPrice } from '../lib/format';
import ConfirmButton from '../components/ConfirmButton';

const STATUS = { requested: 'Requested', confirmed: 'Confirmed', going: 'Going', paid: 'Paid', cancelled: 'Cancelled', refunded: 'Refunded', pending: 'Pending' };
const KIND = { trip: 'Trip', event: 'Event', host_time: 'Book me' };
const norm = (s) => (s || '').toLowerCase().replace(/[^a-z]/g, '');

// Paid bookings added up per currency (RWF and USD aren't mixed)
function spent(bookings) {
  const by = {};
  bookings.filter((b) => b.status === 'paid' && b.amount_total).forEach((b) => { by[b.currency || 'USD'] = (by[b.currency || 'USD'] || 0) + Number(b.amount_total); });
  const parts = Object.entries(by).map(([cur, n]) => formatPrice(n, cur));
  return parts.length ? parts.join(' + ') : '0';
}

function completeness(p) {
  const parts = [['photo', !!p.avatar_url], ['about', !!(p.bio || '').trim()], ['languages', (p.languages || []).length > 0], ['interests', (p.interests || []).length > 0]];
  return { done: parts.filter(([, ok]) => ok).length, parts };
}

function Detail({ person, onClose, onChanged }) {
  const { isAdmin } = useAuth();
  const [v, setV] = useState({
    full_name: person.full_name || '', home_city: person.home_city || '', country: person.country || '', phone: person.phone || '',
    rwanda_from: person.rwanda_from || '', rwanda_to: person.rwanda_to || '', profile_done: !!person.profile_done, admin_note: person.admin_note || '',
  });
  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  useEffect(() => {
    supabase.from('admin_member_stats').select('*').eq('id', person.id).maybeSingle().then(({ data }) => setStats(data || {}));
    supabase.from('bookings').select('id, kind, status, seats, amount_total, currency, created_at, trip:trips!bookings_trip_id_fkey(title), event:events!bookings_event_id_fkey(title), host:hosts!bookings_host_id_fkey(name)')
      .eq('user_id', person.id).order('created_at', { ascending: false }).then(({ data }) => setBookings(data || []));
  }, [person.id]);

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErr(''); setMsg('');
    try {
      const res = await run(supabase.from('profiles').update({
        ...v, full_name: v.full_name.trim() || null, phone: v.phone.trim() || null,
        rwanda_from: v.rwanda_from || null, rwanda_to: v.rwanda_to || null, admin_note: v.admin_note.trim() || null,
      }).eq('id', person.id).select('id'));
      if (!res.length) throw new Error('Nothing was saved: you may not have permission.');
      setMsg('Saved.'); onChanged(false);
    } catch (x) {
      setErr(/profiles_phone_unique/.test(x.message) ? 'Another account already uses this phone number. That is often the same person with a second email: search for it in the list.' : x.message);
    }
    setBusy(false);
  }
  async function archive(on) {
    const { error } = await supabase.rpc('admin_archive_member', { p_user: person.id, p_archive: on });
    if (error) throw error;
    onChanged(true);
  }
  async function remove() {
    const { error } = await supabase.rpc('admin_delete_member', { p_user: person.id });
    if (error) throw error;
    onChanged(true, `Deleted ${person.full_name || person.email}.`);
  }

  const c = completeness(person);
  const s = stats || {};
  return (
    <div className="editor">
      <div className="admin-head">
        <div>
          <h1>{person.full_name || '(no name yet)'} {person.archived_at && <span className="count-pill">Archived</span>}</h1>
          <p className="muted" style={{ margin: '.3rem 0 0' }}>{person.email} · joined {formatDate(person.created_at)}</p>
        </div>
        <div className="admin-head__actions"><button type="button" className="btn btn--outline" onClick={onClose}>Back to list</button></div>
      </div>

      <div className="tv-stats">
        <div><b>{s.trips_booked ?? '…'}</b><span>Trips booked</span></div>
        <div><b>{s.trips_attended ?? '…'}</b><span>Trips attended</span></div>
        <div><b>{s.events_joined ?? '…'}</b><span>Events joined</span></div>
        <div><b>{s.bookme_requests ?? '…'}</b><span>Book-me requests</span></div>
        <div><b>{bookings ? spent(bookings) : '…'}</b><span>Total spent (paid)</span></div>
        <div><b>{s.last_booking_at ? formatDate(s.last_booking_at) : '—'}</b><span>Last booking</span></div>
        <div><b>{s.last_active_at ? formatDate(s.last_active_at) : '—'}</b><span>Last signed in</span></div>
        <div><b>{c.done} of 4</b><span>Profile: {c.parts.map(([k, ok]) => `${ok ? '✓' : '○'} ${k}`).join(' ')}</span></div>
      </div>
      {s.host_id && <p className="note">Also a host ({s.host_status}). <Link to="/admin/hosts">Open Hosts</Link> to see their host record.</p>}

      <form className="editor-grid" onSubmit={save}>
        <div className="field"><label htmlFor="tv-name">Name</label><input id="tv-name" value={v.full_name} onChange={set('full_name')} /></div>
        <div className="field"><label htmlFor="tv-phone">Phone (WhatsApp, private)</label><input id="tv-phone" type="tel" value={v.phone} onChange={set('phone')} placeholder="+250 7…" /></div>
        <div className="field"><label htmlFor="tv-city">From: city</label><input id="tv-city" value={v.home_city} onChange={set('home_city')} /></div>
        <div className="field"><label htmlFor="tv-country">From: country</label><input id="tv-country" value={v.country} onChange={set('country')} /></div>
        <div className="field"><label htmlFor="tv-from">In Rwanda from</label><input id="tv-from" type="date" value={v.rwanda_from} onChange={set('rwanda_from')} /></div>
        <div className="field"><label htmlFor="tv-to">In Rwanda to</label><input id="tv-to" type="date" value={v.rwanda_to} onChange={set('rwanda_to')} /></div>
        <div className="field field--check"><label htmlFor="tv-done">Profile complete</label><input id="tv-done" type="checkbox" checked={v.profile_done} onChange={set('profile_done')} /></div>
        <div className="field field--wide"><label htmlFor="tv-note">Team note (only the team sees this)</label><textarea id="tv-note" rows={3} value={v.admin_note} onChange={set('admin_note')} /></div>
        <div className="field field--wide">
          <small className="help">The sign-in email can’t be changed here.</small>
          {err && <p className="form-error" role="alert">{err}</p>}
          {msg && <p className="note" role="status">{msg}</p>}
          <button className="btn btn--navy" style={{ justifySelf: 'start' }} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>

      <h2 style={{ fontSize: '1.2rem', margin: '1.5rem 0 .5rem' }}>Bookings</h2>
      {bookings === null ? <p>Loading…</p> : !bookings.length ? <p className="muted">No bookings.</p> : (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Date</th><th>Type</th><th>For</th><th>People</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>{bookings.map((b) => (
              <tr key={b.id}>
                <td data-label="Date">{formatDate(b.created_at)}</td>
                <td data-label="Type">{KIND[b.kind] || b.kind}</td>
                <td data-label="For">{b.trip?.title || b.event?.title || b.host?.name || ''}</td>
                <td data-label="People">{b.seats}</td>
                <td data-label="Amount">{b.amount_total ? formatPrice(b.amount_total, b.currency) : ''}</td>
                <td data-label="Status">{STATUS[b.status] || b.status}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      <div className="tv-danger">
        <div>
          <b>{person.archived_at ? 'Archived' : 'Archive'}</b>
          <span className="muted">Hides them from the Community and stops them booking. Bookings and history stay. Their host page is paused.</span>
          {person.archived_at
            ? <ConfirmButton className="btn btn--small btn--outline" question="Bring this member back?" yes="Unarchive" onConfirm={() => archive(false)}>Unarchive</ConfirmButton>
            : <ConfirmButton className="btn btn--small btn--outline" question={`Archive ${person.full_name || 'this member'}?`} yes="Archive" onConfirm={() => archive(true)}>Archive</ConfirmButton>}
        </div>
        {isAdmin && (
          <div>
            <b>Delete account</b>
            <span className="muted">Removes the account completely. Only for accounts with no paid bookings, like spam or test sign-ups. Real members with history: archive instead.</span>
            <ConfirmButton className="btn btn--small btn--text danger" question={`Delete ${person.email || 'this account'} for good?`} yes="Delete" onConfirm={remove}>Delete account</ConfirmButton>
          </div>
        )}
      </div>
    </div>
  );
}

// Admin > Travelers: every member account (hosts too), searchable by name, email or phone
export default function Travelers() {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [show, setShow] = useState('active');
  const [open, setOpen] = useState(null);
  const [notice, setNotice] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    run(supabase.from('profiles').select('*').eq('role', 'traveler').order('created_at', { ascending: false }))
      .then(setRows).catch((e) => { setRows([]); setNotice(e.message); });
  }, [tick]);

  // Same name under two emails is how duplicate accounts show up
  const sameName = useMemo(() => {
    const n = {};
    (rows || []).forEach((r) => { const k = norm(r.full_name); if (k) n[k] = (n[k] || 0) + 1; });
    return n;
  }, [rows]);

  const words = q.trim().toLowerCase();
  const list = (rows || [])
    .filter((r) => (show === 'all' ? true : show === 'archived' ? r.archived_at : !r.archived_at))
    .filter((r) => !words || `${r.full_name} ${r.email} ${r.phone}`.toLowerCase().includes(words));

  if (open) {
    const person = (rows || []).find((r) => r.id === open);
    if (person) {
      return <Detail key={person.id} person={person} onClose={() => setOpen(null)}
        onChanged={(back, text) => { setTick((t) => t + 1); if (back) { setOpen(null); setNotice(text || 'Done.'); } }} />;
    }
  }

  return (
    <div>
      <div className="admin-head">
        <div>
          <h1>Travelers <span className="count-pill">{rows ? list.length : '…'}</span></h1>
          <p className="muted" style={{ margin: '.3rem 0 0', maxWidth: '70ch' }}>Everyone who joined (hosts too: a host account is a traveler account plus a host record; that’s not a duplicate). ⚠ marks the same name under more than one email.</p>
        </div>
        <div className="admin-head__actions">
          <input className="search" type="search" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search travelers" />
          <select value={show} onChange={(e) => setShow(e.target.value)} aria-label="Show">
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
        </div>
      </div>
      {notice && <p className="note" role="status">{notice}</p>}
      {rows === null ? <p>Loading…</p> : !list.length ? <div className="empty"><p>No one matches.</p></div> : (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>From</th><th>Joined</th><th>Profile</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id}>
                <td data-label="Name">{r.full_name || '(no name yet)'}{sameName[norm(r.full_name)] > 1 && <span title="Same name under another email"> ⚠</span>}{r.archived_at && <span className="muted"> · archived</span>}</td>
                <td data-label="Email">{r.email}</td>
                <td data-label="Phone">{r.phone || ''}</td>
                <td data-label="From">{[r.home_city, r.country].filter(Boolean).join(', ')}</td>
                <td data-label="Joined">{formatDate(r.created_at)}</td>
                <td data-label="Profile">{r.profile_done ? 'Complete' : 'Started'}</td>
                <td className="row-actions"><button type="button" className="btn btn--small btn--outline" onClick={() => { setNotice(''); setOpen(r.id); }}>Open</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
