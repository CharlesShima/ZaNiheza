import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading } from './Common';
import { DailyBars, Funnel, RangePicker, RankBars, Tiles, money, sourceName } from './Analytics';
import { PictoAudience, PictoBookMe, PictoCashOut, PictoEvents, PictoMoney, PictoTrips } from './Icons';
import { useAsync } from '../lib/useAsync';
import { getHostAnalytics, getMyPostStats } from '../lib/api';
import { formatDate } from '../lib/format';

const sum = (...xs) => xs.reduce((s, x) => s + (Number(x) || 0), 0);
const KIND = { trip: 'Trip', event: 'Event', group: 'Group you lead' };
const OFFERINGS = [
  ['trip', 'Trips', PictoTrips],
  ['event', 'Events', PictoEvents],
  ['host_time', 'Book-Me', PictoBookMe],
  ['go_together', 'Groups', PictoAudience],
];

function SectionHead({ icon, title, sub }) {
  return (
    <div className="an-section-head">
      <span className="an-section-head__icon" aria-hidden="true">{icon}</span>
      <span><h3>{title}</h3><p>{sub}</p></span>
    </div>
  );
}

function revenueSeries(rows, days) {
  const byCurrency = {};
  (rows || []).forEach((r) => { byCurrency[r.currency || 'USD'] = (byCurrency[r.currency || 'USD'] || 0) + (Number(r.amount) || 0); });
  const currency = Object.entries(byCurrency).sort((a, b) => b[1] - a[1])[0]?.[0] || 'USD';
  const byDay = {};
  (rows || []).filter((r) => (r.currency || 'USD') === currency)
    .forEach((r) => { byDay[r.day] = (byDay[r.day] || 0) + (Number(r.amount) || 0); });
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(); dt.setDate(dt.getDate() - i);
    const day = dt.toISOString().slice(0, 10);
    out.push({ day, amount: byDay[day] || 0 });
  }
  return { currency, data: out, multi: Object.keys(byCurrency).length > 1 };
}

// Money focuses on revenue only: chart on top, by offering, cash out.
// Views / people who looked / views per day / sources are engagement.
export default function HostStats({ hostId = null }) {
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState('money');
  const { data, loading, error } = useAsync(() => getHostAnalytics(days, hostId), [days, hostId]);
  const posts = useAsync(() => (hostId ? Promise.resolve(null) : getMyPostStats(days).catch(() => null)), [days, hostId]);
  if (loading && !data) return <Loading />;
  if (error) return <p className="note">Stats appear once the latest update is installed. ({error.message})</p>;
  const d = data || {};
  const p = d.page || {}; const t = d.trips || {}; const e = d.events || {};
  const views = sum(p.views, t.views, e.views);
  const daily = (p.daily || []).map((row, i) => ({ day: row.day, views: sum(row.views, t.daily?.[i]?.views, e.daily?.[i]?.views) }));
  const sources = {};
  [...(p.sources || []), ...(t.sources || []), ...(e.sources || [])].forEach((s) => { sources[s.source] = (sources[s.source] || 0) + Number(s.views); });
  const booked = d.bookings || {};
  const items = d.items || [];
  const rev = revenueSeries(d.revenue_daily, days);
  const byType = {};
  (d.revenue_by_type || []).forEach((r) => {
    byType[r.kind] ||= { amounts: [], seats: 0 };
    byType[r.kind].amounts.push({ currency: r.currency, amount: r.amount });
    byType[r.kind].seats += Number(r.seats) || 0;
  });
  const hasBreakdown = Array.isArray(d.revenue_by_type);
  const offeringRows = OFFERINGS
    .map(([kind, label, Icon]) => ({ kind, label, Icon, ...(byType[kind] || { amounts: [], seats: Number(booked[kind]) || 0 }) }))
    .filter((r) => r.kind !== 'go_together' || r.seats > 0 || r.amounts.length);
  const maxOffering = Math.max(1, ...offeringRows.map((r) => r.amounts.reduce((s, a) => s + (Number(a.amount) || 0), 0)));
  return (
    <div className="stack an" style={{ gap: '1.4rem' }}>
      <div className="an-head">
        <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Your stats</h2>
        <RangePicker days={days} onChange={setDays} />
      </div>
      <div className="segmented an-tabs" role="tablist" aria-label="Stats sections">
        <button type="button" role="tab" aria-selected={tab === 'money'} className={tab === 'money' ? 'is-on' : ''} onClick={() => setTab('money')}><PictoMoney /> Money &amp; bookings</button>
        <button type="button" role="tab" aria-selected={tab === 'audience'} className={tab === 'audience' ? 'is-on' : ''} onClick={() => setTab('audience')}><PictoAudience /> Audience &amp; engagement</button>
      </div>

      {tab === 'money' && (
        <section className="stack an-section" aria-label="Money and bookings" style={{ gap: '1.2rem' }}>
          <SectionHead icon={<PictoMoney />} title="Money & bookings" sub="Revenue first: what you earned, by offering, and your cash out." />
          <section className="card stack">
            <h3 style={{ margin: 0 }}>Revenue per day</h3>
            {Array.isArray(d.revenue_daily)
              ? <DailyBars data={rev.data} field="amount" label={rev.currency} />
              : <p className="an-empty">Daily revenue chart appears once the latest database update is installed. Your earned total below is already counting.</p>}
            {rev.multi && <p className="small muted" style={{ margin: 0 }}>Chart shows {rev.currency}, your largest currency in this period. Totals keep currencies separate.</p>}
          </section>
          <Tiles className="an-tiles--money" items={[
            { label: 'earned (paid bookings)', value: money(d.earned) },
            { label: 'available to cash out', value: money(d.earned), note: 'Pending Flutterwave' },
            { label: 'people booked', value: sum(booked.trip, booked.event, booked.go_together, booked.host_time) },
            { label: 'pending revenue', value: d.pending_revenue ? money(d.pending_revenue) : '—', note: d.pending_bookings != null ? `${d.pending_bookings} people awaiting payment` : null },
          ]} />
          <section className="card stack">
            <h3 style={{ margin: 0 }}>Revenue by offering type</h3>
            <div className="an-offerings">
              {offeringRows.map(({ kind, label, Icon, amounts, seats }) => {
                const total = amounts.reduce((s, a) => s + (Number(a.amount) || 0), 0);
                return (
                  <article key={kind} className="an-offering">
                    <span className="an-offering__icon" aria-hidden="true"><Icon /></span>
                    <span className="an-offering__main">
                      <span className="an-offering__top"><b>{label}</b><strong>{amounts.length ? money(amounts) : hasBreakdown ? '0' : '—'}</strong></span>
                      <span className="an-offering__bar"><i style={{ width: `${total ? Math.max(4, (total / maxOffering) * 100) : 0}%` }} /></span>
                      <small>{seats} {seats === 1 ? 'person' : 'people'} booked{!hasBreakdown && seats ? ' · amount appears after the database update' : ''}</small>
                    </span>
                  </article>
                );
              })}
            </div>
          </section>
          <section className="card stack an-cashout">
            <div className="an-section-head">
              <span className="an-section-head__icon" aria-hidden="true"><PictoCashOut /></span>
              <span><h3>Cash out</h3><p>Available: <strong>{money(d.earned)}</strong>. Cash out opens once Flutterwave is active and your payout details are verified.</p></span>
            </div>
            <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn--amber" disabled aria-disabled="true">Cash out</button>
              <Link className="btn btn--outline" to="/host?tab=settings&payout=1">Set up payout details</Link>
            </div>
          </section>
          <section className="card stack">
            <h3 style={{ margin: 0 }}>From seen to booked</h3>
            <Funnel steps={[
              { label: 'Seen in a list', value: sum(t.impressions, e.impressions) },
              { label: 'Opened', value: sum(t.views, e.views) },
              { label: 'Saved, liked or going', value: sum(t.saves, e.saves, t.likes, e.likes, e.going) },
              { label: 'Joined or booked', value: sum(t.joins, e.joins) },
            ]} />
          </section>
        </section>
      )}

      {tab === 'audience' && (
        <section className="stack an-section" aria-label="Audience and engagement" style={{ gap: '1.2rem' }}>
          <SectionHead icon={<PictoAudience />} title="Audience & engagement" sub="Who looks, where they come from, and how people respond. Separate from revenue." />
          <Tiles className="an-tiles--audience" items={[
            { label: 'followers', value: Number(d.followers) || 0, note: d.new_followers ? `+${d.new_followers} in this period` : null },
            { label: 'saves and likes', value: sum(t.saves, e.saves, t.likes, e.likes) },
            { label: 'views of your page, Trips and events', value: views },
            { label: 'people who looked', value: sum(p.visitors, t.visitors, e.visitors) },
            posts.data && { label: 'Engagement on your posts', parts: [
              { label: 'Likes', value: posts.data.likes },
              { label: 'Comments', value: posts.data.comments },
              { label: 'Reposts', value: posts.data.reposts },
            ] },
          ]} />
          {!posts.data && !hostId && <p className="an-empty">Post engagement appears here once your posts start getting likes, comments and reposts.</p>}
          <section className="card stack">
            <h3 style={{ margin: 0 }}>Views per day</h3>
            <DailyBars data={daily} />
          </section>
          <section className="card stack">
            <h3 style={{ margin: 0 }}>Where people come from</h3>
            <RankBars rows={Object.entries(sources).map(([source, v]) => ({ source, views: v })).sort((a, b) => b.views - a.views).slice(0, 6)}
              name={(r) => sourceName(r.source)} value={(r) => r.views} empty="Share your page link to get your first visitors." />
          </section>
          <section className="card stack">
            <h3 style={{ margin: 0 }}>Each Trip, event and group</h3>
            {!items.length ? <p className="an-empty">Create a Trip or an event to see how each one does.</p> : (
              <div className="table-scroll">
                <table className="an-table">
                  <thead><tr><th>What</th><th>When</th><th>Views</th><th>Booked</th></tr></thead>
                  <tbody>
                    {items.map((it) => (
                      <tr key={`${it.type}-${it.id}`}>
                        <td><Link to={`/${it.type === 'trip' ? 'trips' : 'events'}/${it.slug}`}>{it.title}</Link><small>{KIND[it.type]}{it.status !== 'approved' && it.status !== 'active' ? ` · ${it.status}` : ''}</small></td>
                        <td>{it.starts_at ? formatDate(it.starts_at, { day: 'numeric', month: 'short' }) : ''}</td>
                        <td>{it.views}</td>
                        <td>{it.booked || 0}{it.capacity ? ` / ${it.capacity}` : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </section>
      )}
      <p className="small muted" style={{ margin: 0 }}>Counting started with this update. A person who opens the same page twice within 30 minutes counts once. You never see who looked, only totals.</p>
    </div>
  );
}
