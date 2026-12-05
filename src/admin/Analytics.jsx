import { useEffect, useState } from 'react';
import { DailyBars, RangePicker, RankBars, Tiles, money, sourceName } from '../components/Analytics';
import HostStats from '../components/HostStats';
import OrgStats from '../components/OrgStats';
import { useAsync } from '../lib/useAsync';
import { getAdminAnalytics } from '../lib/api';
import { supabase } from '../lib/supabase';
import { formatDate, formatPrice } from '../lib/format';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
const num = (v) => Number(v || 0);

// Admin > Analytics: the whole platform, plus any one organizer's or host's own dashboard numbers
export default function Analytics() {
  const [days, setDays] = useState(30);
  const [view, setView] = useState('platform');
  const [orgs, setOrgs] = useState([]);
  const [hosts, setHosts] = useState([]);
  const [pick, setPick] = useState('');
  const { data, loading, error } = useAsync(() => getAdminAnalytics(days), [days]);
  useEffect(() => {
    supabase.from('organizers').select('id, name, plan').order('name').then(({ data: r }) => setOrgs(r || []));
    supabase.from('hosts').select('id, name').eq('status', 'approved').order('name').then(({ data: r }) => setHosts(r || []));
  }, []);
  const d = data || {};
  const actions = d.actions || {};
  const booked = d.bookings || {};

  return (
    <div className="an an--admin">
      <div className="admin-head an-head">
        <h1>Analytics</h1>
        <div className="an-range" role="group" aria-label="Show">
          {[['platform', 'Whole platform'], ['organizer', 'One organizer'], ['host', 'One host']].map(([k, label]) => (
            <button key={k} type="button" aria-pressed={view === k} className={view === k ? 'is-on' : ''} onClick={() => { setView(k); setPick(''); }}>{label}</button>
          ))}
        </div>
      </div>

      {view !== 'platform' && (
        <div className="stack">
          <label className="form" style={{ maxWidth: 420 }}>{view === 'organizer' ? 'Organizer' : 'Host'}
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Choose</option>
              {(view === 'organizer' ? orgs : hosts).map((x) => <option key={x.id} value={x.id}>{x.name}{x.plan ? ` (plan ${x.plan})` : ''}</option>)}
            </select>
          </label>
          {pick && (view === 'organizer' ? <OrgStats key={pick} orgId={pick} /> : <HostStats key={pick} hostId={pick} />)}
          {pick && <p className="small muted">This is exactly what they see on their dashboard, except organizers on plan a don’t see the audience section.</p>}
        </div>
      )}

      {view === 'platform' && (loading && !data ? <p>Loading…</p> : error ? <p className="note">Run supabase/migration-2026-12-analytics.sql first. ({error.message})</p> : (
        <div className="stack" style={{ gap: '1.4rem' }}>
          <RangePicker days={days} onChange={setDays} />
          <Tiles items={[
            { label: 'people who visited', value: num(d.visitors), note: `${num(d.views)} page views` },
            { label: 'members active', value: num(d.active_members), note: `${num(d.members)} members in all` },
            { label: 'new members', value: num(d.new_members) },
            { label: 'people booked', value: num(booked.trip) + num(booked.event) + num(booked.go_together) + num(booked.host_time), note: `${num(booked.go_together)} in host groups` },
            { label: 'paid', value: money(d.revenue) },
            { label: 'saves · likes · going', value: `${num(actions.save)} · ${num(actions.like)} · ${num(actions.going)}` },
            { label: 'ticket-link taps (outside events)', value: num(actions.ticket_click) },
            { label: 'verified hosts · venues', value: `${num(d.hosts)} · ${num(d.organizers)}` },
          ]} />
          <div className="an-two">
            <section className="card stack"><h3 style={{ margin: 0 }}>Page views per day</h3><DailyBars data={d.daily || []} field="views" label="views" /></section>
            <section className="card stack"><h3 style={{ margin: 0 }}>New members per day</h3><DailyBars data={d.daily || []} field="members" label="new members" /></section>
          </div>
          <div className="an-two">
            <section className="card stack"><h3 style={{ margin: 0 }}>Bookings per day</h3><DailyBars data={d.daily || []} field="bookings" label="bookings" /></section>
            <section className="card stack"><h3 style={{ margin: 0 }}>Where visitors come from</h3><RankBars rows={d.sources || []} name={(r) => sourceName(r.source)} value={(r) => r.views} /></section>
          </div>
          <section className="card stack">
            <h3 style={{ margin: 0 }}>Events people care about most</h3>
            <p className="small muted" style={{ margin: 0 }}>Ranked by saves, likes, going and joins, then views.</p>
            {!(d.top_events || []).length ? <p className="an-empty">No event activity yet.</p> : (
              <div className="table-scroll">
                <table className="an-table">
                  <thead><tr><th>Event</th><th>Views</th><th>Likes</th><th>Saves</th><th>Going</th><th>Joined</th><th>Host claims</th></tr></thead>
                  <tbody>
                    {d.top_events.map((e) => (
                      <tr key={e.id}>
                        <td><a href={`${SITE}/events/${e.slug}`} target="_blank" rel="noreferrer">{e.title}</a><small>{e.shared ? 'Shared event · ' : ''}{e.runner} · {formatDate(e.starts_at, { day: 'numeric', month: 'short' })}</small></td>
                        <td>{e.views}</td><td>{e.likes}</td><td>{e.saves}</td><td>{e.going}</td><td>{e.joins}</td><td>{e.claims}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <div className="an-two">
            <section className="card stack">
              <h3 style={{ margin: 0 }}>Organizers whose events get the most interest</h3>
              <RankBars rows={d.top_runners || []} name={(r) => `${r.name} (${r.events} event${r.events > 1 ? 's' : ''})`} value={(r) => r.interest} empty="No interest yet." />
            </section>
            <section className="card stack">
              <h3 style={{ margin: 0 }}>Events hosts are taking groups to</h3>
              {!(d.claimed || []).length ? <p className="an-empty">No host groups yet.</p> : (
                <ul className="an-list">
                  {d.claimed.map((g) => (
                    <li key={`${g.slug}-${g.host}`}><a href={`${SITE}/events/${g.slug}`} target="_blank" rel="noreferrer">{g.event}</a><span>{g.host} · {Number(g.price) > 0 ? formatPrice(g.price, g.currency) : 'Free'} · {g.booked} / {g.max}</span></li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          {d.audience && (
            <section className="card stack">
              <h3 style={{ margin: 0 }}>Who looks at events</h3>
              <p className="small muted" style={{ margin: 0 }}>{d.audience.people} signed-in members. Groups under 3 people are left out.</p>
              <div className="an-two">
                <div><h4>Home country</h4><RankBars rows={d.audience.countries || []} value={(r) => r.people} empty="Not enough people yet." /></div>
                <div><h4>Interests</h4><RankBars rows={d.audience.interests || []} value={(r) => r.people} empty="Not enough people yet." /></div>
              </div>
            </section>
          )}
          <p className="small muted">Counting started when supabase/migration-2026-12-analytics.sql was run. Members never see these numbers; organizers and hosts see totals for their own events only.</p>
        </div>
      ))}
    </div>
  );
}
