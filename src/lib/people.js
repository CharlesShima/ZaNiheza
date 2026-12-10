// People ordering: good pictures first, with a daily rotation of who leads.
// A real photo always leads (people meet in person); illustrated avatars next;
// initials last. Within the photo tier, the first card rotates once a day, so
// the same person is not always featured — and no one person is ever hardcoded
// first. The rotation is deterministic: the same order all day, a new order
// tomorrow. A member with a good photo (Rukundo, for example) is in the photo
// tier and leads on their rotation days.

// 0 = real photo, 1 = illustrated avatar, 2 = initials only.
export const rankPerson = (p) => (p.photo ? 0 : p.illustration ? 1 : 2);

// Days since the epoch, local time. One seed per day.
export function daySeed(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

function rotate(list, offset) {
  const n = list.length;
  if (n <= 1) return list;
  const o = ((offset % n) + n) % n;
  return list.slice(o).concat(list.slice(0, o));
}

// Rotate only the leading photo tier of a rank-sorted list; everyone else
// keeps their order, so good pictures still always come first.
export function rotatePhotoTier(people, date = new Date()) {
  const photo = [];
  let i = 0;
  while (i < people.length && rankPerson(people[i]) === 0) { photo.push(people[i]); i++; }
  if (photo.length <= 1) return people;
  return [...rotate(photo, daySeed(date)), ...people.slice(i)];
}

// Rank by picture, then rotate the photo tier. Stable within a day, changes daily.
export function orderPeople(people, date = new Date()) {
  const ranked = [...people].sort((a, b) => rankPerson(a) - rankPerson(b));
  return rotatePhotoTier(ranked, date);
}
