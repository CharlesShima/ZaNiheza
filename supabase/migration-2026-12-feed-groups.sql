-- ZaNiheza: Feed groups people can join, photo posts with group tags (hosts and staff),
-- organizer ticket currency (RWF by default), FAQ wording, social links.
-- Run ONCE in Supabase > SQL Editor, AFTER migration-2026-12-profiles.sql. Only ADDS or UPDATES. Safe to run again.

-- ============ 1. GROUPS: Hikes, Posh, Food... anyone can join; posts are tagged with them ============
create table if not exists groups (
  slug text primary key,
  name text not null,
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table groups enable row level security;
drop policy if exists "read active groups" on groups;
create policy "read active groups" on groups for select using (is_active or has_role(array['advisor','admin']));
drop policy if exists "staff manage groups" on groups;
create policy "staff manage groups" on groups for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

insert into groups (slug, name, description, sort_order) values
  ('hikes',    'Hikes',    'Trails, volcanoes, early starts and long walks.', 1),
  ('posh',     'Posh',     'Rooftops, nice dinners, spa days and dressing up.', 2),
  ('food',     'Food',     'Where to eat, what to try, who’s cooking.', 3),
  ('culture',  'Culture',  'Music, history, art and language exchange.', 4),
  ('coffee',   'Coffee',   'Coffee farms, cafés and coffee dates.', 5),
  ('creators', 'Creators', 'Photo walks, content days and the best light.', 6),
  ('nightlife','Nightlife','Live music, DJs and nights out, safely together.', 7)
on conflict (slug) do nothing;

create table if not exists group_members (
  group_slug text not null references groups on delete cascade on update cascade,
  user_id uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_slug, user_id)
);
alter table group_members enable row level security;
drop policy if exists "see own memberships" on group_members;
create policy "see own memberships" on group_members for select using (user_id = auth.uid() or has_role(array['advisor','admin']));
drop policy if exists "join a group" on group_members;
create policy "join a group" on group_members for insert with check (user_id = auth.uid());
drop policy if exists "leave a group" on group_members;
create policy "leave a group" on group_members for delete using (user_id = auth.uid() or has_role(array['admin']));
grant select on groups to anon, authenticated;
grant insert, update, delete on groups to authenticated;
grant select, insert, delete on group_members to authenticated;

-- Member counts for everyone (never who the members are)
create or replace view group_counts as
  select g.slug, count(m.user_id)::int as members
  from groups g left join group_members m on m.group_slug = g.slug
  where g.is_active
  group by g.slug;
grant select on group_counts to anon, authenticated;

-- ============ 2. FEED POSTS: photos and group tags (hosts and staff), "ZaNiheza team" posts (staff) ============
alter table posts
  add column if not exists photos text[] not null default '{}',
  add column if not exists tags text[] not null default '{}',
  add column if not exists as_team boolean not null default false;
alter table posts drop constraint if exists posts_photos_max;
alter table posts add constraint posts_photos_max check (coalesce(array_length(photos, 1), 0) <= 4) not valid;
alter table posts drop constraint if exists posts_tags_max;
alter table posts add constraint posts_tags_max check (coalesce(array_length(tags, 1), 0) <= 3) not valid;
create index if not exists posts_tags_idx on posts using gin (tags);

create or replace function is_approved_host(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from hosts where user_id = uid and status = 'approved');
$$;

-- Everyone can post words and plans. Photos and group tags: approved hosts and staff. Team posts: staff only.
drop policy if exists "members post as themselves" on posts;
create policy "members post as themselves" on posts for insert
  with check (
    author_id = auth.uid() and status = 'published'
    and (coalesce(array_length(photos, 1), 0) = 0 and coalesce(array_length(tags, 1), 0) = 0
         or is_approved_host(auth.uid()) or has_role(array['advisor','admin']))
    and (not as_team or has_role(array['advisor','admin']))
  );

-- ============ 3. ORGANIZERS choose their ticket currency (RWF by default) ============
alter table organizers add column if not exists currency text not null default 'RWF';
alter table organizers drop constraint if exists organizers_currency_check;
alter table organizers add constraint organizers_currency_check check (currency in ('RWF', 'USD', 'EUR', 'GBP')) not valid;

-- ============ 4. FAQ wording and private trips ============
update faqs set question = 'Do I need to speak the local languages?',
                answer = 'No. Hosts speak English and help with Kinyarwanda, French and Swahili along the way.'
  where question ilike 'Do I need Kinyarwanda%';
update faqs set is_published = false where question ilike '%Umwimerere%';

-- ============ 5. SOCIAL LINKS ============
update site_settings set
  instagram_url = 'https://www.instagram.com/zaniheza/',
  instagram_handle = '@zaniheza',
  linkedin_url = 'https://www.linkedin.com/company/zanihezainc'
  where id = 1;

-- ============ CHECK ============
select 'groups' as item, (select count(*) from groups) > 0 as ok
union all select 'post photos and tags', exists (select 1 from information_schema.columns where table_name = 'posts' and column_name = 'tags')
union all select 'organizer currency', exists (select 1 from information_schema.columns where table_name = 'organizers' and column_name = 'currency')
union all select 'FAQ local languages', exists (select 1 from faqs where question = 'Do I need to speak the local languages?') or not exists (select 1 from faqs);
