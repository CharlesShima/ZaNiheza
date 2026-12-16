import { BADGE_TIERS } from '../lib/badges';
import { PictoHostGuide, PictoHostDj, PictoHostCreator, PictoHostCulinary } from './Icons';

const PICTO = { djs: PictoHostDj, guides: PictoHostGuide, creators: PictoHostCreator, culinary: PictoHostCulinary };

// Pictogram badge: category pictogram in a navy disc, tier-colored ring,
// white border. Big variant overlaps the People card photo bottom-left;
// pill variant sits by the name.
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
