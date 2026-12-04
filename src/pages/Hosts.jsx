import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { IconUsers } from '../components/Icons';
import HostCardStack, { hostCards } from '../components/HostCardStack';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { getHosts } from '../lib/api';
import { HOST_TOWNS } from '../lib/content';

const Wallet = () => <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /><path d="M7 15h3" /></svg>;
const Globe = () => <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18" /><path d="M12 3a14 14 0 0 0 0 18" /></svg>;
const Shield = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>;
const Spark = () => <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>;

const WHY = [
  [<Wallet key="w" />, 'Earn on your own terms', 'Choose your days and your formats. Get paid for every Trip you host, with ZaNiheza handling bookings and payments.'],
  [<Globe key="g" />, 'Be an ambassador', 'Show the world your town through your own eyes, not a tour script.'],
  [<IconUsers key="u" />, 'Build global connections', 'Meet travelers from across Africa and the world. Travelers follow you and come back.'],
  [<Spark key="s" />, 'Become an entrepreneur', 'Grow your own travel business, with AI matching sending you travelers who fit your Trips.'],
];
const YOU = [
  ['Y', 'Youth', 'Young people lead every Trip, in the towns they know best.'],
  ['O', 'Opportunity', 'A real income from what you already love: food, walks, coffee, content.'],
  ['U', 'Upliftment', 'The money you earn from Trips gives you an income to pay your bills, and it stays in your community.'],
];

// zaniheza.com/hosts: the Become a host page (the only one; /host is the host dashboard)
export default function Hosts() {
  const { user, host } = useAuth();
  const { data } = useAsync(() => getHosts().catch(() => []), []);
  const featured = (data || []).filter((h) => h.is_featured);
  // Signed in: straight to the application (or the dashboard). Not signed in: join as a host first.
  const apply = user ? '/host' : '/join?as=host';
  const applyLabel = host ? 'Open my host dashboard' : 'Become a host';
  const towns = `${HOST_TOWNS.slice(0, -1).join(', ')} and ${HOST_TOWNS.slice(-1)}`;
  return (
    <>
      <Seo title="Become a host" description="Don’t let a guest leave your country without experiencing it with you. Host youth-led ZaNiheza Trips in Rwanda and earn on your own terms." />
      <section className="hosts-intro">
        <div className="container hosts-intro__grid">
          <div className="hosts-intro__text">
            <span className="badge-pill" style={{ background: 'var(--navy)', color: '#fff' }}>Become a ZaNiheza host</span>
            <h1>Don’t let a guest leave your country without experiencing it <em>with you.</em></h1>
            <p className="lead">Your culture. Your knowledge. Your stories. Your opportunity to earn.</p>
            <div className="hero-ctas hosts-intro__ctas">
              <Link to={apply} className="btn btn--navy btn--big">{applyLabel}</Link>
              <a href="#how" className="btn btn--outline btn--big">How it works</a>
            </div>
            <ul className="hosts-trust">
              <li><Shield />ID-verified by ZaNiheza</li>
              <li><Wallet />Paid for every Trip</li>
              <li><IconUsers />Your own page and followers</li>
            </ul>
          </div>
          <HostCardStack cards={hostCards(featured)} />
        </div>
      </section>

      <section className="you-band">
        <div className="container you-grid">
          {YOU.map(([l, t, d]) => (
            <div key={l} className="you-item"><span className="you-letter" aria-hidden="true">{l}</span><div><strong>{t}</strong><span>{d}</span></div></div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <span className="kicker">What’s in it for you</span>
          <h2>Why host with ZaNiheza?</h2>
          <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))' }}>
            {WHY.map(([icon, t, d]) => (
              <article key={t} className="card stack" style={{ gap: '.6rem' }}>
                <span style={{ color: 'var(--navy)' }}>{icon}</span>
                <h3 style={{ margin: 0 }}>{t}</h3>
                <p className="muted" style={{ margin: 0 }}>{d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--sand" id="how">
        <div className="container">
          <h2>From sign-up to your first Trip</h2>
          <ol className="how-steps">
            <li><strong>Join and apply</strong><span>Pick your district anywhere in Rwanda.</span></li>
            <li><strong>Get verified online</strong><span>Your profile, the safety pledge and your ID. No meeting needed.</span></li>
            <li><strong>Add your Trips</strong><span>We approve them and set the final price.</span></li>
            <li><strong>Host and get paid</strong><span>Travelers review you, and you build a following.</span></li>
          </ol>
        </div>
      </section>


      <section className="cta-band section">
        <div className="container cta-inner">
          <div>
            <h2>Your town deserves to be seen.</h2>
            <p>Apply from any district in Rwanda. We’re welcoming hosts in {towns} first.</p>
          </div>
          <Link to={apply} className="btn btn--navy">{applyLabel}</Link>
        </div>
      </section>

      <div className="mobile-cta"><Link to={apply} className="btn btn--amber btn--block">{applyLabel}</Link></div>
    </>
  );
}
