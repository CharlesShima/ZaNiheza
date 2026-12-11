import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestTrip } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatPrice, seatsLeft } from '../lib/format';
import { CANCELLATION_PLACEHOLDER } from '../lib/content';
import CheckoutSheet from './CheckoutSheet';

// Seat selector + total + Request to book. Used on Trip cards (landing) and the Trip page.
// Checkout is design UI only (P0 live, Dec 11, 2026): the sheet shows the
// itemized total and the cancellation proposal, but no real payment is wired —
// Flutterwave is not signed up yet. The sheet's "Pay" creates a booking
// request (status 'requested', as today); nothing is ever marked paid.
export default function BookControls({ trip, compact = false }) {
  const { user } = useAuth();
  const left = seatsLeft(trip);
  const [seats, setSeats] = useState(1);
  const [sheet, setSheet] = useState(false);
  const [sent, setSent] = useState(false);
  const [sentSeats, setSentSeats] = useState(1);
  const [error, setError] = useState('');
  const priced = trip.price != null && Number(trip.price) > 0;
  const started = trip.starts_at && new Date(trip.starts_at) < new Date();
  const cutoff = trip.starts_at ? new Date(new Date(trip.starts_at).getTime() - (Number(trip.booking_cutoff_hours) || 0) * 3600000) : null;
  const closed = !started && cutoff && cutoff < new Date();
  const max = Math.max(1, Math.min(left, 15));
  const labelId = `seats-${trip.id}`;
  const total = priced ? Number(trip.price) * seats : 0;

  async function request(n = seats) {
    setError('');
    await requestTrip(trip.id, n);
    setSentSeats(n);
    setSent(true);
  }

  if (sent) {
    return (
      <div className="stack" style={{ gap: '.6rem' }}>
        <p className="ev-done" role="status">Request sent for {sentSeats} seat{sentSeats > 1 ? 's' : ''}. We’ll confirm your place and how to pay.</p>
        <Link className="btn btn--outline btn--block" to="/me?tab=bookings">See my bookings</Link>
      </div>
    );
  }

  let action;
  if (started || trip.status === 'completed') action = <button className="btn btn--navy btn--block" disabled>This Trip has taken place</button>;
  else if (closed) action = <button className="btn btn--navy btn--block" disabled>Booking has closed</button>;
  else if (left === 0) action = <button className="btn btn--navy btn--block" disabled>Full — watch for the next date</button>;
  else if (!user) action = <Link className="btn btn--amber btn--block" to={`/join?next=${encodeURIComponent(`/trips/${trip.slug}?book=1`)}`}>Join free to request a seat</Link>;
  else action = <button className="btn btn--amber btn--block" onClick={() => setSheet(true)}>Request to book{priced ? ` — ${formatPrice(total, trip.currency)}` : ''}</button>;

  return (
    <div className="stack" style={{ gap: compact ? '.6rem' : '1rem' }}>
      {left > 0 && !started && !closed && (
        <div className="seat-row">
          <span className="label" id={labelId}>Seats</span>
          <div className={`seat-picker ${compact ? 'seat-picker--sm' : ''}`} role="group" aria-labelledby={labelId}>
            <button type="button" aria-label="One fewer seat" onClick={() => setSeats((s) => Math.max(1, s - 1))}>−</button>
            <output aria-live="polite">{seats}</output>
            <button type="button" aria-label="One more seat" onClick={() => setSeats((s) => Math.min(max, s + 1))}>+</button>
          </div>
        </div>
      )}
      {priced && !compact && (
        <div className="book-total">
          <div className="total-row"><span>Price per person</span><b>{formatPrice(Number(trip.price), trip.currency)}</b></div>
          <div className="total-row"><span>Seats × {seats}</span><b>{formatPrice(total, trip.currency)}</b></div>
          <div className="total-row"><span>Booking fee</span><b>{formatPrice(0, trip.currency)}</b></div>
          <div className="total-row total-row--grand"><span>Total due today</span><b>{formatPrice(total, trip.currency)}</b></div>
        </div>
      )}
      {priced && compact && <div className="total-row"><span>Total</span><b>{formatPrice(total, trip.currency)}</b></div>}
      {!compact && <p className="small" style={{ margin: 0 }}><strong>Cancellation (design proposal — to confirm):</strong> {CANCELLATION_PLACEHOLDER}</p>}
      {action}
      {error && <p className="form-error" role="alert">{error}</p>}
      {!started && !closed && cutoff && Number(trip.booking_cutoff_hours) > 0 && <p className="small muted" style={{ margin: 0 }}>Book until {Number(trip.booking_cutoff_hours) >= 24 ? `${Number(trip.booking_cutoff_hours) / 24} day${Number(trip.booking_cutoff_hours) > 24 ? 's' : ''}` : `${trip.booking_cutoff_hours} hour${Number(trip.booking_cutoff_hours) > 1 ? 's' : ''}`} before the start.</p>}
      <p className="secure">Demo checkout — no payment will be taken. We confirm your seat, then send you how to pay. Your Trip chat opens once you’ve paid.</p>
      {sheet && <CheckoutSheet trip={trip} seats={seats} onClose={() => setSheet(false)} onSent={(n) => { setSentSeats(n); setSent(true); }} />}
    </div>
  );
}
