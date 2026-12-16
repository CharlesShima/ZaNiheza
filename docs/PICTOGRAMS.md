# ZaNiheza Pictograms

Charles loves this style (15 Dec 2026). Maintain it as we grow.

## Style
- Same family as bottom navigation pictograms.
- Navy #032F60, amber #FEAC2C, accents pink #D6336C, green #2E7D4F, purple #6C4FD8, terracotta #C65D3B.
- Rounded, bold, colorful, filled shapes. No thin line icons, no emoji as UI.
- 48x48 viewBox, shown about 30-34px. Icons only on profile tabs, no text labels. People figure it out.
- Add new pictograms in `src/components/Icons.jsx` (Picto*) and list them here in same change.

## Set
- PictoFeed, PictoPeople, PictoLinkUp, PictoCommunities, PictoProfile — bottom nav, always labeled there.
- PictoVideo — profile video tab.
- PictoPhoto — profile photos tab, photo frame with sun/mountains, not a grid.
- PictoAlbum — profile albums tab, stacked frames.
- PictoShare — share, white circle button above amber plus, link hidden.
- PictoDelete — delete photo/video in full view, always with confirmation, never in grid.
- PictoEdit — edit photo/video in full view.
- PictoPlus — add video/photo, amber circle bottom corner above bottom nav, owner only.

## Profile rules
- Cover + profile image, About, Followers/Following/Meetups.
- Meetups = attended/hosted, checked in at venue.
- Open to Link Up: amber pin on profile image + pill with city only, only when opted in.
- Smart default tab: videos if any, else photos, else About/empty state with plus.
- No map on profile. Map lives in Link Up.
- No cold Message button. Messaging tied to roles.
- Gallery clean pictures only. Edit/delete/share inside full view.

- PictoHeart, PictoComment, PictoSave: full-view interaction bar (15 Dec 2026)
- `PictoSpeaker` — volume, muted X / sound waves, People video toggle.

- Link Up: PictoNow, PictoGoing, PictoHistory, PictoBell, PictoWave, PictoLeave, PictoInvite, PictoEvents, PictoHere — same navy/amber rounded family, icon + short label for actions.
- Vibe pictograms: PictoVibeAll, PictoVibeHiking, PictoVibeFood, PictoVibeCulture, PictoVibePosh, PictoVibeCoffee, PictoVibeCreators, PictoVibeNightlife — glyph in currentColor on the vibe accent ring (lib/categories.js). Same set on People top row and Link Up smart filter; a vibe must look identical everywhere.
- PictoFilter — smart filter sliders, top-left over the full-view Link Up map, opens Presence + venue search; active-filter count badge.
- Offerings: PictoOfferings, PictoTrips, PictoEvents, PictoBookMe — host dashboard Offerings hub cards (Trips, Events, Book-Me), same navy/amber rounded family.
- Onboarding vibe tiles use the exact PictoVibe* set above, all seven vibes including Nightlife, on the vibe accent ring.
- Host dashboard: PictoStats (rising bars), PictoReviews (speech bubble with star), PictoVerification (shield with check) — distinct bold pictograms, never one lazy star for all three. Notifications use PictoBell.
- Host Stats sections: PictoMoney (banknote/coin) for Money & bookings, PictoAudience (people with heart) for Audience & engagement — revenue and engagement are never merged into one tile row. PictoPayout (wallet/card) for Settings Payout, PictoCashOut (coin with out arrow) for cash out.
- Host types: PictoHostGuide (pin/flag), PictoHostDj (headphones/disc), PictoHostCreator (camera/play), PictoHostCulinary (cloche) — How you'd host picker, up to 2 selected.
- Host badge tiers (15 Dec 2026): Rising (teal ring, first step), Star (solid amber-gold ring, middle — distinct from Pioneer at a glance), Pioneer (amber/pink/purple/teal ring, highest). Category pictograms: PictoHostDj headset/disc, PictoHostGuide location pin with amber compass star, PictoHostCreator camera with play (camera reads creator clearer than microphone), PictoHostCulinary cloche dome in navy disc, white border, pill by name is tier only: Pioneer / Star / Rising (category in pictogram, never Pioneer DJ). Never "Founding" (ownership meaning).
