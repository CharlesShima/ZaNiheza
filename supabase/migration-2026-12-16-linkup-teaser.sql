-- Link Up signed-out teaser (16 Dec 2026). NOT RUN: Charles approves SQL.
-- Lets signed-out visitors preview active venues and per-venue counts
-- only. No member identities: check-in rows stay members-only, counts
-- come from a security-definer function returning venue_id + count.
drop policy if exists "public preview linkup venues" on linkup_venues;
create policy "public preview linkup venues" on linkup_venues for select
  using (status = 'active');

create or replace function public.linkup_teaser_counts()
returns table (venue_id uuid, here_count bigint)
language sql
security definer
set search_path = public
as $$
  select c.venue_id, count(distinct c.user_id) as here_count
  from linkup_checkins c
  join linkup_venues v on v.id = c.venue_id and v.status = 'active'
  where c.visibility = 'members' and c.expires_at > now()
  group by c.venue_id;
$$;
revoke all on function public.linkup_teaser_counts() from public;
grant execute on function public.linkup_teaser_counts() to anon, authenticated;
