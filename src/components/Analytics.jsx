import { useState } from 'react';
import { formatDate } from '../lib/format';

// Small, plain charts for the organizer, host and admin dashboards. One series each, brand navy, no chart library.
const SOURCE_NAMES = {
  feed: 'Feed', home: 'Home page', events: 'What’s on', event_page: 'Another event', host_page: 'Host pages', venue_page: 'Venue page',
  trips: 'Trips page', my_list: 'My List', member_page: 'Member pages', community: 'Community', site: 'Elsewhere on ZaNiheza', direct: 'Direct or app (e.g. WhatsApp)',
};
export const sourceName = (s) => SOURCE_NAMES[s] || (s?.startsWith('link:') ? `Link: ${s.slice(5)}` : s);
const n = (v) => Number(v || 0).toLocaleString('en-US');

export function RangePicker({ days, onChange }) {
  return (
    <div className="an-range" role="group" aria-label="Period">
      {[[7, '7 days'], [30, '30 days'], [90, '90 days']].map(([d, label]) => (
        <button key={d} type="button" aria-pressed={days === d} className={days === d ? 'is-on' : ''} onClick={() => onChange(d)}>{label}</button>
      ))}
    </div>
  );
}

export function Tiles({ items, className = '' }) {
  return (
    <div className={`an-tiles${className ? ` ${className}` : ''}`}>
      {items.filter(Boolean).map((t) => (
        <div key={t.label} className={`an-tile${t.parts ? ' an-tile--wide' : ''}`}>
          {t.parts ? (
            <span className="an-tile__parts">
              {t.parts.map((p) => (
                <span key={p.label} className="an-tile__part"><b>{typeof p.value === 'number' ? n(p.value) : p.value}</b><small>{p.label}</small></span>
              ))}
            </span>
          ) : (
            <b>{typeof t.value === 'number' ? n(t.value) : t.value}</b>
          )}
          <span>{t.label}</span>
          {t.note && <small>{t.note}</small>}
        </div>
      ))}
    </div>
  );
}

// Daily bars with a hover readout
export function DailyBars({ data = [], field = 'views', label = 'views' }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map((d) => Number(d[field]) || 0));
  const total = data.reduce((s, d) => s + (Number(d[field]) || 0), 0);
  const W = 640; const H = 160; const gap = 2;
  const bw = data.length ? (W - gap * (data.length - 1)) / data.length : 0;
  const h = hover !== null ? data[hover] : null;
  return (
    <figure className="an-chart">
      <figcaption>
        <span>{h ? `${formatDate(h.day, { weekday: 'short', day: 'numeric', month: 'short' })}: ${n(h[field])} ${label}` : `${n(total)} ${label} in this period`}</span>
      </figcaption>
      {total === 0 ? <p className="an-empty">Nothing yet. Numbers appear here as people find you.</p> : (
        <svg viewBox={`0 0 ${W} ${H + 2}`} role="img" aria-label={`${label} per day`} onMouseLeave={() => setHover(null)}>
          <line x1="0" x2={W} y1={H} y2={H} className="an-axis" />
          {data.map((d, i) => {
            const v = Number(d[field]) || 0;
            const bh = v ? Math.max(3, (v / max) * (H - 8)) : 0;
            const x = i * (bw + gap);
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1}>
                <rect x={x} y="0" width={bw + gap} height={H} fill="transparent" />
                {bh > 0 && <path className={hover === i ? 'an-bar is-on' : 'an-bar'} d={`M${x},${H} V${H - bh + Math.min(4, bw / 2)} q0,-${Math.min(4, bw / 2)} ${Math.min(4, bw / 2)},-${Math.min(4, bw / 2)} H${x + bw - Math.min(4, bw / 2)} q${Math.min(4, bw / 2)},0 ${Math.min(4, bw / 2)},${Math.min(4, bw / 2)} V${H} Z`} />}
              </g>
            );
          })}
        </svg>
      )}
      {total > 0 && data.length > 1 && (
        <div className="an-ticks"><span>{formatDate(data[0].day, { day: 'numeric', month: 'short' })}</span><span>{formatDate(data[data.length - 1].day, { day: 'numeric', month: 'short' })}</span></div>
      )}
    </figure>
  );
}

// A ranked list with a bar behind each value
export function RankBars({ rows = [], name = (r) => r.name, value = (r) => r.views, unit = '', empty = 'Nothing yet.' }) {
  const max = Math.max(1, ...rows.map((r) => Number(value(r)) || 0));
  if (!rows.length) return <p className="an-empty">{empty}</p>;
  return (
    <ul className="an-rank">
      {rows.map((r) => (
        <li key={name(r)}>
          <span className="an-rank__bar" style={{ width: `${Math.max(2, ((Number(value(r)) || 0) / max) * 100)}%` }} />
          <span className="an-rank__name">{name(r)}</span>
          <b>{n(value(r))}{unit}</b>
        </li>
      ))}
    </ul>
  );
}

// Seen → opened → saved or liked → joined, with the share at each step
export function Funnel({ steps }) {
  const first = Number(steps[0]?.value) || 0;
  return (
    <ol className="an-funnel">
      {steps.map((s, i) => {
        const prev = i ? Number(steps[i - 1].value) || 0 : null;
        const pct = prev ? Math.round((Number(s.value) / prev) * 100) : null;
        return (
          <li key={s.label} style={{ '--w': `${first ? Math.max(6, (Number(s.value) / first) * 100) : 6}%` }}>
            <span className="an-funnel__bar" />
            <span className="an-funnel__label">{s.label}</span>
            <b>{n(s.value)}</b>
            {pct !== null && pct <= 100 && <small>{`${pct}% of the step before`}</small>}
          </li>
        );
      })}
    </ol>
  );
}

export const money = (rows = []) => (rows.length ? rows.map((r) => `${r.currency} ${n(r.revenue ?? r.amount)}`).join(' · ') : '0');
