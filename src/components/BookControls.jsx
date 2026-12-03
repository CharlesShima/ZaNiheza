import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestTrip } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatPrice, seatsLeft } from '../lib/format';

// Seat selector + total + Request to book. Used on Trip cards (landing) and the Trip page.
// Online payment comes later: for now the team confirms the request and sends how to pay.
export default function BookControls({ trip, compact = false }) {
  const { user } = useAuth();
  const left = seatsLeft(trip);
  const [seats, setSeats] = useState(1);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const priced = trip.price != null && Number(trip.price) > 0;
  const started = trip.starts_at && new Date(trip.starts_at) < new Date();
  const max = Math.max(1, Math.min(left, 15));
  const labelId = `seats-${trip.id}`;

  async function request() {
    setBusy(true); setError('');
    try { await requestTrip(trip.id, seats); setSent(true); } catch (e) { setError(e.message || 'Please try again.'); }
    setBusy(false);
  }

  if (sent) {
    return (
      <div className="stack" style={{ gap: '.6rem' }}>
        <p className="ev-done" role="status">Request sent for {seats} seat{seats > 1 ? 's' : ''}. We’ll confirm your place and how to pay.</p>
        <Link className="btn btn--outline btn--block" to="/me?tab=bookings">See my bookings</Link>
      </div>
    );
  }

  let action;
  if (started || trip.status === 'completed') action = <button className="btn btn--navy btn--block" disabled>This Trip has taken place</button>;
  else if (left === 0) action = <button className="btn btn--navy btn--block" disabled>Full — watch for the next date</button>;
  else if (!user) action = <Link className="btn btn--amber btn--block" to={`/join?next=${encodeURIComponent(`/trips/${trip.slug}?book=1`)}`}>Join free to request a seat</Link>;
  else action = <button className="btn btn--amber btn--block" onClick={request} disabled={busy}>{busy ? 'Sending…' : `Request ${seats} seat${seats > 1 ? 's' : ''}`}</button>;

  return (
    <div className="stack" style={{ gap: compact ? '.6rem' : '1rem' }}>
      {left > 0 && !started && (
        <div className="seat-row">
          <span className="label" id={labelId}>Seats</span>
          <div className={`seat-picker ${compact ? 'seat-picker--sm' : ''}`} role="group" aria-labelledby={labelId}>
            <button type="button" aria-label="One fewer seat" onClick={() => setSeats((s) => Math.max(1, s - 1))}>−</button>
            <output aria-live="polite">{seats}</output>
            <button type="button" aria-label="One more seat" onClick={() => setSeats((s) => Math.min(max, s + 1))}>+</button>
          </div>
        </div>
      )}
      {priced && <div className="total-row"><span>Total</span><b>{formatPrice(Number(trip.price) * seats, trip.currency)}</b></div>}
      {action}
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="secure">No payment now. We confirm your seat, then send you how to pay. Your Trip chat opens once you’ve paid.</p>
    </div>
  );
}
