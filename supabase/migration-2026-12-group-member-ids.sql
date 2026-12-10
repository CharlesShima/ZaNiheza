-- ZaNiheza: who joined each community (user ids only), readable by everyone.
-- Run in the Supabase dashboard SQL editor. Safe to run once.
-- Written 2026-12-10. Companion: src/lib/api.js getGroupMemberIds().
--
-- Why this exists: RLS on group_members only lets a member see their own rows,
-- so the public site cannot list who joined a community from the table
-- directly. The group_counts view already publishes the COUNTS to everyone
-- ("Member counts for everyone (never who the members are)"), but the
-- community People tabs need the actual member list. This security-definer
-- function returns only user ids (no private data); the site then reads those
-- people's public profiles from the already-public public_members view and
-- the hosts table, exactly as the People page already does.
-- Until this runs, community People tabs fall back to interest-matched people
-- while the counts already show the true joined number.

create or replace function public.group_member_ids(p_slug text)
returns setof uuid
language sql stable security definer set search_path = public as $$
  select user_id from public.group_members where group_slug = p_slug;
$$;

grant execute on function public.group_member_ids(text) to anon, authenticated;
