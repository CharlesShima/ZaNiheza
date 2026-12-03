import OrgLink from '../../components/OrgLink';
import Seo from '../../components/Seo';
import { useContent } from '../../lib/settings';

const ZIG = (color, opacity) => (
  <svg aria-hidden="true" className="ol-zig" style={{ opacity }}>
    <defs><pattern id={`z-${color.replace('#', '')}`} width="40" height="20" patternUnits="userSpaceOnUse"><path d="M0 15 L10 5 L20 15 L30 5 L40 15" fill="none" stroke={color} strokeWidth="2" /></pattern></defs>
    <rect width="100%" height="100%" fill={`url(#z-${color.replace('#', '')})`} />
  </svg>
);

const PLACES = [
  { key: 'cafe', title: 'Cafés and restaurants', tags: ['Coffee mornings', 'Food nights', 'Tastings'], bg: '#fff2db', zig: ['#feac2c', 0.35],
    art: <svg aria-hidden="true" width="96" height="96" viewBox="0 0 96 96"><path d="M36 18c-4 6 4 8 0 14M48 14c-4 6 4 8 0 14M60 18c-4 6 4 8 0 14" fill="none" stroke="#8a5300" strokeWidth="3.5" strokeLinecap="round" /><path d="M16 40h56v14a24 24 0 0 1-24 24h-8a24 24 0 0 1-24-24z" fill="#feac2c" stroke="#032f60" strokeWidth="3.5" strokeLinejoin="round" /><path d="M72 46h4a9 9 0 0 1 0 18h-6" fill="none" stroke="#032f60" strokeWidth="3.5" strokeLinecap="round" /><path d="M12 84h68" stroke="#032f60" strokeWidth="3.5" strokeLinecap="round" /></svg> },
  { key: 'bar', title: 'Bars and lounges', tags: ['Live music', 'Quiz nights', 'Rooftops'], bg: '#032f60', zig: ['#feac2c', 0.25],
    art: <svg aria-hidden="true" width="96" height="96" viewBox="0 0 96 96"><path d="M14 16h44L36 44z" fill="#feac2c" stroke="#fffaf2" strokeWidth="3.5" strokeLinejoin="round" /><path d="M36 44v28M24 78h24" stroke="#fffaf2" strokeWidth="3.5" strokeLinecap="round" /><circle cx="46" cy="24" r="4" fill="#fffaf2" /><path d="M66 58V28l16-4v28" fill="none" stroke="#feac2c" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="61" cy="60" r="6" fill="#feac2c" /><circle cx="77" cy="54" r="6" fill="#feac2c" /></svg> },
  { key: 'hotel', title: 'Hotels and hostels', tags: ['Guest evenings', 'Rooftop sundowners', 'Locals welcome'], bg: '#e8eef6', zig: ['#c3cfe0', 0.5],
    art: <svg aria-hidden="true" width="96" height="96" viewBox="0 0 96 96"><path d="M10 74V30M86 74V52" stroke="#032f60" strokeWidth="3.5" strokeLinecap="round" /><path d="M10 52h76v12H10z" fill="#feac2c" stroke="#032f60" strokeWidth="3.5" strokeLinejoin="round" /><rect x="16" y="38" width="22" height="14" rx="5" fill="#fffaf2" stroke="#032f60" strokeWidth="3.5" /><path d="M44 52v-8a6 6 0 0 1 6-6h30a6 6 0 0 1 6 6v8" fill="none" stroke="#032f60" strokeWidth="3.5" /><path d="M60 14l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L51 21l6-1z" fill="#feac2c" /></svg> },
  { key: 'space', title: 'Event spaces and galleries', tags: ['Exhibitions', 'Workshops', 'Shows'], bg: '#fbe3d6', zig: ['#e9a27f', 0.4],
    art: <svg aria-hidden="true" width="96" height="96" viewBox="0 0 96 96"><rect x="14" y="14" width="68" height="56" rx="4" fill="#fffaf2" stroke="#032f60" strokeWidth="3.5" /><rect x="22" y="22" width="52" height="40" fill="#032f60" /><path d="M22 62l16-18 10 10 8-8 18 16z" fill="#feac2c" /><circle cx="62" cy="33" r="5" fill="#feac2c" /><path d="M40 70l-8 14M56 70l8 14" stroke="#032f60" strokeWidth="3.5" strokeLinecap="round" /></svg> },
  { key: 'club', title: 'Clubs and community groups', tags: ['Run clubs', 'Book clubs', 'Sports'], bg: '#feac2c', zig: ['#fffaf2', 0.3],
    art: <svg aria-hidden="true" width="104" height="96" viewBox="0 0 104 96"><circle cx="30" cy="30" r="10" fill="#fffaf2" stroke="#032f60" strokeWidth="3.5" /><circle cx="74" cy="30" r="10" fill="#fffaf2" stroke="#032f60" strokeWidth="3.5" /><circle cx="52" cy="22" r="12" fill="#032f60" /><path d="M12 76a18 18 0 0 1 36 0M56 76a18 18 0 0 1 36 0" fill="#fffaf2" stroke="#032f60" strokeWidth="3.5" /><path d="M30 80a22 22 0 0 1 44 0z" fill="#032f60" /></svg> },
];

const FEATURES = [
  ['navy', 'Matched to the right travelers', 'AI shows your event to travelers whose interests and dates fit, before they arrive in town.', <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></>],
  ['amber', 'Know your crowd ahead', 'See how many travelers are interested and going, days before the doors open.', <><path d="M3 20h18" /><path d="M6 16V10M11 16V6M16 16v-4M21 16V8" /></>],
  ['navy', 'Hosts who bring groups', 'Verified local hosts share your event with their followers and bring small groups of travelers along.', <><circle cx="8" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M2.5 20a5.5 5.5 0 0 1 11 0M14 20a4 4 0 0 1 7.5-2" /></>, true],
  ['amber', 'Free or paid, your way', 'Run free events with “I’m in”, or paid events: travelers request a place and we handle the confirmation.', <><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" /><path d="m9 12 2 2 4-4" /></>],
  ['navy', 'Your own venue page', 'zaniheza.com/venues/your-name, with photos and every upcoming event in one link.', <><path d="M3 10.5 12 4l9 6.5" /><path d="M5 9.5V20h14V9.5" /><path d="M10 20v-5h4v5" /></>],
  ['amber', 'Paid to your business', 'Payouts to your business bank account or mobile money merchant code, after each event.', <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /><path d="M16 15h2" /></>],
];

const Arrow = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;

// organizer.zaniheza.com (and zaniheza.com/organizers): the page that invites venues to post events
export default function OrgLanding() {
  const c = useContent();
  return (
    <div className="ol">
      <Seo title="For organizers" description="Sell your event where it will be seen: post it to Africa’s friendliest travel community, matched to travelers before they land." />
      <section className="ol-hero">
        <svg aria-hidden="true" className="ol-hero__pattern"><defs><pattern id="ol-imi" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M0 32 L16 16 L32 32 L48 16 L64 32 M0 64 L16 48 L32 64 L48 48 L64 64 M16 16 L32 0 L48 16" fill="none" stroke="#feac2c" strokeWidth="3" /></pattern></defs><rect width="100%" height="100%" fill="url(#ol-imi)" /></svg>
        <div className="container ol-hero__grid">
          <div className="ol-hero__copy">
            <span className="ol-pill"><i />For venues, cafés, hotels and groups</span>
            <h1>Sell Your Event Where It Will Be <span className="ol-seen">Seen<svg aria-hidden="true" viewBox="0 0 200 18" preserveAspectRatio="none"><path d="M2 12 L22 4 L42 12 L62 4 L82 12 L102 4 L122 12 L142 4 L162 12 L182 4 L198 10" fill="none" stroke="#feac2c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg></span></h1>
            <p>Post your event to Africa’s friendliest travel community. Travelers who match your night see it before they land, and verified local hosts help bring them to your door.</p>
            <div className="ol-hero__cta">
              <OrgLink to="/join" className="ol-cta">Create Your Event <Arrow /></OrgLink>
              <span>Free events are always free.<br />Paid tickets from {c.pricing_a_fee}. <OrgLink to="/pricing" className="ol-hero__price">See pricing</OrgLink></span>
            </div>
          </div>
          <div className="ol-hero__art">
            <div className="ol-hero__photo"><img src="/media/organizers-hero.jpg" alt="A smiling DJ playing to a packed, cheering crowd at a night event" /></div>
            <div className="ol-hero__card" aria-hidden="true">
              <div className="ol-hero__card-by"><span>V</span><span><b>By your venue</b><small>VENUE · SAT · 20:00</small></span></div>
              <strong>Live music night</strong>
              <span className="ol-hero__card-meta">Matched travelers in town</span>
              <span className="ol-hero__card-btn">Request a place</span>
            </div>
            <div className="ol-hero__tag">In the Feed · seen before they land</div>
          </div>
        </div>
      </section>

      <section className="ol-places" aria-labelledby="ol-who">
        <div className="container">
          <div className="ol-places__head"><h2 id="ol-who">Made for every kind of place</h2><span>Pick yours when you sign up</span></div>
          <div className="ol-places__grid">
            {PLACES.map((p) => (
              <OrgLink key={p.key} to={`/join?type=${p.key}`} className="ol-place">
                <span className="ol-place__art" style={{ background: p.bg }}>{ZIG(p.zig[0], p.zig[1])}{p.art}</span>
                <h3>{p.title}</h3>
                <span className="ol-place__tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</span>
              </OrgLink>
            ))}
            <OrgLink to="/join?type=other" className="ol-place ol-place--other">
              <span className="ol-place__art ol-place__art--dashed"><svg aria-hidden="true" width="96" height="96" viewBox="0 0 96 96"><path d="M48 12l7 22 22 7-22 7-7 22-7-22-22-7 22-7z" fill="#feac2c" /><path d="M78 62l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#fffaf2" /><path d="M20 66l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fffaf2" /></svg></span>
              <h3>Something else?</h3>
              <span className="ol-place__other">Pop-ups, festivals, markets, studios. Tell us your idea and we’ll help you find your crowd.</span>
            </OrgLink>
          </div>
        </div>
      </section>

      <section className="ol-feat" aria-labelledby="ol-feat-title">
        <div className="container">
          <div className="ol-feat__head">
            <span className="ol-kicker">What you get</span>
            <h2 id="ol-feat-title">A community that shows up, not just a listing</h2>
            <p>Ticketing apps sell to people who already know you. ZaNiheza puts your night in front of travelers who don’t yet, and helps them get there.</p>
          </div>
          <div className="ol-feat__grid">
            {FEATURES.map(([tone, title, text, icon, soon]) => (
              <div key={title} className="ol-feat__card">
                <span className={`ol-feat__icon ol-feat__icon--${tone}`}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg></span>
                <h3>{title}</h3>
                {soon && <span className="ol-soon">Coming soon</span>}
                <p>{text}</p>
              </div>
            ))}
          </div>
          <div className="ol-band">
            <div><h2>Your next night, seen by the right people</h2><p>Sign up in four short steps. We verify your business, then your events go live in the Feed.</p></div>
            <OrgLink to="/join" className="ol-cta">Create Your Event <Arrow /></OrgLink>
          </div>
        </div>
      </section>
    </div>
  );
}
