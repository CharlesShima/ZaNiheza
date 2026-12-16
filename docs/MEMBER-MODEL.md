# ZaNiheza member model (2026-12-15)

## Product rule
Everyone joins as a **ZaNiheza Member**. There is no "What brings you here?"
role screen in general sign-up. Join free goes straight to Welcome signup:
"Meet people. Link up at events. Go together." (feature copy, not region copy).

Three entry points, one account:
- **Join free** (general public) → member account → Feed, People, Link Up, Communities.
- **Become a host** → the `/hosts` page first (categories and value), then its
  Apply button → auth if needed with host intent preserved (`?as=host`) →
  host onboarding on the same account. Never straight from a Become a host
  CTA into signup/onboarding.
- **Organizers** → organizer.zaniheza.com portal, same shared identity.

Hosting and organizing are capabilities added to a member account, never
mutually exclusive account types and never a second account. A member can
host today, attend an event tomorrow, and travel next month.

## Naming
User-facing identity is **Member**, not traveler: dashboard, profile badge,
People pill, admin Members tab. "Travelers" stays only where it genuinely
describes people traveling, and in the locked Google line
"ZaNiheza is the Social Travel App, connecting travelers with local hosts."

## Database (no rename yet — future migration)
No tables/columns were renamed in this change (no SQL run). Current schema
still carries legacy names, e.g. `profiles.role = 'traveler'`, the
`/travelers/:slug` route, and admin route `/admin/travelers`. The app layer
presents these as Member.

Future migration (needs Charles approval + backup first, bundle with other
pending SQL): rename role value `traveler` → `member` with a data update and
RLS/policy audit, add `/members/:slug` route with redirect from
`/travelers/:slug`, and rename admin route with redirect. Until then, do not
rename in code alone — auth, RLS, and admin queries depend on the old value.

## Video / media guard
ZaNiheza media must showcase activities, travel, and social moments — not
anything-goes posting. Current guard (app layer, no AI moderation claim):
- Upload sheet guidance: show the activity, the place, the people.
- Required before submit: activity/vibe tag, caption
  ("What are you doing, where, with who?"), and city/place.
- Community rule line in the sheet; posts that break rules can be reported
  and removed.

Guard plan next: manual review queue in admin (new media from new members
held or flagged), report button on every post/profile media wired to that
queue, repeat-offender removal, and only later AI pre-screening if volume
justifies cost. Never claim AI moderation before it exists.
