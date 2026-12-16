// Community categories. People land in them from what they already chose; anyone can also tick them directly.
// About lines and taglines are interest-only: no places, no locations, no Rwanda references.
// `cover` is the community's main cover image (used on cards and in share previews).
export const CATEGORIES = [
  { key: 'hikers', group: 'hikes', label: 'Hikers', tag: 'Hiker', interests: ['Hiking', 'Nature', 'Walking'], formats: ['Walking tour', 'Bike tour'], line: 'Volcano mornings, crater lakes', about: 'Hiking, nature and walking — trails, viewpoints and fresh air with people who love being outside.', cover: '/media/community-hikers.jpg', accent: '#2E7D4F', accentInk: '#fff' },
  { key: 'foodies', group: 'food', label: 'Foodies', tag: 'Foodie', interests: ['Food'], formats: ['Food', 'Culinary Hosts'], line: 'Brochettes, isombe, rolex', about: 'Food — cooking, markets, street food and shared meals.', cover: '/media/community-foodies.jpg', accent: '#FEAC2C', accentInk: '#021C3A' },
  { key: 'culture', group: 'culture', label: 'Cultural enthusiasts', tag: 'Cultural enthusiast', interests: ['History', 'Music', 'Language exchange', 'Culture'], formats: ['Language & translation', 'Local Guides'], line: 'Palaces, Imigongo, music', about: 'Culture — history, music, language exchange and art.', cover: '/media/hosts-art.webp', accent: '#C65D3B', accentInk: '#fff' },
  { key: 'posh', group: 'posh', label: 'Posh', tag: 'Posh', interests: ['Posh'], formats: [], line: 'Rooftops, design hotels, slow evenings', about: 'Posh — rooftops, design hotels and slow evenings, done well.', cover: '/media/community-posh.jpg', accent: '#C9A227', accentInk: '#021C3A' },
  { key: 'coffee', group: 'coffee', label: 'Coffee mates', tag: 'Coffee mate', interests: ['Coffee'], formats: ['Coffee together'], line: 'Farm to cup, slow mornings', about: 'Coffee — farm to cup, slow mornings and good conversation.', cover: '/media/community-coffee.jpg', accent: '#7B4B2A', accentInk: '#fff' },
  { key: 'content', group: 'creators', label: 'Creators', tag: 'Creator', interests: ['Photography & content'], formats: ['Content creation', 'Travel Creators'], line: 'Photography, video & reels to iconic spots', about: 'Photography, video & reels to iconic spots', cover: '/media/community-creators.jpg', accent: '#6C4FD8', accentInk: '#fff' },
  { key: 'nightlife', group: 'nightlife', label: 'Nightlife', tag: 'Nightlife', interests: ['Nightlife'], formats: ['DJs'], line: 'Clubs, live music, late nights', about: 'Nightlife — clubs, live music and late nights out with people who love the night.', cover: '/media/community-nightlife.jpg', accent: '#D6336C', accentInk: '#fff' },
];

// The picks hosts and travelers can tick themselves (shown as "Your vibe")
export const VIBES = ['Hiking', 'Food', 'Culture', 'Posh', 'Coffee', 'Photography & content', 'Nightlife'];

export function categoriesOf(person) {
  const interests = person?.interests || [];
  const formats = person?.formats || [];
  return CATEGORIES.filter((c) => c.interests.some((i) => interests.includes(i)) || c.formats.some((f) => formats.includes(f))).map((c) => c.key);
}

// The Feed groups someone's picks put them in (joined automatically after onboarding)
export const groupsOf = (person) => CATEGORIES.filter((c) => categoriesOf(person).includes(c.key)).map((c) => c.group);

export const categoryByKey = (key) => CATEGORIES.find((c) => c.key === key) || null;
export const categoryByGroup = (group) => CATEGORIES.find((c) => c.group === group) || null;

// Share previews need a full URL (og:image). The site's own cover is the hero image.
const SITE = (import.meta.env.VITE_SITE_URL || 'https://zaniheza.com').replace(/\/$/, '');
export const SITE_URL = SITE;
export const categoryCoverUrl = (cat) => (cat?.cover ? `${SITE}${cat.cover}` : null);
export const SITE_COVER_URL = `${SITE}/media/hero-kigali.webp`;
