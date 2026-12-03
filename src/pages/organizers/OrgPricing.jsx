import { useState } from 'react';
import OrgLink from '../../components/OrgLink';
import Seo from '../../components/Seo';
import { useContent } from '../../lib/settings';

const Tick = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>;

// "5% + RWF 300" → { pct: 5, flat: 300 } so the calculator below always matches the plan text
function parseFee(text) {
  const pct = Number((String(text).match(/([\d.]+)\s*%/) || [])[1] || 0);
  const flat = Number(((String(text).match(/RWF\s*([\d,]+)/i) || [])[1] || '0').replace(/,/g, ''));
  return { pct, flat };
}
const rwf = (n) => `RWF ${Math.round(n).toLocaleString('en-US')}`;

// organizer.zaniheza.com/pricing: two plans. All wording is editable in Admin > Website settings > Page text.
export default function OrgPricing() {
  const c = useContent();
  const [price, setPrice] = useState(10000);
  const plans = [
    { key: 'a', name: c.pricing_a_name, fee: c.pricing_a_fee, free: c.pricing_a_free, features: c.pricing_a_features },
    { key: 'b', name: c.pricing_b_name, fee: c.pricing_b_fee, free: c.pricing_b_free, features: c.pricing_b_features, best: true },
  ];
  return (
    <div className="op">
      <Seo title="Pricing for organizers" description={c.pricing_intro} />
      <section className="op-head">
        <div className="container">
          <p className="op-kicker">Pricing</p>
          <h1>{c.pricing_title}</h1>
          <p className="op-intro">{c.pricing_intro}</p>
        </div>
      </section>
      <section className="container op-plans">
        {plans.map((p) => (
          <article key={p.key} className={`op-plan${p.best ? ' op-plan--best' : ''}`}>
            {p.best && <span className="op-plan__flag">Best for selling out</span>}
            <h2>{p.name}</h2>
            <p className="op-plan__fee"><b>{p.fee}</b><span>per paid ticket</span></p>
            <p className="op-plan__free">{p.free}</p>
            <ul>{String(p.features || '').split('\n').filter(Boolean).map((f) => <li key={f}><Tick />{f}</li>)}</ul>
            <OrgLink to="/join" className={p.best ? 'ol-cta op-plan__cta' : 'op-plan__cta op-plan__cta--outline'}>Create an Event</OrgLink>
          </article>
        ))}
      </section>
      <section className="container op-calc" aria-labelledby="calc-title">
        <div>
          <h2 id="calc-title">What a ticket costs the buyer</h2>
          <label>Your ticket price (RWF)
            <input type="number" min="0" step="500" value={price} onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))} />
          </label>
        </div>
        <div className="op-calc__rows">
          {plans.map((p) => {
            const { pct, flat } = parseFee(p.fee);
            const fee = price > 0 ? price * pct / 100 + flat : 0;
            return (
              <div key={p.key}>
                <span>{p.name}</span>
                <b>{rwf(price + fee)}</b>
                <small>You get {rwf(price)} · fee {rwf(fee)}</small>
              </div>
            );
          })}
        </div>
      </section>
      <section className="container op-note"><p>{c.pricing_note}</p></section>
    </div>
  );
}
