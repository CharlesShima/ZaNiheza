import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { cancelMyBooking, getGoGroups, getInterest, getMyGroupBookings, getMyOffer, joinGroup, offerGroup, openPool, setInterest, stopGroup } from '../lib/api';
import { formatPrice, formatTime, fromKigali, initials, kigaliInput } from '../lib/format';
import { CURRENCIES } from './EventForm';
import ConfirmButton from './ConfirmButton';

export const groupPrice = (g) => (Number(g.price) > 0 ? `${formatPrice(g.price, g.currency)} per person` : 'Free');

// A host's offer to take travelers to this event: free hangout or paid for their time
export function GroupOfferForm({ event, existing, onSaved, onCancel, compact = false }) {
  const { host } = useAuth();
  const [v, setV] = useState({
    paid: Number(existing?.price) > 0, price: existing?.price || '', currency: existing?.currency || 'RWF',
    max_group: existing?.max_group || 6, meeting_point: existing?.meeting_point || event.meet_point || '',
    meet_time: existing?.meets_at ? kigaliInput(existing.meets_at).slice(11) : (event.meet_at ? kigaliInput(event.meet_at).slice(11) : ''),
    note: existing?.note || '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  async function save(e) {
    e.preventDefault();
    if (!v.meeting_point.trim()) { setErr('Add where your group meets.'); return; }
    if (v.paid && !(Number(v.price) > 0)) { setErr('Add your price per person, or choose Free.'); return; }
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const day = kigaliInput(event.starts_at).slice(0, 10);
      const row = await offerGroup({
        event_id: event.id, host_id: host.id, price: v.paid ? Number(v.price) : 0, currency: v.currency,
        max_group: Math.min(15, Math.max(1, Number(v.max_group) || 6)), meeting_point: v.meeting_point.trim(),
        meets_at: v.meet_time ? fromKigali(`${day}T${v.meet_time}`) : null, note: v.note.trim() || null, status: 'active',
      });
      onSaved(row);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return (
    <form className={`form stack gt-form${compact ? '' : ' card'}`} onSubmit={save}>
      {!compact && <h3 style={{ margin: 0 }}>Take travelers to {event.title}</h3>}
      <div className="choice-row">
        <label className={`choice${!v.paid ? ' is-on' : ''}`}><input type="radio" checked={!v.paid} onChange={() => setV((x) => ({ ...x, paid: false }))} /><b>Free</b><span>Come hang out with me.</span></label>
        <label className={`choice${v.paid ? ' is-on' : ''}`}><input type="radio" checked={v.paid} onChange={() => setV((x) => ({ ...x, paid: true }))} /><b>Paid for my time</b><span>I meet the group, show them around, translate and get them home.</span></label>
      </div>
      <div className="form-grid">
        {v.paid && <label>Price per person<input type="number" min="1" value={v.price} onChange={set('price')} /></label>}
        {v.paid && <label>Currency<select value={v.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>}
        <label>Group size <span className="hint">(you included, max 15)</span><input type="number" min="1" max="15" value={v.max_group} onChange={set('max_group')} /></label>
        <label>Meeting point<input value={v.meeting_point} onChange={set('meeting_point')} placeholder="e.g. KCC main gate" /></label>
        <label>Meeting time <span className="hint">(Kigali time)</span><input type="time" value={v.meet_time} onChange={set('meet_time')} /></label>
        <label className="span-2">What you’ll do <span className="hint">(optional)</span><input maxLength={200} value={v.note} onChange={set('note')} placeholder="e.g. Coffee first, then we walk the route together" /></label>
      </div>
      <p className="small muted" style={{ margin: 0 }}>{v.paid ? 'Paid groups go live once ZaNiheza approves your price. Travelers request a place; we confirm and collect payment, then pay you.' : 'Free groups go live straight away.'} The event’s own ticket is separate.</p>
      {err && <p className="form-error" role="alert">{err}</p>}
      <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
        <button className="btn btn--amber btn--small" disabled={busy}>{busy ? 'Saving…' : existing ? 'Save my group' : 'Start my group'}</button>
        {onCancel && <button type="button" className="btn btn--text" onClick={onCancel}>Not now</button>}
      </div>
    </form>
  );
}

const STATUS = { going: 'You’re in the group', requested: 'Request sent: we’ll confirm and send you how to pay', confirmed: 'Confirmed: we’ll send you how to pay', paid: 'Paid: you’re all set' };

// The "Go together" block on an event page
export default function GoTogether({ event, outside }) {
  const { user, host } = useAuth();
  const { pathname, search } = useLocation();
  const [groups, setGroups] = useState(null);
  const [mine, setMine] = useState([]);
  const [interest, setInt] = useState({ people: 0, mine: false });
  const [offer, setOffer] = useState(null);
  const [offering, setOffering] = useState(false);
  const [people, setPeople] = useState(1);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const started = event.starts_at && new Date(event.starts_at) < new Date();
  // Hosts lead groups to other people's events, not their own
  const verifiedHost = host?.status === 'approved' && event.host_id !== host.id;

  useEffect(() => {
    getGoGroups([event.id]).then((m) => setGroups(m[event.id] || [])).catch(() => setGroups([]));
    getInterest(event.id, user?.id).then(setInt).catch(() => {});
    if (user) getMyGroupBookings(event.id, user.id).then(setMine).catch(() => setMine([]));
    if (verifiedHost) getMyOffer(event.id, host.id).then(setOffer).catch(() => setOffer(null));
  }, [event.id, user?.id, verifiedHost, host?.id, tick]);
  const refresh = () => setTick((t) => t + 1);

  async function join(g) {
    setBusy(g.id); setErr('');
    try { await joinGroup(g.id, people); refresh(); } catch (x) { setErr(x.message); }
    setBusy('');
  }
  async function leave(b) { await cancelMyBooking(b.id); refresh(); }
  const navigate = useNavigate();
  // Opt in to the pool of people who'd like to go together, and open its group chat
  async function connect() {
    setErr('');
    try { if (!interest.mine) await setInterest(event.id, user.id, true); navigate(`/messages/${await openPool(event.id)}`); } catch (x) { setErr(x.message); }
  }

  if (groups === null) return null;
  const others = groups.filter((g) => !offer || g.id !== offer.id);
  const joinHref = `/join?next=${encodeURIComponent(pathname + search)}`;
  return (
    <section className="gt" id="go-together" aria-labelledby="gt-title">
      <h2 id="gt-title" className="gt__title">Go together</h2>
      <p className="small muted" style={{ margin: 0 }}>{outside ? 'Go with a verified ZaNiheza host and their small group.' : 'Prefer company? Join a verified host’s small group.'} Your place in the group is booked on ZaNiheza; the event’s own ticket is separate.</p>

      {others.map((g) => {
        const myBooking = mine.find((b) => b.event_host_id === g.id);
        const left = Math.max(0, g.max_group - g.taken);
        return (
          <article key={g.id} className="gt-group">
            <div className="gt-group__who">
              {g.host?.photo_url ? <img src={g.host.photo_url} alt="" /> : <span className="gt-group__blank">{initials(g.host?.name || 'H')}</span>}
              <span>
                <b>Go with {g.host?.slug ? <Link to={`/hosts/${g.host.slug}`}>{g.host.name}</Link> : g.host?.name}</b>
                <span className="small">{groupPrice(g)} · {left} of {g.max_group} places left</span>
              </span>
            </div>
            <p className="small" style={{ margin: 0 }}>Meet at <b>{g.meeting_point}</b>{g.meets_at ? `, ${formatTime(g.meets_at)}` : ''}.{g.note ? ` ${g.note}` : ''}</p>
            {myBooking ? (
              <div className="gt-group__mine">
                <span className="ev-done" role="status">{STATUS[myBooking.status] || myBooking.status}</span>
                {myBooking.status !== 'paid' && <ConfirmButton question="Leave this group?" yes="Leave" no="Stay" onConfirm={() => leave(myBooking)}>I can’t make it</ConfirmButton>}
              </div>
            ) : started ? null : !user ? (
              <Link className="btn btn--amber btn--small" to={joinHref}>Join free to go with {g.host?.name?.split(' ')[0]}</Link>
            ) : left === 0 ? <button type="button" className="btn btn--navy btn--small" disabled>Group full</button> : (
              <div className="gt-group__join">
                {left > 1 && (
                  <label className="small">People
                    <select value={Math.min(people, left)} onChange={(e) => setPeople(Number(e.target.value))}>{Array.from({ length: Math.min(left, 6) }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}</select>
                  </label>
                )}
                <button type="button" className="btn btn--amber btn--small" disabled={busy === g.id} onClick={() => join(g)}>
                  {busy === g.id ? 'One moment…' : Number(g.price) > 0 ? `Request to book · ${formatPrice(g.price * Math.min(people, left), g.currency)}` : `Join ${g.host?.name?.split(' ')[0]}’s group`}
                </button>
              </div>
            )}
          </article>
        );
      })}

      {!others.length && !offer && !started && (
        <div className="gt-empty">
          <p style={{ margin: 0 }}><b>No host is leading a group yet.</b>{interest.people ? ` ${interest.people} ${interest.people === 1 ? 'person wants' : 'people want'} to go together.` : ''}</p>
          {user && !verifiedHost && <button type="button" className={interest.mine ? 'btn btn--outline btn--small' : 'btn btn--amber btn--small'} onClick={connect}>{interest.mine ? 'Open the group chat' : 'Connect with others going'}</button>}
          {!user && <Link className="btn btn--outline btn--small" to={joinHref}>Join free to connect with others</Link>}
          <span className="small muted">Names show once 2 people join. If a host picks this event up, you’ll be told and can join their group.</span>
        </div>
      )}

      {verifiedHost && !started && (offer && offer.status !== 'cancelled' ? (
        offering ? <GroupOfferForm event={event} existing={offer} compact onSaved={() => { setOffering(false); refresh(); }} onCancel={() => setOffering(false)} /> : (
          <div className="gt-mine-offer">
            <span><b>You’re taking travelers</b> · {groupPrice(offer)}{offer.status === 'pending' ? ' · waiting for ZaNiheza to approve your price' : ''}</span>
            <span style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
              <button type="button" className="link-btn small" onClick={() => setOffering(true)}>Edit</button>
              <ConfirmButton question="Stop your group? Anyone who joined sees it’s cancelled." yes="Stop group" no="Keep it" onConfirm={async () => { await stopGroup(offer.id); refresh(); }}>Stop</ConfirmButton>
            </span>
          </div>
        )
      ) : offering ? <GroupOfferForm event={event} compact onSaved={() => { setOffering(false); refresh(); }} onCancel={() => setOffering(false)} />
        : <button type="button" className="btn btn--outline btn--small" onClick={() => setOffering(true)}>{interest.people ? `I’ll take travelers (${interest.people} waiting)` : 'I’ll take travelers'}</button>)}

      {err && <p className="form-error" role="alert">{err}</p>}
    </section>
  );
}
