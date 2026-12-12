-- Link Up: venue bubbles, check-ins, opt-in settings and named miniature avatars.
-- Run in the Supabase dashboard. Until it runs, /link-up shows seeded venue
-- names with honest empty counts and check-in explains setup is pending.
create extension if not exists pgcrypto;

alter table profiles add column if not exists avatar_name text;
alter table profiles add column if not exists avatar_key text;

create table if not exists linkup_venues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  city text not null,
  area text not null default '',
  category text not null default 'Nightlife',
  lat double precision,
  lng double precision,
  source text not null default 'seed' check (source in ('seed','traveler','claimed')),
  claimed_by uuid references profiles(id) on delete set null,
  status text not null default 'active' check (status in ('active','hidden','pending')),
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists linkup_venues_city_idx on linkup_venues(city, status);

create table if not exists linkup_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  venue_id uuid not null references linkup_venues(id) on delete cascade,
  visibility text not null default 'members' check (visibility in ('members','hidden')),
  checked_in_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 hours'),
  unique(user_id, venue_id)
);
create index if not exists linkup_checkins_venue_idx on linkup_checkins(venue_id, expires_at);

create table if not exists linkup_settings (
  user_id uuid primary key references profiles(id) on delete cascade,
  opted_in boolean not null default false,
  auto_city_visible boolean not null default false,
  city text,
  starts_on date,
  ends_on date,
  paused boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table linkup_venues enable row level security;
alter table linkup_checkins enable row level security;
alter table linkup_settings enable row level security;

drop policy if exists "members read linkup venues" on linkup_venues;
create policy "members read linkup venues" on linkup_venues for select
  using (status = 'active' and auth.uid() is not null);
drop policy if exists "members add linkup venues" on linkup_venues;
create policy "members add linkup venues" on linkup_venues for insert
  with check (auth.uid() is not null and created_by = auth.uid());
drop policy if exists "staff manage linkup venues" on linkup_venues;
create policy "staff manage linkup venues" on linkup_venues for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

drop policy if exists "members read active checkins" on linkup_checkins;
create policy "members read active checkins" on linkup_checkins for select
  using (auth.uid() is not null and visibility = 'members' and expires_at > now());
drop policy if exists "own checkins" on linkup_checkins;
create policy "own checkins" on linkup_checkins for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own linkup settings" on linkup_settings;
create policy "own linkup settings" on linkup_settings for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

insert into linkup_venues (slug,name,city,area,category,lat,lng,source) values
('detty-december-village-lagos','Detty December Village','Lagos','Lagos','Nightlife',6.5244,3.3792,'seed'),
('national-theatre-lagos','National Theatre','Lagos','Iganmu','Culture',6.4780,3.3760,'seed'),
('eko-convention-centre','Eko Convention Centre','Lagos','Victoria Island','Posh',6.4281,3.4219,'seed'),
('lekki-leisure-lake','Lekki Leisure Lake','Lagos','Lekki','Foodies',6.4474,3.4720,'seed'),
('bk-arena-kigali','BK Arena','Kigali','Remera','Culture',-1.9536,30.1139,'seed'),
('camp-kigali','Camp Kigali','Kigali','Kiyovu','Culture',-1.9550,30.0600,'seed'),
('zaria-court-kigali','Zaria Court','Kigali','Kigali','Foodies',-1.9490,30.0610,'seed'),
('onomo-hotel-kigali','ONOMO Hotel','Kigali','Kigali','Creators',-1.9500,30.0580,'seed')
on conflict (slug) do nothing;
