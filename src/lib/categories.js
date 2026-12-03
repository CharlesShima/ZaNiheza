// Community categories. People land in them from what they already chose; anyone can also tick them directly.
export const CATEGORIES = [
  { key: 'hikers', group: 'hikes', label: 'Hikers', tag: 'Hiker', interests: ['Hiking', 'Nature', 'Walking'], formats: ['Walking tour', 'Bike tour'] },
  { key: 'foodies', group: 'food', label: 'Foodies', tag: 'Foodie', interests: ['Food'], formats: ['Food'] },
  { key: 'culture', group: 'culture', label: 'Cultural enthusiasts', tag: 'Cultural enthusiast', interests: ['History', 'Music', 'Language exchange', 'Culture'], formats: ['Language & translation'] },
  { key: 'posh', group: 'posh', label: 'Posh', tag: 'Posh', interests: ['Posh'], formats: [] },
  { key: 'coffee', group: 'coffee', label: 'Coffee mates', tag: 'Coffee mate', interests: ['Coffee'], formats: ['Coffee together'] },
  { key: 'content', group: 'creators', label: 'Creators', tag: 'Creator', interests: ['Photography & content'], formats: ['Content creation'] },
];

// The picks hosts and travelers can tick themselves (shown as "Your vibe")
export const VIBES = ['Hiking', 'Food', 'Culture', 'Posh', 'Coffee', 'Photography & content'];

export function categoriesOf(person) {
  const interests = person?.interests || [];
  const formats = person?.formats || [];
  return CATEGORIES.filter((c) => c.interests.some((i) => interests.includes(i)) || c.formats.some((f) => formats.includes(f))).map((c) => c.key);
}

// The Feed groups someone's picks put them in (joined automatically after onboarding)
export const groupsOf = (person) => CATEGORIES.filter((c) => categoriesOf(person).includes(c.key)).map((c) => c.group);
