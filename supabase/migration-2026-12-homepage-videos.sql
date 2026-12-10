-- ZaNiheza homepage videos + homepage wording, straight from Supabase (2026-12-09)
-- Run this whole file once in the Supabase dashboard SQL editor.
--
-- BEFORE the videos show, upload two files to Storage > media bucket:
--   public/media/kigali-sunday.mp4  ->  homepage/kigali-sunday.mp4
--   public/media/kigali-sunday.jpg  ->  homepage/kigali-sunday.jpg
-- (Dashboard: Storage > media > Upload, then move/rename into a homepage/ folder,
--  or upload with the path homepage/kigali-sunday.mp4.)
-- The two Instagram reels need no upload: their links are stored below and the
-- site embeds Instagram's own player, with the creators' credit intact.
--
-- After this runs and the code is deployed, the homepage video row reads this
-- table: add, remove or reorder videos by editing rows, no code deploy needed.
-- Safe to re-run: table creation and seeds are all guarded (if not exists).

-- ============ 1. homepage_videos table ============
create table if not exists homepage_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  caption text,
  kind text not null default 'file' check (kind in ('file', 'instagram')),
  storage_path text,
  poster_path text,
  instagram_url text,
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table homepage_videos enable row level security;
drop policy if exists "read homepage videos" on homepage_videos;
create policy "read homepage videos" on homepage_videos for select using (is_published or has_role(array['advisor','admin']));
drop policy if exists "staff manage homepage videos" on homepage_videos;
create policy "staff manage homepage videos" on homepage_videos for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

-- ============ 2. seed the three videos ============
-- 1) Kigali Sunday morning — file in the `media` bucket (upload first, see header)
insert into homepage_videos (title, caption, kind, storage_path, poster_path, sort_order)
select 'Kigali on a Sunday morning',
       'People out running on a palm-lined Kigali road',
       'file',
       'homepage/kigali-sunday.mp4',
       'homepage/kigali-sunday.jpg',
       1
where not exists (select 1 from homepage_videos where title = 'Kigali on a Sunday morning');

-- 2) Atmosfera — Instagram reel, embedded from @atmosferakigali
insert into homepage_videos (title, caption, kind, instagram_url, sort_order)
select 'Atmosfera',
       'Kigali nights — @atmosferakigali',
       'instagram',
       'https://www.instagram.com/reel/DbxRhHhOvU1/',
       2
where not exists (select 1 from homepage_videos where instagram_url = 'https://www.instagram.com/reel/DbxRhHhOvU1/');

-- 3) Create Club — Instagram reel, embedded from @createclubkigali
insert into homepage_videos (title, caption, kind, instagram_url, sort_order)
select 'Create Club',
       'Monthly craft workshops in Kigali — @createclubkigali',
       'instagram',
       'https://www.instagram.com/reel/Df2fxinI-JT/',
       3
where not exists (select 1 from homepage_videos where instagram_url = 'https://www.instagram.com/reel/Df2fxinI-JT/');

-- ============ 3. FAQ wording (confirmed 2026-12-09) ============
-- "Where are you launching?" — new answer
update faqs set answer = 'ZaNiheza is Africa’s Friendliest Travel Community, launching first in Rwanda for hosting: Kigali, Nyanza and Musanze first, then across Africa. Hosts are based in Kigali, and travellers can be anywhere in the world — as long as you want to discover our destination.'
where question = 'Where are you launching?';

-- "How do I join the community?" — shorter answer, WhatsApp sentence out
update faqs set answer = 'Tap Join now and sign in with Google (or email).'
where question = 'How do I join the community?';

-- "What if I DM on Instagram?" — out of the FAQ entirely (unpublished, row kept)
update faqs set is_published = false
where question = 'What if I DM on Instagram?';

-- ============ 4. Hero subhead (confirmed 2026-12-09) ============
insert into site_settings (id, hero_subtitle)
values (1, 'ZaNiheza turns feeling alone in a new place into real connection — young local hosts, small meetups, trips, and the hidden gems only locals know.')
on conflict (id) do update set hero_subtitle = excluded.hero_subtitle;

-- ============ 5. verify ============
select title, kind, sort_order, is_published from homepage_videos order by sort_order;
select question, is_published from faqs order by sort_order;
select hero_subtitle from site_settings where id = 1;
