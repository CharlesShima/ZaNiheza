import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading } from './Common';
import { DailyBars, Funnel, RangePicker, RankBars, Tiles, money, sourceName } from './Analytics';
import { PictoAudience, PictoMoney } from './Icons';
import { useAsync } from '../lib/useAsync';
import { getHostAnalytics, getMyPostStats } from '../lib/api';
import { formatDate } from '../lib/format';

const sum = (...xs) => xs.reduce((s, x) => s + (Number(x) || 0), 0);
const KIND = { trip: 'Trip', event: 'Event', group: 'Group you lead' };

function SectionHead({ icon, title, sub }) {
  return (
    <div className="an-section-head">
      <span className="an-section-head__icon" aria-hidden="true">{icon}</span>
      <span>
        <h3>{title}</h3>
        <p>{sub}</p>
      </span>
    </div>
  );
}

// Host dashboard > Stats, in two separate worlds (Charles, 15 Dec 2026):
// Money & bookings (revenue, bookings, conversion views and charts) and
// Audience & engagement (followers, saves, likes, comments, reposts).
// Engagement/followers are never merged into the revenue row.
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
  return (
    <div className="stack an" style={{ gap: '1.4rem' }}>
      <div className="an-head">
        <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Your stats</h2>
        <RangePicker days={days} onChange={setDays} />
      </div>
      <div className="segmented an-tabs" role="tablist" aria-label="Stats sections">
        <button type="button" role="tab" aria-selected={tab === 'money'} className={tab === 'money' ? 'is-on' : ''} onClick={() => setTab('money')}>
          <PictoMoney /> Money &amp; bookings
        </button>
        <button type="button" role="tab" aria-selected={tab === 'audience'} className={tab === 'audience' ? 'is-on' : ''} onClick={() => setTab('audience')}>
          <PictoAudience /> Audience &amp; engagement
        </button>
      </div>

      {tab === 'money' && (
        <section className="stack an-section" aria-label="Money and bookings" style={{ gap: '1.2rem' }}>
          <SectionHead icon={<PictoMoney />} title="Money & bookings" sub="What you earned, who booked, and the views that lead to bookings." />
          <Tiles className="an-tiles--money" items={[
            { label: 'earned (paid bookings)', value: money(d.earned) },
            { label: 'people booked', value: sum(booked.trip, booked.event, booked.go_together, booked.host_time) },
            { label: 'views of your page, Trips and events', value: views },
            { label: 'people who looked', value: sum(p.visitors, t.visitors, e.visitors) },
          ]} />
          <section className="card stack">
            <h3 style={{ margin: 0 }}>Views per day</h3>
            <DailyBars data={daily} />
          </section>
          <div className="an-two">
            <section className="card stack">
              <h3 style={{ margin: 0 }}>From seen to booked</h3>
              <Funnel steps={[
                { label: 'Seen in a list', value: sum(t.impressions, e.impressions) },
                { label: 'Opened', value: sum(t.views, e.views) },
                { label: 'Saved, liked or going', value: sum(t.saves, e.saves, t.likes, e.likes, e.going) },
                { label: 'Joined or booked', value: sum(t.joins, e.joins) },
              ]} />
            </section>
            <section className="card stack">
              <h3 style={{ margin: 0 }}>Where people come from</h3>
              <RankBars rows={Object.entries(sources).map(([source, v]) => ({ source, views: v })).sort((a, b) => b.views - a.views).slice(0, 6)}
                name={(r) => sourceName(r.source)} value={(r) => r.views} empty="Share your page link to get your first visitors." />
            </section>
          </div>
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

      {tab === 'audience' && (
        <section className="stack an-section" aria-label="Audience and engagement" style={{ gap: '1.2rem' }}>
          <SectionHead icon={<PictoAudience />} title="Audience & engagement" sub="Your followers and how people respond to your posts. Separate from revenue." />
          <Tiles className="an-tiles--audience" items={[
            { label: 'followers', value: Number(d.followers) || 0, note: d.new_followers ? `+${d.new_followers} in this period` : null },
            { label: 'saves and likes', value: sum(t.saves, e.saves, t.likes, e.likes) },
            posts.data && { label: 'Engagement on your posts', parts: [
              { label: 'Likes', value: posts.data.likes },
              { label: 'Comments', value: posts.data.comments },
              { label: 'Reposts', value: posts.data.reposts },
            ] },
          ]} />
          {!posts.data && !hostId && <p className="an-empty">Post engagement appears here once your posts start getting likes, comments and reposts.</p>}
        </section>
      )}

      <p className="small muted" style={{ margin: 0 }}>Counting started with this update. A person who opens the same page twice within 30 minutes counts once. You never see who looked, only totals.</p>
    </div>
  );
}
