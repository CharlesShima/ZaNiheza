import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useContent, useSettings } from '../lib/settings';

const NYT = 'https://www.nytimes.com/interactive/2023/10/28/world/africa/africa-youth-population.html';
const PEW = 'https://www.pewresearch.org/short-reads/2026/05/19/5-facts-about-africas-population-growth/';

// Figures as reported by The New York Times (28 Oct 2023) from UN projections
const STATS = [
  ['19', 'is Africa’s median age. In the United States and China it is 38; in India, 28.'],
  ['1 in 4', 'people on Earth will be African by 2050, up from about 8% in 1950.'],
  ['1 in 3', 'of the world’s 15-to-24-year-olds will be African within 25 years.'],
];

export default function About() {
  const c = useContent();
  const { settings } = useSettings();
  return (
    <>
      <Seo title="About us" description={settings.about_text} />
      <section className="page-head">
        <div className="container">
          <span className="kicker">About us</span>
          <h1>{c.idea_title}</h1>
          <p className="about-intro">{settings.about_text}</p>
        </div>
      </section>

      <section className="section about-now" aria-labelledby="why-now">
        <div className="container">
          <span className="kicker">Why now</span>
          <h2 id="why-now">Africa is the youngest continent</h2>
          <div className="about-stats">
            {STATS.map(([n, t]) => <div key={n} className="about-stat"><b>{n}</b><span>{t}</span></div>)}
          </div>
          <div className="prose">
            <p>The people who will shape how Africa welcomes the world are young, connected and already here. They know the cafés, trails, studios and music their towns never advertise.</p>
            <p>ZaNiheza gives them a way to host travelers on their own terms, and gives travelers a way to meet the continent through the people building its future.</p>
          </div>
          <p className="about-credit">
            Figures as reported by <a href={NYT} target="_blank" rel="noreferrer">The New York Times</a> (October 28, 2023), based on United Nations population projections.
            See also <a href={PEW} target="_blank" rel="noreferrer">Pew Research Center</a> (May 2026).
          </p>
        </div>
      </section>

      <section className="section section--sand" aria-labelledby="why-us">
        <div className="container prose">
          <span className="kicker">Why ZaNiheza</span>
          <h2 id="why-us">It started with a walk</h2>
          <p>When our founder came home to Rwanda after 24 years away, a young local showed him around: place after place he would never have found on his own. That was when the seed of ZaNiheza was planted.</p>
          <p>But travel in Africa is still fragmented: hard to plan, hard to trust, and rarely in the hands of the young people who know their towns best. So he set out to find a model built for the continent. ZaNiheza began as a tour company, grew into an Afrocentric marketplace, and is now a social travel app.</p>
          <p>ZaNiheza reflects the resilience and the future of Africa’s youth.</p>
          <div className="hero-ctas"><Link to="/join" className="btn btn--amber">Join now — it’s free</Link><Link to="/hosts" className="btn btn--outline">Become a host</Link></div>
        </div>
      </section>
    </>
  );
}
