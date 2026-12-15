import { useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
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
            <section id="link-up" className="card stack" style={{ marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0 }}>Link Up</h2>
              <div className="faq">
                <details><summary>How does Link Up work?</summary><p>Link Up opens on your city when you allow location, or your profile home city. Type any city or town and tap Go to change it; that choice is remembered. Open Map or Grid, tap a venue, then tap Be first or I am here. Now shows who is checked in, Going saves a place for later, and History keeps places you checked in before. One active check-in at a time; checking in somewhere new leaves the old place.</p></details>
                <details><summary>Is my exact location shared?</summary><p>No. Exact location is never stored or shared. Location only names your city so the map opens in the right place, and the map centers on the city, not on you. Other signed-in members see your avatar at a public venue only after you check in. Leave anytime to become invisible there.</p></details>
                <details><summary>What do Wave, Notify, Invite and Events do?</summary><p>Wave asks a person at the same venue to connect; chat opens only if they accept. Notify tells you when someone checks in at an empty venue. Invite shares the venue, and Events opens events in that city.</p></details>
                <details><summary>Can I Link Up in any city?</summary><p>Yes. Type any city or town and tap Go. If no venue is there yet, add a real venue. Pick the real place match; no match or an out-of-city place goes to pending review and does not go live.</p></details>
                <details><summary>What are the 7 vibes?</summary><p>Every venue has one vibe, the mood of the place. Each vibe has a community, the people who share it. Nightlife: clubs, live music, late nights. Food: restaurants, markets, shared meals (Foodies). Culture: libraries, museums, theaters, history (Cultural enthusiasts). Coffee: cafés and slow mornings (Coffee mates). Hiking: parks, trails, lakes, fresh air (Hikers). Posh: rooftops, design hotels, slow evenings done well. Creators: photo spots, studios, content. Filter Link Up by Presence plus Vibe, for example People here plus Culture, to find your people at your kind of place. When you add a venue, ZaNiheza suggests its vibe from the place (a library suggests Culture); that is the venue's vibe, not yours. Keep the suggestion to confirm it, or tap another vibe to change it. Pan the map and the area name follows where you are looking, for example Vancouver to Burnaby, with venues near that area still shown.</p></details>
                <details><summary>How is a venue's vibe decided?</summary><p>One test: people go there mainly to do what? That is the venue's one primary vibe. Nightlife: go out late, clubs and live music. Food: eat. Culture: learn and explore, libraries, museums, theaters, history. Coffee: sit, sip and talk. Hiking: walk and be outside. Posh: dress up and slow down, rooftops and design hotels. Creators: make something together, film, photograph, record. ZaNiheza suggests the vibe from the place; you confirm it or change it. Hard cases: a library is Culture, even if creators work there. A rooftop club is Nightlife; a quiet rooftop hotel bar is Posh. A café is Coffee; a restaurant is Food. One primary vibe keeps filters clean; a second vibe for places like these comes later.</p></details>
                <details><summary>Do I have to opt in every time?</summary><p>No. Turn on I am open to Link Up once, in Optimize My Profile or Link Up setup, and it stays on until you turn it off. Checking in is still your choice each time, one venue at a time, and Leave makes you invisible there.</p></details>
                <details><summary>What is Link Up for?</summary><p>Public venues, small groups, same vibe. Never dating, never a crowd. Signed-in members only.</p></details>
              </div>
            </section>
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
              <Link to="/link-up">Link Up</Link>
              <Link to="/trips">Find a Trip</Link>
              <Link to="/hosts">Become a host</Link>
              <Link to="/host?tab=verification">Host verification</Link>
              <Link to="/contact">Contact us</Link>
            </nav>
            <section className="card stack">
              <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Still need help?</h2>
              <p className="muted" style={{ margin: 0 }}>The ZaNiheza team usually replies within a day.</p>
              {wa && <a className="btn btn--amber btn--block" href={wa} target="_blank" rel="noreferrer">WhatsApp us</a>}
              {settings.email && <a className="btn btn--outline btn--block" href={`mailto:${settings.email}`}>Email {settings.email}</a>}
              <Link to="/contact" className="link-arrow">Contact us</Link>
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}
