-- ZaNiheza, Dec 2026: profile redesign. Cover photo, one-line intro, named photo albums with captions,
-- and a My List that is private unless the owner makes it public. Run after migration-2026-12-social-messages.sql.
-- Safe to run more than once.

-- ============ 1. COVER AND ONE-LINE INTRO ============
alter table profiles add column if not exists cover_url text;
alter table profiles add column if not exists tagline text check (tagline is null or char_length(tagline) <= 120);
alter table profiles add column if not exists list_public boolean not null default false;
alter table hosts add column if not exists cover_url text;
alter table hosts add column if not exists tagline text check (tagline is null or char_length(tagline) <= 120);

-- The public card gains cover, intro and whether My List is public (new columns go at the end)
create or replace view public_members as
  select p.id, p.slug, split_part(coalesce(p.full_name, ''::text), ' '::text, 1) as first_name,
         p.avatar_url, p.home_city, p.country, p.languages, p.interests, p.towns, p.travel_style, p.buddy_matching,
         p.share_trips, p.rwanda_from, p.rwanda_to, p.created_at,
         (exists (select 1 from hosts h where h.user_id = p.id and h.status = 'approved')) as is_host,
         (select h.slug from hosts h where h.user_id = p.id and h.status = 'approved' limit 1) as host_slug,
         p.gallery, p.featured_photo,
         p.cover_url, p.tagline, p.list_public
  from profiles p
  where p.is_public and p.profile_done and p.archived_at is null;
grant select on public_members to anon, authenticated;

-- ============ 2. ALBUMS ============
-- Each album: a title ("My trip to Rwanda") and up to 20 photos, each with an optional caption.
create table if not exists albums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 60),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 20),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists albums_owner_idx on albums (owner_id, sort_order, created_at);
alter table albums enable row level security;
grant select on albums to anon, authenticated;
grant insert, update, delete on albums to authenticated;
-- Visible when the owner's profile is public or they're a verified host (checked without exposing profiles)
create or replace function albums_visible(p_owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = p_owner and p.is_public and p.archived_at is null)
      or exists (select 1 from hosts h where h.user_id = p_owner and h.status = 'approved')
$$;
grant execute on function albums_visible(uuid) to anon, authenticated;
drop policy if exists "read albums" on albums;
create policy "read albums" on albums for select using (owner_id = auth.uid() or has_role(array['advisor','admin']) or albums_visible(owner_id));
drop policy if exists "own albums" on albums;
create policy "own albums" on albums for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- At most 10 albums each
create or replace function albums_rules() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from albums where owner_id = new.owner_id) >= 10 then raise exception 'You can have up to 10 albums.'; end if;
  return new;
end $$;
drop trigger if exists albums_rules on albums;
create trigger albums_rules before insert on albums for each row execute function albums_rules();

-- Existing gallery photos move into an album called "Gallery" (hosts' and travelers' photos together, no repeats)
insert into albums (owner_id, title, photos)
select x.uid, 'Gallery', jsonb_agg(jsonb_build_object('url', x.url, 'caption', '') order by x.ord)
from (
  select distinct on (uid, url) uid, url, ord from (
    select h.user_id as uid, u.url, u.ord from hosts h, unnest(h.gallery) with ordinality u(url, ord) where h.user_id is not null
    union all
    select p.id, u.url, 100 + u.ord from profiles p, unnest(p.gallery) with ordinality u(url, ord)
  ) s where url is not null and url <> '' order by uid, url, ord
) x
where not exists (select 1 from albums a where a.owner_id = x.uid)
group by x.uid
having count(*) > 0;

-- ============ 3. MY LIST: PUBLIC ONLY IF THE OWNER CHOOSES ============
create or replace function public_list(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when p_user = auth.uid() or exists (select 1 from profiles where id = p_user and list_public and is_public) then
    (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'slug', e.slug, 'title', e.title, 'starts_at', e.starts_at, 'town', e.town,
                                                   'place', e.place, 'cover_image', e.cover_image) order by e.starts_at), '[]'::jsonb)
     from event_reactions r join events e on e.id = r.event_id
     where r.user_id = p_user and r.kind = 'save' and e.status = 'approved' and e.visibility = 'public' and e.starts_at > now() - interval '1 day')
  end
$$;
grant execute on function public_list(uuid) to anon, authenticated;

-- How many events someone saved (shown only to them, or when their list is public)
create or replace function saved_count(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when p_user = auth.uid() or exists (select 1 from profiles where id = p_user and list_public and is_public)
    then (select count(*)::int from event_reactions where user_id = p_user and kind = 'save') end
$$;
grant execute on function saved_count(uuid) to anon, authenticated;

-- A host's first Trip or event photo, for their cover when they haven't chosen one
create or replace function host_action_photo(p_host uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select cover_image from trips where host_id = p_host and status in ('approved', 'completed') and cover_image is not null order by starts_at desc limit 1),
    (select cover_image from events where host_id = p_host and status = 'approved' and visibility = 'public' and cover_image is not null order by starts_at desc limit 1))
$$;
grant execute on function host_action_photo(uuid) to anon, authenticated;
