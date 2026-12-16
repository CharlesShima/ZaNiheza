// Default wording for every editable block. Admins change these in Admin > Website settings > Page text.
export const CONTENT_DEFAULTS = {
  hero_kicker: 'Launching first in Rwanda',
  idea_title: 'Travel With People, Not Crowds',
  idea_1: 'Africa through its people, launching first in Rwanda. Not just safari.',
  idea_2: 'Local young people host you in their own town.',
  idea_3: 'Small groups, real food, real places, made for content.',
  community_title: 'Community First',
  community_text: 'ZaNiheza is a community before it is a booking site. Meet members, find your interest group, and see real reviews and Stories from every Trip.',
  how_title: 'How it works',
  join_title: 'Join now — it’s free',
  join_text: 'Sign in with Google, answer 8 quick questions, and see the Trips matched for you.',
  host_title: 'Host a Trip',
  host_text: 'Show travelers your town: food, walks, bikes, coffee, translation or content. Create a host profile, get vetted, then add your own Trips.',
  stories_title: 'Stories',
  stories_text: 'Every Trip becomes a Story: real photos, video and words from the people who were there.',
  pilots_title: 'Our First Trips',
  pilots_text: 'Three pilot Trips to launch the community in Rwanda. 15 seats each.',
  footer_text: 'Life happens together. Plans for locals, diaspora home, expats and travelers, with youth local hosts.',
  // Organizer pricing (organizer.zaniheza.com/pricing). Edit in Admin > Website settings > Page text.
  pricing_title: 'Simple pricing. Free events stay free.',
  pricing_intro: 'No monthly fee and no setup cost. You only pay when you sell a ticket, and you can pass the fee on to the buyer.',
  pricing_a_name: 'Essentials',
  pricing_a_fee: '5% + RWF 300',
  pricing_a_free: 'Free events: free',
  pricing_a_features: 'Your event page, public or link-only\nYour venue page with photos\n“I’m in” RSVPs and your guest list\nListed in the ZaNiheza Feed\nMobile money and card payments\nPaid to your business after the event',
  pricing_b_name: 'Community',
  pricing_b_fee: '8% + RWF 300',
  pricing_b_free: 'Free events: free',
  pricing_b_features: 'Everything in Essentials\nMatched to travelers by interests and dates\nFeatured at the top of the Feed and its groups\nA verified youth host co-hosts and welcomes travelers\nShared on ZaNiheza Instagram, TikTok and LinkedIn\nPhotos from your event posted to the Feed',
  pricing_note: 'Fees are per paid ticket and include payment processing. By default the buyer pays the fee on top of your price; you can choose to absorb it instead. Prices are in Rwandan francs; you can sell tickets in RWF or another currency. Online checkout is coming soon; until then ZaNiheza confirms each paid request and sends the buyer how to pay.',
};

export const SEO = {
  title: 'ZaNiheza | Meet locals, go together — AI-matched travel with young local hosts.',
  description: 'ZaNiheza is the social planning app for real-life hangouts, AI-matched plans and people, with youth local hosts.',
};

export const THEMES = {
  'kigali-yacu': { name: 'Kigali Yacu™', label: 'Community flagship', line: 'Kigali Nights and day trips: art, food, music and everyday Kigali.' },
  'sura-ahandi': { name: 'Sura Ahandi™', label: 'Small-Town Saturdays', line: 'Countryside, villages and coffee farms, hosted by local youth.' },
  umwami: { name: 'Umwami Experience™', label: 'Heritage', line: 'Nyanza heritage: the King’s Palace and the Inyambo cows.' },
  umwimerere: { name: 'Umwimerere Experience™', label: 'Private & premium', line: 'Gorillas, the Big Five and a hot-air balloon. Private, bespoke price.' },
};

export const TOWNS = ['Kigali', 'Lagos', 'Accra', 'Nairobi', 'Nyanza', 'Musanze', 'Huye', 'Rubavu'];
export const INTERESTS = ['Food', 'Coffee', 'Hiking', 'Walking', 'Biking', 'Photography & content', 'History', 'Culture', 'Music', 'Nature', 'Language exchange', 'Posh'];
export const LANGUAGES = ['English', 'French', 'Kinyarwanda', 'Swahili', 'Arabic', 'Amharic', 'Yoruba', 'Igbo', 'Hausa', 'Somali', 'Portuguese', 'German', 'Spanish', 'Other'];

// Cancellation rule — DESIGN PLACEHOLDER, NOT confirmed (P0 live, Dec 11, 2026).
// Do not present it as the live rule until Charles confirms it. The checkout
// UI shows it labeled as a design proposal until then.
export const CANCELLATION_PLACEHOLDER = 'Free cancellation until 48 hours before the Trip starts, full refund to your original payment method. Inside 48 hours, no refund — your seat was held for you.';
export const HOST_TOWNS = ['Kigali', 'Nyanza', 'Musanze', 'Huye', 'Rubavu'];
// Online verification: no call or meeting needed. Step 2 and 4 are worked out by the database.
// Order: profile, then ID, then the live selfie check, then the safety pledge LAST.
export const VETTING_STEPS = [
  ['vet_application', 'Application sent'],
  ['vet_profile', 'Profile complete: photo and a few lines about you'],
  ['vet_id', 'ID checked by ZaNiheza'],
  ['vet_liveness', 'Live selfie check: a real person in front of the camera'],
  ['vet_safety', 'Safety pledge agreed'],
];
export const ID_TYPES = [['national_id', 'Rwandan national ID'], ['passport', 'Passport'], ['driving_licence', 'Driving licence']];
export const SAFETY_PLEDGE = [
  'I meet travelers in public places first and share the plan with ZaNiheza before every Trip or event.',
  'I never ask travelers for money outside ZaNiheza, and I never handle their passport or cards.',
  'I keep groups to the size I was booked for, and I don’t drive travelers unless ZaNiheza has agreed it.',
  'I respect travelers’ privacy: no photos or posts of them without asking.',
  'I tell ZaNiheza straight away about any accident, threat or anything that feels wrong.',
];
export const TRAVEL_STYLES = ['Solo', 'With a friend or partner', 'Small group', 'Content creator'];
// Host categories (Charles, 15 Dec 2026): how you'd host, stored in hosts.formats.
export const HOST_CATEGORIES = ['Local Guides', 'DJs', 'Travel Creators', 'Culinary Hosts'];
export const HOST_FORMATS = HOST_CATEGORIES;
// Practical Trip formats stay separate so existing Trips keep working.
export const TRIP_FORMATS = ['Food', 'Walking tour', 'Bike tour', 'Language & translation', 'Coffee together', 'Content creation'];
export const DIFFICULTY = ['Easy', 'Moderate', 'Active'];

export const GROUPS = [
  { name: 'Kigali', test: (m) => m.towns?.includes('Kigali') },
  { name: 'Nyanza', test: (m) => m.towns?.includes('Nyanza') },
  { name: 'Musanze', test: (m) => m.towns?.includes('Musanze') },
  { name: 'Food', test: (m) => m.interests?.includes('Food') },
  { name: 'Coffee', test: (m) => m.interests?.includes('Coffee') },
  { name: 'Content', test: (m) => m.interests?.includes('Photography & content') },
  { name: 'Biking', test: (m) => m.interests?.includes('Biking') },
  { name: 'Language', test: (m) => m.interests?.includes('Language exchange') },
];

// Shown until FAQs are loaded from the database (Admin > FAQ)
export const FAQ_DEFAULTS = [
  ['Where are you launching?', 'Launching first in Rwanda for hosting: Kigali, Nyanza and Musanze first, then across Africa. Hosts are based in Kigali, and travellers can be anywhere in the world — as long as you want to discover our destination.'],
  ['How do I book?', 'On this site. Open a Trip, event or host page and tap Request to book (or I’m in for free events). We confirm your place and send you how to pay.'],
  ['How do I join the community?', 'Tap Sign in, continue with Google or your email, and finish 3 quick steps. Your card then appears in People, where others can follow you.'],
  ['How do I host?', 'Join now, create a host profile, get vetted by ZaNiheza, then add your Trip.'],
  ['Are hosts verified?', 'Yes. Every host completes their profile, sends their ID and agrees to our safety pledge, which the ZaNiheza team checks before their page goes live and they can host Trips.'],
  ['How do I pay?', 'After we confirm your place, we send you how to pay (mobile money or card). Online payment on the site is coming soon.'],
  ['Can I come alone?', 'Yes. Groups are small, 15 people at most, and you can opt in to travel-buddy matching.'],
  ['Do I need to speak the local languages?', 'No. Hosts speak English and help with Kinyarwanda, French and Swahili along the way.'],
  ['What if I DM on Instagram?', 'DMs are backup only. The site is the fastest way to book or host.'],
].map(([question, answer], i) => ({ id: `d${i}`, question, answer }));
