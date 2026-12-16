import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { siteMediaUrl } from '../lib/supabase';

const NYT = 'https://www.nytimes.com/interactive/2023/10/28/world/africa/africa-youth-population.html';
const PEW = 'https://www.pewresearch.org/short-reads/2026/05/19/5-facts-about-africas-population-growth/';

// Figures as reported by The New York Times (28 Oct 2023) from UN projections
const STATS = [
  ['19', 'is Africa’s median age. In the United States and China it is 38; in India, 28.'],
  ['1 in 4', 'people on Earth will be African by 2050, up from about 8% in 1950.'],
  ['1 in 3', 'of the world’s 15-to-24-year-olds will be African within 25 years.'],
];

const YOU = [
  ['Y', 'Youth', 'Young local hosts lead in the towns they know best.'],
  ['O', 'Opportunity', 'A real income from what you already love: food, walks, coffee, content.'],
  ['U', 'Upliftment', 'The money hosts earn from Gigs helps pay their bills, and it stays in their community.'],
];

const PRESS = [
  { key: 'tn', cls: 'pl-tn', name: 'Travel Noire', logo: siteMediaUrl('press/press-travel-noire.png'), url: 'https://travelnoire.com/how-zaniheza-is-digitizing-african-travel' },
  { key: 'pw', cls: 'pl-pw', name: 'PhocusWire', logo: siteMediaUrl('press/press-phocuswire.png'), url: 'https://www.phocuswire.com/chasing-dream-digitalize-immersive-travel-in-Africa' },
  { key: 'vtj', cls: 'pl-vtj', name: 'Vancouver Tech Journal', logo: siteMediaUrl('press/press-vancouver-tech-journal.png'), url: 'https://vantechjournal.com/p/charles-kishi-zaniheza' },
  { key: 'rc', cls: 'pl-rc', name: 'CBC Radio Canada', logo: siteMediaUrl('press/press-radio-canada.png'), url: 'https://ici.radio-canada.ca/article/info/recit/5429/genocide-rwanda-voyages-internet-entrepreneur-cb' },
];

const TIMELINE = [
  { when: '2018 · First return', title: 'Coming home', text: 'An avid traveler returned to Rwanda for the first time after 24 years away, home again, and seeing it with a traveler’s eyes.' },
  { when: '2019 · Kigali', title: 'A second homecoming', text: 'ZaNiheza was born on the second homecoming, when a young local showed him around, place after place he would never have found on his own. That was when the seed was planted.' },
  { when: '2020 · Launch', title: 'The pandemic era', text: 'ZaNiheza launched as a tour company, learning trip by trip what travelers actually remember: the people, even as the pandemic era paused travel itself.' },
  { when: '2022 · First pivot', title: 'An Afrocentric marketplace', text: 'We pivoted from running tours ourselves to a marketplace for local experiences, putting African hosts and creators at the center of the offer.' },
  { when: 'Now', title: 'A social planning app', text: 'Today ZaNiheza is a tech platform for real-life hangouts: Ineza matching, plans, RSVPs, group chats and youth local hosts, for locals, diaspora home, expats and travelers.' },
];

function PressGroup({ hidden }) {
  return (
    <div className="press-group" aria-hidden={hidden || undefined}>
      {PRESS.map((p) => (
        <a key={p.key} className={`press-logo ${p.cls}`} href={p.url} target="_blank" rel="noopener" tabIndex={hidden ? -1 : undefined} aria-label={`Read the ${p.name} article about ZaNiheza (opens in a new tab)`}>
          <img src={p.logo} alt="" loading="lazy" />
        </a>
      ))}
    </div>
  );
}

export default function About() {
  return (
    <>
      <Seo
        title="About us"
        description="ZaNiheza is the social planning app for real-life hangouts, AI-matched plans and people, with youth local hosts."
        image="/media/hero-kigali.webp"
      />
      <div className="about-page">
        {/* 1. HERO: mission first */}
        <div className="about-hero">
          <div className="container about-hero-grid">
            <div>
              <span className="about-eyebrow">About ZaNiheza</span>
              <h1>Our mission is to bring people together in <em>real life</em> and create a better future for the <em>youth.</em></h1>
              <p className="lede">ZaNiheza is the social planning app for real-life hangouts. Ineza matches you with people who share your vibe. Join the plan, chat, and link up in person, with youth local hosts when you want a guide.</p>
              <div className="hero-ctas">
                <Link to="/join" className="btn btn--amber">Join free</Link>
                <a href="#about-story" className="btn btn--outline">Our story</a>
              </div>
            </div>
            <figure className="about-hero-photo">
              <img src="/media/hero-kigali.webp" alt="Young travelers walking together in Kigali, Rwanda" loading="lazy" />
              <figcaption><b>Live now in Kigali</b>, expanding across Africa</figcaption>
            </figure>
          </div>
        </div>

        {/* 2. WHY NOW: gig economy + fast facts */}
        <section className="about-block" aria-labelledby="why-now">
          <div className="container">
            <div className="about-head">
              <span className="about-eyebrow">Why now</span>
              <h2 id="why-now">The gig economy changed how we travel. <em>Hosts are next.</em></h2>
            </div>
            <div className="why-now-copy">
              <p>The gig economy transformed how we <b>buy food, find accommodation, and get around.</b> We believe that same model can be applied to locally led experiences, especially in Africa.</p>
              <p>In doing so, our platform will <b>create jobs</b> and contribute to economies around the world, starting with the youngest continent on Earth.</p>
            </div>
            <div className="fast-facts">
              <h3>Fast facts</h3>
              <div className="facts-grid">
                {STATS.map(([n, t]) => <div key={n} className="fact"><strong>{n}</strong><span>{t}</span></div>)}
              </div>
              <p className="facts-src">
                Figures as reported by <a href={NYT} target="_blank" rel="noreferrer">The New York Times</a> (October 28, 2023), based on United Nations population projections.
                See also <a href={PEW} target="_blank" rel="noreferrer">Pew Research Center</a> (May 2026).
              </p>
            </div>
          </div>
        </section>

        {/* Mission banner moved from Become a host: it belongs with the mission, not the conversion flow. */}
        <section className="you-band" aria-label="Youth, opportunity and upliftment">
          <div className="container you-grid">
            {YOU.map(([l, t, d]) => (
              <div key={l} className="you-item"><span className="you-letter" aria-hidden="true">{l}</span><div><strong>{t}</strong><span>{d}</span></div></div>
            ))}
          </div>
        </section>

{/* 3. AS FEATURED IN: press logos and links only */}
        <section className="press-block" aria-labelledby="press-label">
          <div className="container">
            <p className="press-label" id="press-label">As featured in</p>
            <div className="press-belt">
              <div className="press-track">
                <PressGroup />
                <PressGroup hidden />
              </div>
            </div>
          </div>
        </section>

{/* 4. WHAT ZANIHEZA IS: three product pillars */}
        <section className="about-block tint" aria-labelledby="what-is">
          <div className="container">
            <div className="about-head">
              <span className="about-eyebrow">What ZaNiheza is</span>
              <h2 id="what-is">Life happens <em>together.</em></h2>
              <p>A tech platform built for in-person connection, not a tour catalog, and never a crowd. Three things make it work:</p>
            </div>
            <div className="pillars">
              <article className="pillar">
                <span className="num">01</span>
                <h3>Ineza matching</h3>
                <p>Our matching engine, Ineza, pairs you with members and youth local hosts who share your vibe, and tells you why, so every match makes sense before you meet.</p>
                <div className="media match-ui" role="img" aria-label="Example Ineza match card showing why a host was matched with a traveler">
                  <div className="who">
                    <img src="/media/ineza-avatar.jpg" alt="" loading="lazy" />
                    <span><b>Your host match</b><span>Coffee mates · Foodies</span></span>
                  </div>
                  <div className="why"><b>Why Ineza matched you:</b> same vibe, same city, both free this weekend.</div>
                </div>
              </article>
              <article className="pillar">
                <span className="num">02</span>
                <h3>Youth local hosts</h3>
                <p>Young locals lead the way to the cafés, markets, studios, and music their towns never advertise. Hosting is real work, and hosts earn from what they host.</p>
                {/* Fit, never crop: the whole photo shows, with a blurred blend of the same photo behind it. */}
                <div className="media media--fit">
                  <img className="media--fit__back" src={siteMediaUrl('about/roche-host.jpg')} alt="" aria-hidden="true" />
                  <img src={siteMediaUrl('about/roche-host.jpg')} alt="Roche, a young local host, pouring milk into an iced coffee" loading="lazy" />
                </div>
              </article>
              <article className="pillar">
                <span className="num">03</span>
                <h3>Small in-person groups</h3>
                <p>Meetups, group plans, and trips stay small, 15 people at most, so you actually meet the people you came with, and the place you came to.</p>
                <div className="media">
                  <img src="/media/kigali-sunday.jpg" alt="People out together on a tree-lined street in Kigali" loading="lazy" />
                </div>
              </article>
            </div>
          </div>
        </section>

{/* 5. OUR STORY: timeline */}
        <section className="about-block tint" id="about-story" aria-labelledby="our-story">
          <div className="container">
            <div className="about-head">
              <span className="about-eyebrow">Our story</span>
              <h2 id="our-story">It started with a <em>second homecoming.</em></h2>
            </div>
            <p className="story-lead">Travel in Africa is still fragmented: <b>hard to plan, hard to trust,</b> and rarely in the hands of the young people who know their towns best. So we set out to find a model built for the continent.</p>
            <div className="timeline">
              {TIMELINE.map((s) => (
                <div key={s.when} className="tl-step">
                  <span className="when">{s.when}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

{/* 6. WHO IT'S FOR: diaspora + young locals */}
        <section className="about-block" aria-labelledby="who-for">
          <div className="container">
            <div className="about-head center">
              <span className="about-eyebrow">Who it’s for</span>
              <h2 id="who-for">Coming home, or <em>showing home.</em></h2>
              <p>Two sides, one table.</p>
            </div>
            <div className="who-grid">
              <article className="who-card dark">
                <img src={siteMediaUrl('about/global-african-diaspora.jpg')} alt="A joyful crowd of young Africans at a festival, celebrating together" loading="lazy" />
                <div className="body">
                  <h3>For the Global African <em>Diaspora</em>, and every traveler</h3>
                  <p>Arriving somewhere new shouldn’t mean being alone in it. Meet young locals who know the town, join small groups that share your vibe, and find the places no guidebook lists.</p>
                </div>
              </article>
              <article className="who-card light">
                <img src="/media/community-coffee.jpg" alt="Coffee in Kigali, shared slowly and in good company" loading="lazy" />
                <div className="body">
                  <h3>For young locals</h3>
                  <p>Your knowledge of your town is worth something. Host meetups, plans, and trips on your own terms, build your community, and earn from what you host.</p>
                </div>
              </article>
            </div>
          </div>
        </section>

{/* 7. TRUST */}
        <section className="about-block tint" aria-labelledby="trust">
          <div className="container">
            <div className="about-head">
              <span className="about-eyebrow">Trust, by design</span>
              <h2 id="trust">Built to be <em>trusted.</em></h2>
            </div>
            <div className="trust-grid">
              <div className="trust-item">
                <span className="tick" aria-hidden="true">✓</span>
                <div><h3>Verified hosts</h3><p>Every host completes a profile, sends a photo of their ID for our team to check, and agrees to the Safety Pledge before going live.</p></div>
              </div>
              <div className="trust-item">
                <span className="tick" aria-hidden="true">✓</span>
                <div><h3>Small, in person</h3><p>Groups are capped at 15, plans happen face to face, and messaging starts on the listing, no blank inboxes, no strangers out of nowhere.</p></div>
              </div>
              <div className="trust-item">
                <span className="tick" aria-hidden="true">✓</span>
                <div><h3>Communities that look out</h3><p>Interest communities, Hikers, Foodies, Coffee mates, Creators, and more, are moderated by hosts, so the vibe stays welcoming.</p></div>
              </div>
            </div>
          </div>
        </section>

{/* 8. CLOSING */}
        <section className="about-block" aria-labelledby="about-close">
          <div className="container">
            <div className="about-close">
              <h2 id="about-close">Bring people together in <em>real life.</em> Build a better future for the <em>youth.</em></h2>
              <p>Join free, pick your vibe, get matched. Or become a host and host the plans only you can.</p>
              <div className="hero-ctas">
                <Link to="/join" className="btn btn--amber">Join free</Link>
                <Link to="/hosts" className="btn btn--outline">Become a host</Link>
              </div>
              <Link className="blog-link" to="/blog">Read our stories, tips and hidden gems →</Link>
            </div>
          </div>
        </section>

      </div>
    </>
  );
}
