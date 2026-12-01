-- ZaNiheza social Community: follows, traveler pages (zaniheza.com/travelers/name), categories, "Going on".
-- Run once in Supabase > SQL Editor (after migration-2026-11-locations.sql). Safe to run again.

-- 1. Traveler page address and sharing choice
alter table profiles
  add column if not exists slug text,
  add column if not exists share_trips boolean not null default false;
create unique index if not exists profiles_slug_key on profiles (slug);

create or replace function set_profile_slug() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; candidate text; i int := 1;
begin
  if new.slug is not null and new.slug <> '' then return new; end if;
  if coalesce(trim(new.full_name), '') = '' then return new; end if;
  base := host_slug_base(split_part(trim(new.full_name), ' ', 1));
  candidate := base;
  while exists (select 1 from profiles where slug = candidate and id <> new.id) loop
    i := i + 1;
    candidate := base || '-' || i;
  end loop;
  new.slug := candidate;
  return new;
end $$;
drop trigger if exists set_profile_slug on profiles;
create trigger set_profile_slug before insert or update of full_name, slug on profiles
  for each row execute function set_profile_slug();
update profiles set slug = null where slug is null and full_name is not null;

-- Members can't change their own page address
create or replace function protect_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not has_role(array['admin']) then
    if new.role is distinct from old.role then new.role := old.role; end if;
    if old.slug is not null then new.slug := old.slug; end if;
  end if;
  return new;
end $$;

-- 2. Hosts pick their own categories too (Hikers, Foodies, Posh...)
alter table hosts add column if not exists interests text[] not null default '{}';

-- 3. Public traveler cards: now with page address and whether they also host
drop view if exists public_members;
create view public_members as
  select p.id, p.slug, split_part(coalesce(p.full_name, ''), ' ', 1) as first_name, p.avatar_url, p.home_city, p.country,
         p.languages, p.interests, p.towns, p.travel_style, p.buddy_matching, p.share_trips,
         p.rwanda_from, p.rwanda_to, p.created_at,
         exists (select 1 from hosts h where h.user_id = p.id and h.status = 'approved') as is_host,
         (select h.slug from hosts h where h.user_id = p.id and h.status = 'approved' limit 1) as host_slug
  from profiles p
  where p.is_public and p.profile_done;
grant select on public_members to anon, authenticated;

-- 4. Follows: you follow a person (one account), whatever their role
create table if not exists follows (
  follower_id uuid not null references profiles on delete cascade,
  followee_id uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
alter table follows enable row level security;
drop policy if exists "follows are public" on follows;
create policy "follows are public" on follows for select using (true);
drop policy if exists "follow as yourself" on follows;
create policy "follow as yourself" on follows for insert with check (follower_id = auth.uid());
drop policy if exists "unfollow as yourself" on follows;
create policy "unfollow as yourself" on follows for delete using (follower_id = auth.uid());

create or replace view follow_counts as
  select p.id as user_id,
         (select count(*) from follows f where f.followee_id = p.id) as followers,
         (select count(*) from follows f where f.follower_id = p.id) as following
  from profiles p;
grant select on follow_counts to anon, authenticated;

-- 5. "Going on": upcoming Trips a traveler chose to share (off unless they turn it on)
create or replace view public_going as
  select distinct b.user_id, t.id as trip_id, t.slug, t.title, t.town, t.starts_at
  from bookings b
  join trips t on t.id = b.trip_id
  join profiles p on p.id = b.user_id
  where b.status = 'paid' and p.share_trips and p.is_public and t.starts_at > now();
grant select on public_going to anon, authenticated;
