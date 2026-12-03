import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { requestHostTime } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatPrice } from '../lib/format';

const tomorrow = () => { const d = new Date(Date.now() + 36 * 3600e3); return d.toISOString().slice(0, 10); };

// "Book [host]": travelers request a host's time by the hour, half day (4 h) or full day (8 h)
export default function BookMeCard({ host, rates }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const units = [
    rates.hourly != null && ['hour', 'Hourly', `${formatPrice(rates.hourly, rates.currency)}/h`],
    rates.half_day != null && ['half_day', 'Half day', '4 h'],
    rates.full_day != null && ['full_day', 'Full day', '8 h'],
  ].filter(Boolean);
  const [unit, setUnit] = useState(units.find((u) => u[0] === 'half_day')?.[0] || units[0]?.[0]);
  const [date, setDate] = useState('');
  const [start, setStart] = useState(unit === 'full_day' ? '08:00' : '09:00');
  const [hours, setHours] = useState(Math.max(1, rates.min_hours || 1));
  const [people, setPeople] = useState(1);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  if (!units.length) return null;
  const first = host.name.split(' ')[0];
  const total = unit === 'hour' ? Number(rates.hourly) * hours : unit === 'half_day' ? Number(rates.half_day) : Number(rates.full_day);
  const summary = unit === 'hour' ? `${hours} hour${hours > 1 ? 's' : ''}` : unit === 'half_day' ? 'Half day, 4 hours' : 'Full day, 8 hours';

  async function submit(e) {
    e.preventDefault();
    if (!date || !start) { setError('Choose a date and start time.'); return; }
    setBusy(true); setError('');
    try {
      await requestHostTime({ hostId: host.id, unit, hours: unit === 'hour' ? hours : null, startsAt: new Date(`${date}T${start}`).toISOString(), people, note });
      setSent(true);
    } catch (err) { setError(err.message || 'Please try again.'); }
    setBusy(false);
  }

  if (sent) {
    return (
      <div className="card bookme" id="book">
        <h2 className="h3" style={{ margin: 0 }}>Request sent</h2>
        <p className="ev-done" role="status">We’ll confirm with {first} and send you how to pay. The chat opens once it’s paid.</p>
        <Link className="btn btn--outline btn--block" to="/me?tab=bookings">See my bookings</Link>
      </div>
    );
  }
  return (
    <form className="card bookme" id="book" onSubmit={submit}>
      <h2 className="h3" style={{ margin: 0 }}>Book {first}</h2>
      <p className="small muted" style={{ margin: 0 }}>A private plan with {first} for you and your group, at a time you choose.</p>
      <div className="bookme__units" role="radiogroup" aria-label="How long">
        {units.map(([k, label, sub]) => (
          <button key={k} type="button" role="radio" aria-checked={unit === k} className={unit === k ? 'is-on' : ''} onClick={() => setUnit(k)}>{label}<span>{sub}</span></button>
        ))}
      </div>
      <label>Date<input type="date" required min={tomorrow()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="bookme__row">
        <label>Start<input type="time" required value={start} onChange={(e) => setStart(e.target.value)} /></label>
        {unit === 'hour'
          ? <label>Hours<input type="number" min={Math.max(1, rates.min_hours || 1)} max="8" value={hours} onChange={(e) => setHours(Math.min(8, Math.max(1, Number(e.target.value) || 1)))} /></label>
          : <label>People<input type="number" min="1" max={rates.max_people || 6} value={people} onChange={(e) => setPeople(Math.min(rates.max_people || 6, Math.max(1, Number(e.target.value) || 1)))} /></label>}
      </div>
      {unit === 'hour' && <label>People<input type="number" min="1" max={rates.max_people || 6} value={people} onChange={(e) => setPeople(Math.min(rates.max_people || 6, Math.max(1, Number(e.target.value) || 1)))} /></label>}
      <label>Anything {first} should know? <span className="hint">(optional)</span><textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. market visit, then coffee" /></label>
      <div className="total-row"><span>{summary}</span><b>{formatPrice(total, rates.currency)}</b></div>
      {user
        ? <button className="btn btn--amber btn--block" disabled={busy}>{busy ? 'Sending…' : 'Request to book'}</button>
        : <Link className="btn btn--amber btn--block" to={`/join?next=${encodeURIComponent(`${pathname}#book`)}`}>Join free to request</Link>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="small muted" style={{ margin: 0 }}>No payment now. Book at least {rates.notice_hours || 24} hours ahead; up to {rates.max_people || 6} people.{rates.free_days ? ` Usually free: ${rates.free_days}.` : ''}</p>
    </form>
  );
}
