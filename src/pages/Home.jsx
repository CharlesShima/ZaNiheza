import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import Imigongo from '../components/Imigongo';
import { Loading, MemberCard, ReviewCard, TripCard } from '../components/Common';
import { Faq, HostRule, HostSteps, InterestGroups, KigaliVideo, TravelerSteps } from '../components/Sections';
import { useSettings, useContent } from '../lib/settings';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { getMembers, getReviews, getStories, getTrips } from '../lib/api';
import { matchedTrips } from '../lib/match';
import { THEMES } from '../lib/content';
import { SEO } from '../lib/content';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');

function HeroTitle({ text }) {
  const words = String(text).trim().split(' ');
  if (words.length < 3) return <h1>{text}</h1>;
  return <h1>{words.slice(0, -2).join(' ')} <em>{words.slice(-2).join(' ')}</em></h1>;
}

export default function Home() {
  const { settings } = useSettings();
  const c = useContent();
  const { user, profile, host, loading: authLoading } = useAuth();
  const [params] = useSearchParams();
  const trips = useAsync(() => getTrips(), []);
  const pilots = { loading: trips.loading, data: (trips.data || []).filter((t) => t.is_pilot) };
  const upcoming = (trips.data || []).filter((t) => t.status === 'approved' && (!t.starts_at || new Date(t.starts_at) > new Date()));
  const matches = matchedTrips(profile, upcoming);

  // Coming back from Google sign-in: jump to the section the person started in
  useEffect(() => {
    if (authLoading) return;
    const target = params.get('join') ? 'join' : params.get('host') ? 'host' : null;
    if (target) document.getElementById(target)?.scrollIntoView();
  }, [authLoading, params]);
  const stories = useAsync(getStories, []);
  const members = useAsync(() => getMembers(200), []);
  const reviews = useAsync(() => getReviews({ limit: 12, withPhotos: true }), []);
  const custom = settings.hero_image_url;

  return (
    <>
      <Seo
        jsonLd={{
          '@context': 'https://schema.org', '@type': 'Organization', name: 'ZaNiheza', url: SITE,
          logo: `${SITE}/favicon/web-app-manifest-512x512.png`, description: SEO.description,
          sameAs: [settings.instagram_url, settings.tiktok_url, settings.linkedin_url].filter(Boolean),
        }}
      />

      {/* 1. HERO */}
      <section className="hero" aria-labelledby="hero-title">
        {custom ? (
          <img className="hero-bg" src={custom} alt="" fetchpriority="high" style={{ objectPosition: settings.hero_position || 'center 30%' }} />
        ) : (
          <picture>
            <source media="(max-width: 760px)" srcSet="/media/hero-kigali-mobile.webp" />
            <img className="hero-bg" src="/media/hero-kigali.webp" alt="" fetchpriority="high" style={{ objectPosition: 'center 30%' }} />
          </picture>
        )}
        <div className="container hero-inner" id="hero-title">
          <span className="badge-pill"><i aria-hidden="true" />{c.hero_kicker}</span>
          <HeroTitle text={settings.hero_title} />
          <p className="hero-sub">{settings.hero_subtitle}</p>
          <div className="hero-ctas">
            <Link to="/login" className="btn btn--amber">Join now — it’s free</Link>
            <Link to="/trips" className="btn btn--ghost-light">Browse Trips</Link>
          </div>
          <div className="hero-stats" aria-label="Launch facts">
            <div><strong>3</strong><span>pilot Trips</span></div>
            <div><strong>15</strong><span>seats per Trip</span></div>
            <div><strong>2–3</strong><span>Trips a month</span></div>
          </div>
        </div>
      </section>
      <Imigongo />

      {/* 2. COMMUNITY FIRST */}
      <section className="section section--sand" id="community">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Community</span>
            <h2>{c.community_title}</h2>
            <p>{c.community_text}</p>
          </div>
          <div className="community-grid">
            <div className="card">
              <h3 className="subhead" style={{ marginTop: 0 }}>Members</h3>
              {members.loading ? <Loading /> : members.data?.length ? (
                <div className="members">{members.data.slice(0, 8).map((m) => <MemberCard key={m.id} m={m} />)}</div>
              ) : (
                <div className="empty"><strong>Be one of our first members</strong>Public member profiles appear here as people join.</div>
              )}
              <h3 className="subhead">Interest groups</h3>
              <InterestGroups members={members.data} />
              <h3 className="subhead">Reviews from real Trips</h3>
              {reviews.data?.length ? (
                <div className="stack">{reviews.data.slice(0, 2).map((r) => <ReviewCard key={r.id} review={r} />)}</div>
              ) : (
                <div className="empty"><strong>No reviews yet</strong>Reviews with photos appear here after our first Trips. Only travelers who went can review.</div>
              )}
              <h3 className="subhead">Stories wall</h3>
              <div className="chips">
                {(stories.data || []).slice(0, 3).map((s) => <Link key={s.id} className="chip" to={`/stories/${s.slug}`}>{s.title}</Link>)}
                <Link className="chip" to="/stories">All Stories</Link>
              </div>
              <p style={{ marginTop: '1.25rem', marginBottom: 0 }}><Link to="/community" className="link-arrow">Open the Community</Link></p>
            </div>
            <div className="stack">
              <KigaliVideo />
              <Link to="/community" className="btn btn--navy btn--block">Swipe through the Community</Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section className="section" id="how">
        <div className="container">
          <div className="section-head section-head--center">
            <span className="kicker">Simple by design</span>
            <h2>{c.how_title}</h2>
            <p>Joining, hosting and booking all happen here on the platform.</p>
          </div>
          <div className="paths">
            <div className="card path">
              <h3>For travelers <span className="path-tag">Join, browse, book</span></h3>
              <TravelerSteps />
            </div>
            <div className="card path">
              <h3>For hosts <span className="path-tag">Profile, vetting, Trips</span></h3>
              <HostSteps />
              <HostRule />
            </div>
          </div>
        </div>
      </section>

      {/* 4. FAQ */}
      <section className="section" id="faq">
        <div className="container narrow">
          <div className="section-head section-head--center">
            <span className="kicker">FAQ</span>
            <h2>Questions, answered</h2>
          </div>
          <Faq />
        </div>
      </section>
    </>
  );
}
