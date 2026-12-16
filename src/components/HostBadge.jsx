import { useState } from 'react';
import { BADGE_TIERS } from '../lib/badges';
import { PictoHostGuide, PictoHostDj, PictoHostCreator, PictoHostCulinary, PictoShare } from './Icons';

const PICTO = { djs: PictoHostDj, guides: PictoHostGuide, creators: PictoHostCreator, culinary: PictoHostCulinary };

// Pictogram badge: category pictogram in a navy disc, tier-colored ring,
// white border. Label is tier only: Pioneer / Star / Rising.
export function HostBadgeDisc({ badge, size = 76 }) {
  if (!badge) return null;
  const Picto = PICTO[badge.category] || PictoHostGuide;
  return (
    <span className="host-badge-disc" title={badge.text} aria-label={badge.text}
      style={{ width: size, height: size, background: BADGE_TIERS[badge.tier].ring }}>
      <span className="host-badge-disc__core"><Picto /></span>
    </span>
  );
}

export function HostBadgePill({ badge }) {
  if (!badge) return null;
  return <span className={`host-badge-pill host-badge-pill--${badge.tier}`}>{badge.text}</span>;
}

// Shareable badge: Web Share API, fallback copy link with confirmation.
export function HostBadgeShare({ badge, name, url, own = false }) {
  const [msg, setMsg] = useState('');
  if (!badge) return null;
  const shareUrl = url || (typeof window !== 'undefined' ? window.location.href : 'https://zaniheza.com');
  const text = own
    ? `I am a ${badge.text} on ZaNiheza`
    : `${name || 'This host'} is a ${badge.text} on ZaNiheza`;
  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${badge.text} on ZaNiheza`, text, url: shareUrl });
        return;
      }
      throw new Error('no-web-share');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(`${text}: ${shareUrl}`);
        setMsg('Link copied');
      } catch {
        setMsg(shareUrl);
      }
      setTimeout(() => setMsg(''), 2500);
    }
  }
  return (
    <span className="host-badge-sharewrap">
      <button type="button" className="host-badge-share" onClick={share} aria-label={`Share ${badge.text} badge`}>
        <PictoShare /><span>Share badge</span>
      </button>
      {msg && <span className="host-badge-sharemsg" role="status">{msg}</span>}
    </span>
  );
}
