-- ZaNiheza: illustrated avatar choice for members who prefer no photo
-- Run in the Supabase dashboard SQL editor. Safe to run once; the column is
-- nullable, so existing profiles are unaffected.
-- Written 2026-12-10. Companion spec:
-- ~/workspace/zaniheza-claude-fixes-2026-12-10.md (§11)
--
-- Rules (see the spec):
-- * Photo first: a real photo is encouraged first in onboarding. The
--   illustrated avatar is fallback-only, for members who prefer not to
--   show a photo. Hosts still need a real photo.
-- * One avatar per person, not per community. The member picks it at signup
--   (12 options: 6 activities x woman/man) and can change it in settings.
-- * The avatar is an illustrated PERSON doing an activity — never a symbol,
--   never a realistic AI face.
-- * If the member skips picking, the code suggests one from their first vibe.

alter table profiles
  add column if not exists avatar_illustration text;

-- The 12 allowed values. The code must use exactly these keys, which match
-- the 12 SVG assets (6 activities x woman/man):
--   explorer, foodie, coffee, creator, culture, posh  x  woman, man
alter table profiles
  add constraint profiles_avatar_illustration_check
  check (avatar_illustration is null or avatar_illustration in (
    'explorer-woman', 'explorer-man',
    'foodie-woman',   'foodie-man',
    'coffee-woman',   'coffee-man',
    'creator-woman',  'creator-man',
    'culture-woman',  'culture-man',
    'posh-woman',     'posh-man'
  ));
