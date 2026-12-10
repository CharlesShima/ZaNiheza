-- ZaNiheza: one moderator per community, picked from your hosts
-- Run in the Supabase dashboard SQL editor. Safe to run once.
-- Written 2026-12-10. Companion spec:
-- ~/workspace/zaniheza-claude-fixes-2026-12-10.md (§10)
--
-- The admin Communities screen (Admin > Communities) has an "Add a moderator"
-- control that writes groups.moderator_host_id. Until this runs, saving a
-- community with a moderator set will fail — everything else still works.
-- (The avatar_illustration column on profiles was a separate migration,
-- supabase/migration-2026-12-avatars.sql, already run 2026-12-10.)

alter table public.groups
  add column if not exists moderator_host_id uuid references public.hosts (id) on delete set null;

comment on column public.groups.moderator_host_id is
  'The host who moderates this community. Moderators can hide posts and comments in their community and welcome new members. Only the Admin can add or remove communities, change a community name or cover, appoint moderators, or delete posts.';
