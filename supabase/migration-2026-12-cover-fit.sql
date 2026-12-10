-- ZaNiheza: profile cover fit (scale + focal point)
-- Run in the Supabase dashboard SQL editor. Safe to run once; columns are
-- nullable and default to "fit whole photo", so existing covers are unaffected.
-- Written 2026-12-10. Companion spec:
-- ~/workspace/zaniheza-cover-scale-feature-spec-2026-12-10.md

alter table profiles
  add column if not exists cover_fit jsonb
  default '{"scale": 1, "x": 50, "y": 50}'::jsonb;

alter table hosts
  add column if not exists cover_fit jsonb
  default '{"scale": 1, "x": 50, "y": 50}'::jsonb;

-- scale 1.0 (fit whole photo) to 2.0 (zoomed in); x/y are the focal point in percent.
alter table profiles
  add constraint profiles_cover_fit_check
  check (cover_fit is null or (
    (cover_fit->>'scale')::numeric between 1 and 2
    and (cover_fit->>'x')::numeric between 0 and 100
    and (cover_fit->>'y')::numeric between 0 and 100
  ));

alter table hosts
  add constraint hosts_cover_fit_check
  check (cover_fit is null or (
    (cover_fit->>'scale')::numeric between 1 and 2
    and (cover_fit->>'x')::numeric between 0 and 100
    and (cover_fit->>'y')::numeric between 0 and 100
  ));
