// Illustrated avatars: a person doing an activity, never a symbol, never a face.
// 6 activities x woman/man = 12 options. One avatar per person, not per community:
// the member picks one version themselves — we never guess or assign gender.
export const AVATARS = [
  { key: 'explorer-woman', activity: 'explorer', gender: 'woman', label: 'Hiking with a backpack', src: '/avatars/explorer-woman.svg' },
  { key: 'explorer-man', activity: 'explorer', gender: 'man', label: 'Hiking with a backpack', src: '/avatars/explorer-man.svg' },
  { key: 'foodie-woman', activity: 'foodie', gender: 'woman', label: 'Holding up a brochette skewer', src: '/avatars/foodie-woman.svg' },
  { key: 'foodie-man', activity: 'foodie', gender: 'man', label: 'Holding up a brochette skewer', src: '/avatars/foodie-man.svg' },
  { key: 'coffee-woman', activity: 'coffee', gender: 'woman', label: 'Holding a steaming mug', src: '/avatars/coffee-woman.svg' },
  { key: 'coffee-man', activity: 'coffee', gender: 'man', label: 'Holding a steaming mug', src: '/avatars/coffee-man.svg' },
  { key: 'creator-woman', activity: 'creator', gender: 'woman', label: 'Filming with a camera', src: '/avatars/creator-woman.svg' },
  { key: 'creator-man', activity: 'creator', gender: 'man', label: 'Filming with a camera', src: '/avatars/creator-man.svg' },
  { key: 'culture-woman', activity: 'culture', gender: 'woman', label: 'Painting an Imigongo board', src: '/avatars/culture-woman.svg' },
  { key: 'culture-man', activity: 'culture', gender: 'man', label: 'Painting an Imigongo board', src: '/avatars/culture-man.svg' },
  { key: 'posh-woman', activity: 'posh', gender: 'woman', label: 'Raising a cocktail', src: '/avatars/posh-woman.svg' },
  { key: 'posh-man', activity: 'posh', gender: 'man', label: 'Raising a cocktail', src: '/avatars/posh-man.svg' },
];

export const AVATAR_KEYS = AVATARS.map((a) => a.key);
export const avatarByKey = (key) => AVATARS.find((a) => a.key === key) || null;
export const avatarSrc = (key) => avatarByKey(key)?.src || null;

// First vibe -> suggested activity. Only a suggestion in the picker: nothing is
// saved until the member picks a version themselves.
const VIBE_ACTIVITY = {
  Hiking: 'explorer', Food: 'foodie', Culture: 'culture', Posh: 'posh', Coffee: 'coffee', 'Photography & content': 'creator',
};
export const suggestedActivity = (interests) => {
  const first = (interests || []).find((i) => VIBE_ACTIVITY[i]);
  return first ? VIBE_ACTIVITY[first] : null;
};
