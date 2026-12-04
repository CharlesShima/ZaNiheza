import { useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import OrgLink from '../components/OrgLink';
import { useAsync } from '../lib/useAsync';
import { getFaqs } from '../lib/api';
import { FAQ_DEFAULTS } from '../lib/content';
import { useSettings } from '../lib/settings';

const Search = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;

// zaniheza.com/help: every question from Admin > FAQ, searchable, plus quick links and how to reach us
export default function Help() {
  const { settings } = useSettings();
  const { data } = useAsync(() => getFaqs().catch(() => []), []);
  const [q, setQ] = useState('');
  const all = data?.length ? data : FAQ_DEFAULTS;
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = words.length ? all.filter((f) => words.every((w) => `${f.question} ${f.answer}`.toLowerCase().includes(w))) : all;
  const wa = settings.whatsapp ? `https://wa.me/${String(settings.whatsapp).replace(/\D/g, '')}` : null;

  return (
    <>
      <Seo title="Help Center" description="Answers about joining ZaNiheza, Trips, events, hosting, verification and payments, and how to reach the team." />
      <section className="help-head">
        <div className="container">
          <span className="kicker">Help Center</span>
          <h1>How can we help?</h1>
          <label className="help-search">
            <Search />
            <span className="sr-only">Search the questions</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: payments, verification, languages…" />
          </label>
        </div>
      </section>
      <section className="section" style={{ paddingTop: '2rem' }}>
        <div className="container help-grid">
          <div>
            <h2 className="help-h2">{words.length ? `${list.length} ${list.length === 1 ? 'answer' : 'answers'}` : 'Common questions'}</h2>
            {list.length ? (
              <div className="faq">
                {list.map((f) => (
                  <details key={f.id || f.question} open={words.length > 0 && list.length <= 3}>
                    <summary>{f.question}</summary>
                    <p>{f.answer}</p>
                  </details>
                ))}
              </div>
            ) : <div className="empty"><strong>No answer for that yet</strong>Ask us below and we’ll get back to you.</div>}
          </div>
          <aside className="stack">
            <nav className="help-links" aria-label="Help topics">
              <Link to="/trips">Find a Trip</Link>
              <Link to="/hosts">Become a host</Link>
              <Link to="/host?tab=verification">Host verification</Link>
              <OrgLink to="/">Organizers and venues</OrgLink>
            </nav>
            <section className="card stack">
              <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Still need help?</h2>
              <p className="muted" style={{ margin: 0 }}>The ZaNiheza team usually replies within a day.</p>
              {wa && <a className="btn btn--amber btn--block" href={wa} target="_blank" rel="noreferrer">WhatsApp us</a>}
              {settings.email && <a className="btn btn--outline btn--block" href={`mailto:${settings.email}`}>Email {settings.email}</a>}
              <Link to="/contact" className="link-arrow">Contact page</Link>
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}
