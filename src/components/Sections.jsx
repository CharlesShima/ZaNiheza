import { useEffect, useRef } from 'react';
import { connectionInfo } from '../lib/offline';
import { Link } from 'react-router-dom';
import { useSettings } from '../lib/settings';
import { GROUPS } from '../lib/content';
import { useAsync } from '../lib/useAsync';
import { getFaqs, getHomepageVideos } from '../lib/api';
import { supabase } from '../lib/supabase';
import { FAQ_DEFAULTS } from '../lib/content';
import { WhatsAppIcon } from './Icons';

export function WhatsAppCommunity() {
  const { settings } = useSettings();
  const url = settings.whatsapp_community_url;
  return (
    <div className="wa-box">
      <h3>Join our Community on WhatsApp</h3>
      <p style={{ margin: 0 }}>Trip announcements, town votes and travel-buddy intros, in one friendly group.</p>
      {url ? (
        <a className="btn btn--whatsapp" href={url} target="_blank" rel="noreferrer"><WhatsAppIcon /> Join our Community on WhatsApp</a>
      ) : (
        <span className="btn btn--whatsapp" aria-disabled="true"><WhatsAppIcon /> WhatsApp Community link — to be added</span>
      )}
    </div>
  );
}

export function InterestGroups({ members }) {
  return (
    <div className="chips">
      {GROUPS.map((g) => {
        const n = (members || []).filter(g.test).length;
        return <span key={g.name} className="chip chip--navy">{g.name}{n > 0 && <b>{n}</b>}</span>;
      })}
    </div>
  );
}

export function KigaliVideo() {
  return (
    <figure className="video-card">
      <video src="/media/kigali-sunday.mp4" poster="/media/kigali-sunday.jpg" muted loop playsInline autoPlay={!connectionInfo().slow && connectionInfo().online} controls={connectionInfo().slow} preload="none" aria-label="Kigali on a Sunday morning: people running down a palm-lined road" />
      <figcaption>Kigali on a Sunday morning</figcaption>
    </figure>
  );
}

// Homepage videos, read from the `homepage_videos` table in Supabase.
// kind 'file' plays a video from the `media` storage bucket; kind 'instagram'
// embeds the creator's own reel, with their credit intact. Until the table has
// rows, the page keeps showing the Kigali Sunday video as before.
function mediaUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

function InstagramEmbed({ url }) {
  const ref = useRef(null);
  useEffect(() => {
    const process = () => { if (window.instgrm) window.instgrm.Embeds.process(); };
    if (window.instgrm) { process(); return; }
    const s = document.createElement('script');
    s.src = 'https://www.instagram.com/embed.js';
    s.async = true;
    s.onload = process;
    document.body.appendChild(s);
  }, [url]);
  return (
    <figure className="video-card video-card--embed" ref={ref}>
      <blockquote className="instagram-media" data-instgrm-permalink={url} data-instgrm-version="14" />
    </figure>
  );
}

export function HomepageVideos() {
  const { data } = useAsync(getHomepageVideos, []);
  const videos = data || [];
  const rowRef = useRef(null);
  // On mobile the row is a swipe carousel: only play the video on screen
  useEffect(() => {
    const row = rowRef.current;
    if (!row || !('IntersectionObserver' in window)) return;
    const els = row.querySelectorAll('video');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const v = entry.target;
        if (entry.isIntersecting) v.play().catch(() => {});
        else v.pause();
      });
    }, { root: row, threshold: 0.5 });
    els.forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, [videos.length]);
  if (!videos.length) {
    return (
      <div className="video-row" ref={rowRef}>
        <KigaliVideo />
      </div>
    );
  }
  return (
    <div className="video-row" ref={rowRef}>
      {videos.map((v) => (
        v.kind === 'instagram' ? (
          <InstagramEmbed key={v.id} url={v.instagram_url} />
        ) : (
          <figure className="video-card" key={v.id}>
            <video src={mediaUrl(v.storage_path)} poster={mediaUrl(v.poster_path)} muted loop playsInline autoPlay={!connectionInfo().slow && connectionInfo().online} controls={connectionInfo().slow} preload="none" aria-label={v.caption || v.title} />
            <figcaption>{v.title}</figcaption>
          </figure>
        )
      ))}
    </div>
  );
}

export function Faq({ limit }) {
  const { data } = useAsync(getFaqs, []);
  const list = (data?.length ? data : FAQ_DEFAULTS).slice(0, limit || 99);
  return (
    <div className="faq">
      {list.map((f) => (
        <details key={f.id}>
          <summary>{f.question}</summary>
          <p>{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function HostFormats() {
  const items = [
    ['Food', 'Cook or host a meal, share food culture'],
    ['Walking tour', 'Your own town, hidden gems, no script'],
    ['Bike tour', 'Ride your favourite routes with guests'],
    ['Language & translation', 'Kinyarwanda, English or French, in real time'],
    ['Coffee together', 'A relaxed hangout for 2 to 6 people'],
    ['Content creation', 'Photo spots, filming help and Story ideas'],
  ];
  return (
    <ul className="formats">
      {items.map(([t, d]) => <li key={t}><strong>{t}</strong><span>{d}</span></li>)}
    </ul>
  );
}

export const TravelerSteps = () => (
  <ol className="steps">
    <li><span><strong>Sign in</strong><span>Google or email, then a 1-minute setup.</span></span></li>
    <li><span><strong>See your matches</strong><span>Trips, events and hosts picked for you by AI.</span></span></li>
    <li><span><strong>Request to book</strong><span>Small groups, 15 at most. We confirm your place; the chat opens once you’ve paid.</span></span></li>
    <li><span><strong>Go, then review</strong><span>Share photos and rate your host.</span></span></li>
  </ol>
);

export const HostSteps = () => (
  <ol className="steps">
    <li><span><strong>Sign in and apply</strong><span>Pick your district anywhere in Rwanda.</span></span></li>
    <li><span><strong>Get verified online</strong><span>Complete your profile, upload your ID, do the live selfie check and agree to the safety pledge. Once we’ve checked it, your page goes live with the Verified badge.</span></span></li>
    <li><span><strong>Create</strong><span>Trips, events, or your Book-me rates. ZaNiheza approves public ones.</span></span></li>
    <li><span><strong>Host and get paid</strong><span>Build a following with reviews and grow.</span></span></li>
  </ol>
);

export function HostRule() {
  return <p className="note" style={{ marginTop: '1rem' }}>Hosts are vetted. Hosts do not set the final price alone, or publish a Trip without ZaNiheza approval.</p>;
}

export const SeeAll = ({ to, children }) => <Link to={to} className="link-arrow">{children}</Link>;
