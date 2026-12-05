import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { Loading } from '../components/Common';
import { EventCard, isFree } from '../components/Events';
import { useAsync } from '../lib/useAsync';
import { getEvents, getGoGroups } from '../lib/api';
import { useReactions } from '../components/EventActions';
import { TOWNS } from '../lib/content';

const FILTERS = [['all', 'All'], ['week', 'This week'], ['free', 'Free'], ['paid', 'Paid'], ['groups', 'With a host']];

// zaniheza.com/events: every upcoming public event, featured first, with the hosts taking groups to each
export default function WhatsOn() {
  const [params, setParams] = useSearchParams();
  const filter = params.get('show') || 'all';
  const [town, setTown] = useState(params.get('town') || '');
  const data = useAsync(async () => {
    const events = await getEvents({ limit: 100 });
    const groups = await getGoGroups(events.map((e) => e.id));
    return { events, groups };
  }, []);
  const set = (k) => { setParams((p) => { if (k === 'all') p.delete('show'); else p.set('show', k); return p; }, { replace: true }); };

  const weekEnd = new Date(Date.now() + 7 * 864e5);
  const list = (data.data?.events || []).filter((e) => {
    if (town && e.town !== town) return false;
    if (filter === 'week') return new Date(e.starts_at) <= weekEnd;
    if (filter === 'free') return isFree(e) && !e.ticket_url;
    if (filter === 'paid') return !isFree(e) || !!e.ticket_url;
    if (filter === 'groups') return (data.data.groups[e.id] || []).length > 0;
    return true;
  });
  const featured = list.filter((e) => e.is_featured);
  const rest = list.filter((e) => !e.is_featured);
  const reactions = useReactions((data.data?.events || []).map((e) => e.id));
  const card = (e) => <EventCard key={e.id} event={e} groups={data.data.groups[e.id]} reactions={reactions} source="events" />;

  return (
    <>
      <Seo title="What’s on" description="Upcoming events in Rwanda: music, food, sport and culture. Go on your own or with a verified ZaNiheza host." />
      <section className="page-head page-head--tight">
        <div className="container">
          <span className="kicker">What’s on</span>
          <h1>Events in Rwanda</h1>
          <p className="lead" style={{ margin: 0 }}>Go on your own, or with a verified host and their small group.</p>
        </div>
      </section>
      <div className="feed-chips" role="group" aria-label="Show">
        <div className="container feed-chips__row">
          {FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} className={filter === k ? 'is-on' : ''} onClick={() => set(k)}>{label}</button>)}
          <select className="wo-town" value={town} onChange={(e) => setTown(e.target.value)} aria-label="Town">
            <option value="">All towns</option>
            {TOWNS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
      </div>
      <section className="section" style={{ paddingTop: '1.5rem' }}>
        <div className="container stack" style={{ gap: '1.5rem', maxWidth: 820 }}>
          {data.loading ? <Loading /> : !list.length ? (
            <div className="empty"><strong>Nothing here yet</strong>New events from hosts and venues appear here. <Link to="/feed">See the Feed</Link></div>
          ) : (
            <>
              {featured.length > 0 && <div className="stack"><h2 className="wo-h2">Featured</h2>{featured.map(card)}</div>}
              {rest.length > 0 && <div className="stack">{featured.length > 0 && <h2 className="wo-h2">Coming up</h2>}{rest.map(card)}</div>}
            </>
          )}
        </div>
      </section>
    </>
  );
}
