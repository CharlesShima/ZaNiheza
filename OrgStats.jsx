import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading } from './Common';
import { DailyBars, Funnel, RangePicker, RankBars, Tiles, money, sourceName } from './Analytics';
import { useAsync } from '../lib/useAsync';
import { useContent } from '../lib/settings';
import { getOrganizerAnalytics } from '../lib/api';
import { formatDate, formatPrice } from '../lib/format';
import { orgPath } from '../lib/organizerSite';

const pct = (a, b) => (Number(b) ? `${Math.round((Number(a) / Number(b)) * 100)}%` : '–');

// Organizer dashboard > Analytics: reach, interest and sales for every event.
// The audience (where people are from, what they love, when they look) is on the higher plan.
export default function OrgStats({ orgId = null }) {
  const c = useContent();
  const [days, setDays] = useState(30);
  const { data, loading, error } = useAsync(() => getOrganizerAnalytics(days, orgId), [days, orgId]);
  if (loading && !data) return <Loading />;
  if (error) return <p className="note">Analytics appear once the latest update is installed. ({error.message})</p>;
  const d = data || {};
  const events = d.events || [];
  const seats = (d.sales || []).reduce((s, r) => s + Number(r.seats || 0), 0);
  const a = d.audience;
  return (
    <div className="stack an" style={{ gap: '1.4rem' }}>
      <div className="an-head">
        <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Analytics</h2>
        <RangePicker days={days} onChange={setDays} />
      </div>
      <Tiles items={[
        { label: 'times your events were seen in the Feed and lists', value: Number(d.impressions) || 0 },
        { label: 'event page views', value: Number(d.views) || 0, note: `${Number(d.visitors) || 0} people` },
        { label: 'saved to My List', value: Number(d.saves) || 0 },
        { label: 'likes', value: Number(d.likes) || 0 },
        { label: 'paid tickets (all time)', value: seats, note: money(d.sales) },
        { label: '“I’m in” for free events', value: Number(d.free_going) || 0 },
      ]} />
      <section className="card stack">
        <h3 style={{ margin: 0 }}>Page views per day</h3>
        <DailyBars data={d.daily || []} />
      </section>
      <div className="an-two">
        <section className="card stack">
          <h3 style={{ margin: 0 }}>From seen to sold</h3>
          <Funnel steps={[
            { label: 'Seen in the Feed or a list', value: d.impressions },
            { label: 'Opened the event', value: d.views },
            { label: 'Saved or liked', value: Number(d.saves || 0) + Number(d.likes || 0) },
            { label: 'Booked or joined', value: d.joins },
          ]} />
        </section>
        <section className="card stack">
          <h3 style={{ margin: 0 }}>Where people come from</h3>
          <RankBars rows={d.sources || []} name={(r) => sourceName(r.source)} value={(r) => r.views} empty="Share your event link to see where buyers come from." />
          {d.devices && (d.devices.mobile || d.devices.desktop) ? <p className="small muted" style={{ margin: 0 }}>{pct(d.devices.mobile, Number(d.devices.mobile || 0) + Number(d.devices.desktop || 0))} on a phone.</p> : null}
        </section>
      </div>

      <section className="card stack">
        <h3 style={{ margin: 0 }}>Each event</h3>
        {!events.length ? <p className="an-empty">Create your first event to see how it sells.</p> : (
          <div className="table-scroll">
            <table className="an-table">
              <thead><tr><th>Event</th><th>Seen</th><th>Views</th><th>Saves</th><th>Sold</th><th>Revenue</th><th>View to sale</th></tr></thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <td><Link to={`/events/${e.slug}`}>{e.title}</Link><small>{formatDate(e.starts_at, { day: 'numeric', month: 'short' })}{e.status !== 'approved' ? ` · ${e.status}` : ''}</small></td>
                    <td>{e.impressions}</td>
                    <td>{e.views}</td>
                    <td>{e.saves}</td>
                    <td>{Number(e.price) > 0 ? `${e.paid_seats}${e.capacity ? ` / ${e.capacity}` : ''}` : `${e.going} going`}{e.requests ? <small>{e.requests} waiting</small> : null}</td>
                    <td>{Number(e.price) > 0 ? formatPrice(e.revenue, e.currency) : 'Free'}</td>
                    <td>{pct(Number(e.price) > 0 ? e.paid_seats : e.going, e.views)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card stack">
        <h3 style={{ margin: 0 }}>Your audience</h3>
        {a ? (
          <>
            <p className="small muted" style={{ margin: 0 }}>{a.people} signed-in members looked at your events. Groups smaller than 3 people are left out so nobody can be singled out.</p>
            <div className="an-two">
              <div><h4>Where they’re from</h4><RankBars rows={a.countries || []} value={(r) => r.people} empty="Not enough people yet." /></div>
              <div><h4>What they love</h4><RankBars rows={a.interests || []} value={(r) => r.people} empty="Not enough people yet." /></div>
            </div>
            <div>
              <h4>When they look (Kigali time)</h4>
              <RankBars rows={(a.hours || []).slice().sort((x, y) => y.views - x.views).slice(0, 5)} name={(r) => `${String(r.hour).padStart(2, '0')}:00`} value={(r) => r.views} empty="Not enough views yet." />
              <p className="small muted" style={{ margin: 0 }}>Post or share your event just before these hours.</p>
            </div>
          </>
        ) : (
          <div className="an-locked">
            <b>See who your buyers are</b>
            <span>Where people are from, what they love and the best time to post. Included in {c.pricing_b_name || 'the higher plan'}.</span>
            <a className="btn btn--amber btn--small" href={orgPath('/pricing')}>See plans</a>
          </div>
        )}
      </section>
      <p className="small muted" style={{ margin: 0 }}>Counting started with this update. A person who opens the same event twice within 30 minutes counts once. You see totals, never who looked.</p>
    </div>
  );
}
