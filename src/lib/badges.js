// Host badge tiers (Charles, 15 Dec 2026): Rising first step, Star middle,
// Pioneer highest one can attain. Same ladder in every host category.
// Pioneer is earned or invited early, never bought. "Founding" is not used:
// it implies co-founder/ownership.
//
// INTERIM: no badge column exists yet and SQL needs Charles's approval, so
// awarded badges live in this code map by slug until an admin badge field
// ships. Add a slug here to award; remove to revoke.
export const BADGE_TIERS = {
  rising: { label: 'Rising', ring: 'linear-gradient(135deg,#00c2a8,#2E7D4F)' },
  star: { label: 'Star', ring: 'conic-gradient(from 210deg,#ff5a8a,#6C4FD8,#ff5a8a)' },
  pioneer: { label: 'Pioneer', ring: 'conic-gradient(from 210deg,#FEAC2C,#ff5a8a,#7c4dff,#00c2a8,#FEAC2C)' },
};

export const BADGE_CATEGORIES = {
  djs: 'DJ',
  guides: 'Guide',
  creators: 'Creator',
  culinary: 'Culinary Host',
};

// slug (host or member) -> { tier, category }
const AWARDED = {
  'dj-phil-peter': { tier: 'pioneer', category: 'djs' },
  dj: { tier: 'pioneer', category: 'djs' },
};

export function badgeForSlug(slug) {
  if (!slug) return null;
  const hit = AWARDED[String(slug).toLowerCase()];
  if (!hit) return null;
  // Label is tier only (Charles): Pioneer / Star / Rising. Category shows in pictogram.
  return { ...hit, text: BADGE_TIERS[hit.tier].label, categoryLabel: BADGE_CATEGORIES[hit.category] };
}

export function badgeForHref(href) {
  const m = String(href || '').match(/\/(?:hosts|travelers)\/([^/?#]+)/);
  return m ? badgeForSlug(decodeURIComponent(m[1])) : null;
}
