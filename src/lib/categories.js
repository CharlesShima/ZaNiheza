// Community categories. People land in them from what they already chose; anyone can also tick them directly.
export const CATEGORIES = [
  { key: 'hikers', label: 'Hikers', tag: 'Hiker', interests: ['Hiking', 'Nature', 'Walking'], formats: ['Walking tour', 'Bike tour'] },
  { key: 'foodies', label: 'Foodies', tag: 'Foodie', interests: ['Food'], formats: ['Food'] },
  { key: 'culture', label: 'Cultural enthusiasts', tag: 'Cultural enthusiast', interests: ['History', 'Music', 'Language exchange', 'Culture'], formats: ['Language & translation'] },
  { key: 'posh', label: 'Posh', tag: 'Posh', interests: ['Posh'], formats: [] },
  { key: 'coffee', label: 'Coffee mates', tag: 'Coffee mate', interests: ['Coffee'], formats: ['Coffee together'] },
  { key: 'content', label: 'Creators', tag: 'Creator', interests: ['Photography & content'], formats: ['Content creation'] },
];

// The picks hosts and travelers can tick themselves (shown as "Your vibe")
export const VIBES = ['Hiking', 'Food', 'Culture', 'Posh', 'Coffee', 'Photography & content'];

export function categoriesOf(person) {
  const interests = person?.interests || [];
  const formats = person?.formats || [];
  return CATEGORIES.filter((c) => c.interests.some((i) => interests.includes(i)) || c.formats.some((f) => formats.includes(f))).map((c) => c.key);
}
