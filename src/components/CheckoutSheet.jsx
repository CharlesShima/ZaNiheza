// Checkout design UI only (P0 live, Dec 11, 2026). No real payment is wired:
// Flutterwave is not signed up yet and the cancellation rule is unconfirmed.
// The "Pay" button creates a booking request (status 'requested', as today)
// and shows a sample confirmation. Nothing is ever marked paid from this UI.
// startFlutterwaveCheckout() in lib/api.js throws "Not connected — design only".
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestTrip } from '../lib/api';
import { formatPrice } from '../lib/format';
import { CANCELLATION_PLACEHOLDER } from '../lib/content';

export default function CheckoutSheet({ trip, seats, onClose, onSent }) {
  const [step, setStep] = useState(1);
  const [method, setMethod] = useState('momo');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const priced = trip.price != null && Number(trip.price) > 0;
  const total = priced ? Number(trip.price) * seats : 0;

  async function pay() {
    setBusy(true); setError('');
    try {
      await requestTrip(trip.id, seats);
      onSent?.(seats);
      setStep(3);
    } catch (e) { setError(e.message || 'Please try again.'); }
    setBusy(false);
  }

  return (
    <div className="sheet" role="presentation" onClick={onClose}>
      <div className="sheet__panel checkout" role="dialog" aria-modal="true" aria-label="Checkout" onClick={(e) => e.stopPropagation()}>
        <div className="sheet__head">
          <strong>{step === 3 ? 'Request sent' : 'Checkout'}</strong>
          <button type="button" className="sheet__x" onClick={onClose} aria-label="Close checkout">×</button>
        </div>
        <p className="checkout__demo" role="note">Demo checkout — no payment will be taken.</p>

        {step === 1 && (
          <div className="stack" style={{ gap: '1rem' }}>
            <p className="small" style={{ margin: 0 }}>Step 1 of 2 — Review your booking</p>
            <h2 style={{ margin: 0 }}>{trip.title}</h2>
            {priced ? (
              <div className="book-total">
                <div className="total-row"><span>Price per person</span><b>{formatPrice(Number(trip.price), trip.currency)}</b></div>
                <div className="total-row"><span>Seats × {seats}</span><b>{formatPrice(total, trip.currency)}</b></div>
                <div className="total-row"><span>Booking fee</span><b>{formatPrice(0, trip.currency)}</b></div>
                <div className="total-row total-row--grand"><span>Total due today</span><b>{formatPrice(total, trip.currency)}</b></div>
              </div>
            ) : (
              <p className="small muted" style={{ margin: 0 }}>Price to confirm — the team will confirm your place and how to pay.</p>
            )}
            <p className="small" style={{ margin: 0 }}><strong>Cancellation (design proposal — to confirm):</strong> {CANCELLATION_PLACEHOLDER}</p>
            <button type="button" className="btn btn--amber btn--block" onClick={() => setStep(2)}>
              Continue to payment{priced ? ` — ${formatPrice(total, trip.currency)}` : ''}
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="stack" style={{ gap: '1rem' }}>
            <p className="small" style={{ margin: 0 }}>Step 2 of 2 — How do you want to pay?</p>
            <div className="checkout__methods" role="radiogroup" aria-label="Payment method">
              <label className={`checkout__method ${method === 'momo' ? 'is-on' : ''}`}>
                <input type="radio" name="checkout-method" value="momo" checked={method === 'momo'} onChange={() => setMethod('momo')} />
                <span><strong>Mobile money</strong><br /><span className="small muted">MTN MoMo / Airtel Money</span></span>
              </label>
              <label className={`checkout__method ${method === 'card' ? 'is-on' : ''}`}>
                <input type="radio" name="checkout-method" value="card" checked={method === 'card'} onChange={() => setMethod('card')} />
                <span><strong>Card</strong><br /><span className="small muted">Visa / Mastercard</span></span>
              </label>
            </div>
            {method === 'momo' && (
              <label className="field">
                <span className="label">Mobile money number</span>
                <input type="tel" inputMode="tel" autoComplete="tel" placeholder="+250 7XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
            )}
            {method === 'card' && (
              <p className="small muted" style={{ margin: 0 }}>Card details are entered on the Flutterwave page once it is connected — design only for now.</p>
            )}
            <button type="button" className="btn btn--amber btn--block" onClick={pay} disabled={busy}>
              {busy ? 'Sending…' : priced ? `Pay ${formatPrice(total, trip.currency)} with Flutterwave` : 'Send request'}
            </button>
            <p className="small muted" style={{ margin: 0, textAlign: 'center' }}>Design preview — no payment will be taken. Your request is sent and the team confirms your place.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="button" className="btn btn--ghost btn--block" onClick={() => setStep(1)}>Back to review</button>
          </div>
        )}

        {step === 3 && (
          <div className="stack" style={{ gap: '1rem' }}>
            <p className="ev-done" role="status">Request sent for {seats} seat{seats > 1 ? 's' : ''}. No payment was taken — this is a preview of the checkout design.</p>
            <p className="small" style={{ margin: 0 }}>Sample reference: <strong>ZNH-SAMPLE</strong> (sample — not a real booking reference).</p>
            {priced && <p className="small" style={{ margin: 0 }}>Total shown: <strong>{formatPrice(total, trip.currency)}</strong>. We&rsquo;ll confirm your place and how to pay.</p>}
            <p className="small" style={{ margin: 0 }}><strong>Cancellation (design proposal — to confirm):</strong> {CANCELLATION_PLACEHOLDER}</p>
            <Link className="btn btn--navy btn--block" to="/me?tab=bookings">See my bookings</Link>
            <button type="button" className="btn btn--ghost btn--block" onClick={onClose}>Done</button>
          </div>
        )}
      </div>
    </div>
  );
}
