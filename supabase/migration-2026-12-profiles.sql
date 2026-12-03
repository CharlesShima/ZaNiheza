-- ZaNiheza: photo galleries, featured Community photo, organizer pages and guest lists.
-- Run ONCE in Supabase > SQL Editor, AFTER migration-2026-12-events.sql. Only ADDS things. Safe to run again.

-- ============ 1. PHOTOS: a gallery of up to 6, and the photo shown on your Community card ============
alter table hosts
  add column if not exists gallery text[] not null default '{}',
  add column if not exists featured_photo text;
alter table profiles
  add column if not exists gallery text[] not null default '{}',
  add column if not exists featured_photo text;

alter table hosts drop constraint if exists hosts_gallery_max;
alter table hosts add constraint hosts_gallery_max check (coalesce(array_length(gallery, 1), 0) <= 6) not valid;
alter table profiles drop constraint if exists profiles_gallery_max;
alter table profiles add constraint profiles_gallery_max check (coalesce(array_length(gallery, 1), 0) <= 6) not valid;

-- Public member cards now include the gallery and featured photo (still never email or role)
create or replace view public_members as
  select p.id, p.slug, split_part(coalesce(p.full_name, ''), ' ', 1) as first_name, p.avatar_url, p.home_city, p.country,
         p.languages, p.interests, p.towns, p.travel_style, p.buddy_matching, p.share_trips, p.rwanda_from, p.rwanda_to, p.created_at,
         exists (select 1 from hosts h where h.user_id = p.id and h.status = 'approved') as is_host,
         (select h.slug from hosts h where h.user_id = p.id and h.status = 'approved' limit 1) as host_slug,
         p.gallery, p.featured_photo
  from profiles p
  where p.is_public and p.profile_done;
grant select on public_members to anon, authenticated;

-- ============ 2. ORGANIZERS: a web address made from the name (zaniheza.com/venues/name) ============
create or replace function set_organizer_slug() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; candidate text; n int := 1;
begin
  -- keep a slug once set (links stay stable); the team can change it in admin
  if new.slug is not null and new.slug <> '' then return new; end if;
  base := trim(both '-' from regexp_replace(lower(coalesce(new.name, 'venue')), '[^a-z0-9]+', '-', 'g'));
  if base = '' then base := 'venue'; end if;
  candidate := base;
  while exists (select 1 from organizers where slug = candidate and id <> new.id) loop
    n := n + 1; candidate := base || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end $$;
drop trigger if exists set_organizer_slug on organizers;
create trigger set_organizer_slug before insert or update of name, slug on organizers for each row execute function set_organizer_slug();

-- Organizers see who is coming to their events (first name, people, status; never email)
create or replace view organizer_bookings as
  select b.id, b.status, b.seats, b.created_at, e.id as event_id, e.title, e.starts_at,
         split_part(coalesce(p.full_name, b.name, ''), ' ', 1) as first_name
  from bookings b
  join events e on e.id = b.event_id
  join organizers o on o.id = e.organizer_id
  left join profiles p on p.id = b.user_id
  where o.owner_id = auth.uid() and b.status in ('requested', 'confirmed', 'going', 'paid', 'refunded');
grant select on organizer_bookings to authenticated;

-- ============ CHECK ============
select 'host galleries' as item, exists (select 1 from information_schema.columns where table_name = 'hosts' and column_name = 'gallery') as ok
union all select 'member galleries', exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'featured_photo')
union all select 'organizer guest list', to_regclass('public.organizer_bookings') is not null;
