-- ZaNiheza: Events, Book me rates, booking requests, Feed posts, organizers, payments.
-- Run ONCE in Supabase > SQL Editor > New query > Run, AFTER migration-2026-12-vetting.sql.
-- Take a backup first (Database > Backups). This file only ADDS things: no table or row is deleted.
-- Safe to run again: it skips what already exists.

-- ============ 1. BOOKINGS: one table for Trips, events and Book-me time ============
-- Payments come later (Urubuto Pay, Stripe or both). Until then a paid booking is a REQUEST:
-- the team confirms it, collects payment by hand and marks it paid in admin.
alter table bookings alter column trip_id drop not null;
alter table bookings
  add column if not exists kind text not null default 'trip',
  add column if not exists event_id uuid,
  add column if not exists host_id uuid references hosts on delete set null,
  add column if not exists event_host_id uuid,
  add column if not exists rate_unit text,
  add column if not exists hours numeric,
  add column if not exists starts_at timestamptz,
  add column if not exists host_fee numeric,
  add column if not exists booking_fee numeric,
  add column if not exists note text,
  add column if not exists updated_at timestamptz not null default now();

alter table bookings drop constraint if exists bookings_kind_check;
alter table bookings add constraint bookings_kind_check check (kind in ('trip', 'event', 'host_time'));
alter table bookings drop constraint if exists bookings_status_check;
alter table bookings add constraint bookings_status_check
  check (status in ('pending', 'requested', 'confirmed', 'going', 'paid', 'cancelled', 'refunded'));
alter table bookings drop constraint if exists bookings_rate_unit_check;
alter table bookings add constraint bookings_rate_unit_check check (rate_unit is null or rate_unit in ('hour', 'half_day', 'full_day'));
alter table bookings drop constraint if exists bookings_target_check;
alter table bookings add constraint bookings_target_check check (
  (kind = 'trip' and trip_id is not null) or
  (kind = 'event' and event_id is not null) or
  (kind = 'host_time' and host_id is not null)
) not valid;

-- ============ 2. ORGANIZERS (venues, cafés, hotels, groups) ============
create table if not exists organizers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  slug text unique,
  name text not null,
  type text check (type in ('cafe', 'bar', 'hotel', 'space', 'club', 'other')),
  registration_no text,
  website text,
  address text,
  town text,
  district text,
  capacity int,
  about text,
  logo_url text,
  cover_url text,
  gallery text[] not null default '{}',
  contact_name text,
  contact_role text,
  phone text,
  payout_method text,
  open_to_cohost boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'approved', 'paused', 'rejected')),
  admin_notes text,
  created_at timestamptz not null default now()
);
alter table organizers enable row level security;
drop policy if exists "read approved organizers" on organizers;
create policy "read approved organizers" on organizers for select
  using (status = 'approved' or owner_id = auth.uid() or has_role(array['advisor','admin']));
drop policy if exists "member registers organizer" on organizers;
create policy "member registers organizer" on organizers for insert
  with check (owner_id = auth.uid() and status = 'pending' and admin_notes is null);
drop policy if exists "organizer edits own" on organizers;
create policy "organizer edits own" on organizers for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "staff manage organizers" on organizers;
create policy "staff manage organizers" on organizers for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

create or replace function protect_organizer_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not has_role(array['advisor','admin']) then
    new.status := old.status; new.admin_notes := old.admin_notes; new.owner_id := old.owner_id;
  end if;
  return new;
end $$;
drop trigger if exists protect_organizer_status on organizers;
create trigger protect_organizer_status before update on organizers for each row execute function protect_organizer_status();

-- ============ 3. EVENTS ============
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  title text not null,
  description text,
  cover_image text,
  town text,
  district text,
  place text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity int check (capacity is null or capacity between 1 and 5000),
  going_count int not null default 0,
  price numeric not null default 0 check (price >= 0),
  currency text not null default 'USD',
  interests text[] not null default '{}',
  visibility text not null default 'public' check (visibility in ('public', 'link')),
  link_token text not null default replace(gen_random_uuid()::text, '-', ''),
  status text not null default 'pending' check (status in ('draft', 'pending', 'approved', 'cancelled', 'rejected')),
  posted_by text not null default 'host' check (posted_by in ('host', 'organizer', 'zaniheza')),
  host_id uuid references hosts on delete cascade,
  organizer_id uuid references organizers on delete cascade,
  share_to_feed boolean not null default true,
  created_by uuid default auth.uid() references profiles on delete set null,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_poster_check check (
    (posted_by = 'host' and host_id is not null) or
    (posted_by = 'organizer' and organizer_id is not null) or
    (posted_by = 'zaniheza')
  )
);
alter table events alter column created_by set default auth.uid();
create index if not exists events_starts_at_idx on events (starts_at);
alter table events enable row level security;

-- Who owns an event (the host or organizer who posted it)
create or replace function owns_event(e events) returns boolean
language sql stable security definer set search_path = public as $$
  select (e.host_id is not null and exists (select 1 from hosts h where h.id = e.host_id and h.user_id = auth.uid()))
      or (e.organizer_id is not null and exists (select 1 from organizers o where o.id = e.organizer_id and o.owner_id = auth.uid()))
$$;

-- Travelers can always see an event they joined or requested (even a link-only one)
create or replace function booked_event(p_event uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b where b.event_id = p_event and b.user_id = auth.uid())
$$;

drop policy if exists "read public events" on events;
create policy "read public events" on events for select
  using ((status = 'approved' and visibility = 'public') or created_by = auth.uid() or owns_event(events)
         or has_role(array['advisor','admin']) or booked_event(id));
drop policy if exists "hosts and organizers create events" on events;
create policy "hosts and organizers create events" on events for insert
  with check (
    created_by = auth.uid() and (
      (posted_by = 'host' and exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid() and h.status in ('pending', 'approved')))
      or (posted_by = 'organizer' and exists (select 1 from organizers o where o.id = organizer_id and o.owner_id = auth.uid()))
    )
  );
drop policy if exists "owners edit events" on events;
create policy "owners edit events" on events for update using (owns_event(events)) with check (owns_event(events));
drop policy if exists "staff manage events" on events;
create policy "staff manage events" on events for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

-- Status rules (staff can set anything):
--   link-only event by a VERIFIED host or organizer -> live straight away
--   public event -> waits for ZaNiheza approval
--   anything by someone not yet verified -> draft
create or replace function set_event_rules() returns trigger
language plpgsql security definer set search_path = public as $$
declare verified boolean; base text;
begin
  -- going_count updates from booking_counts() pass straight through
  if tg_op = 'UPDATE' and current_setting('zaniheza.counting', true) = 'on' then return new; end if;
  new.updated_at := now();
  if new.slug is null or new.slug = '' then
    base := trim(both '-' from regexp_replace(lower(coalesce(new.title, 'event')), '[^a-z0-9]+', '-', 'g'));
    new.slug := left(base, 60) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 5);
  end if;
  if auth.uid() is null or has_role(array['advisor','admin']) then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.admin_notes := old.admin_notes; new.posted_by := old.posted_by;
    new.host_id := old.host_id; new.organizer_id := old.organizer_id;
    new.created_by := old.created_by; new.going_count := old.going_count; new.link_token := old.link_token;
    -- owners may cancel; otherwise only the rules below set the status
    if new.status = 'cancelled' then return new; end if;
  end if;
  verified := (new.posted_by = 'host' and exists (select 1 from hosts h where h.id = new.host_id and h.status = 'approved'))
           or (new.posted_by = 'organizer' and exists (select 1 from organizers o where o.id = new.organizer_id and o.status = 'approved'));
  if not verified then
    new.status := 'draft';
  elsif new.visibility = 'link' then
    new.status := 'approved';
  elsif tg_op = 'UPDATE' and old.status = 'approved' and old.visibility = 'public' then
    new.status := 'approved';               -- small edits keep a live public event live; admin can switch it off
  else
    new.status := 'pending';
  end if;
  return new;
end $$;
drop trigger if exists set_event_rules on events;
create trigger set_event_rules before insert or update on events for each row execute function set_event_rules();

-- A link-only event, opened with its invite code
create or replace function event_by_invite(p_slug text, p_token text) returns setof events
language sql stable security definer set search_path = public as $$
  select * from events where slug = p_slug and link_token = p_token and status = 'approved'
$$;
grant execute on function event_by_invite(text, text) to anon, authenticated;

-- ============ 4. EVENT HOSTS (co-hosts now, Go together later) ============
create table if not exists event_hosts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events on delete cascade,
  host_id uuid not null references hosts on delete cascade,
  role text not null default 'cohost' check (role in ('cohost', 'go_together')),
  max_group int check (max_group is null or max_group between 1 and 15),
  meeting_point text,
  meets_at timestamptz,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (event_id, host_id)
);
alter table event_hosts enable row level security;
drop policy if exists "read event hosts" on event_hosts;
create policy "read event hosts" on event_hosts for select
  using (exists (select 1 from events e where e.id = event_id));
drop policy if exists "staff manage event hosts" on event_hosts;
create policy "staff manage event hosts" on event_hosts for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

alter table bookings drop constraint if exists bookings_event_id_fkey;
alter table bookings add constraint bookings_event_id_fkey foreign key (event_id) references events on delete restrict;
alter table bookings drop constraint if exists bookings_event_host_id_fkey;
alter table bookings add constraint bookings_event_host_id_fkey foreign key (event_host_id) references event_hosts on delete set null;

-- ============ 5. BOOK ME: a host's hourly, half-day and full-day rates ============
create table if not exists host_rates (
  host_id uuid primary key references hosts on delete cascade,
  hourly numeric check (hourly is null or hourly >= 0),
  half_day numeric check (half_day is null or half_day >= 0),
  full_day numeric check (full_day is null or full_day >= 0),
  currency text not null default 'USD',
  min_hours int not null default 1,
  max_people int not null default 6 check (max_people between 1 and 15),
  free_days text,
  what_we_can_do text,
  notice_hours int not null default 24,
  active boolean not null default true,
  status text not null default 'pending' check (status in ('draft', 'pending', 'approved', 'paused')),
  updated_at timestamptz not null default now()
);
alter table host_rates enable row level security;
drop policy if exists "read live rates" on host_rates;
create policy "read live rates" on host_rates for select
  using ((status = 'approved' and active and exists (select 1 from hosts h where h.id = host_id and h.status = 'approved'))
         or exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid())
         or has_role(array['advisor','admin']));
drop policy if exists "host sets own rates" on host_rates;
create policy "host sets own rates" on host_rates for insert
  with check (exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid()));
drop policy if exists "host edits own rates" on host_rates;
create policy "host edits own rates" on host_rates for update
  using (exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid()));
drop policy if exists "staff manage rates" on host_rates;
create policy "staff manage rates" on host_rates for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

-- A host changing prices sends them back for review; pausing or editing text does not
create or replace function protect_host_rates() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null or has_role(array['advisor','admin']) then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
  elsif new.hourly is distinct from old.hourly or new.half_day is distinct from old.half_day
     or new.full_day is distinct from old.full_day or new.currency is distinct from old.currency then
    new.status := 'pending';
  else
    new.status := old.status;
  end if;
  return new;
end $$;
drop trigger if exists protect_host_rates on host_rates;
create trigger protect_host_rates before insert or update on host_rates for each row execute function protect_host_rates();

-- ============ 6. PAYMENTS AND PAYOUTS (any provider: manual now, Urubuto Pay or Stripe later) ============
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings on delete cascade,
  provider text not null default 'manual' check (provider in ('manual', 'urubuto', 'stripe')),
  provider_ref text,
  amount numeric,
  currency text,
  status text not null default 'succeeded' check (status in ('pending', 'succeeded', 'failed', 'refunded')),
  recorded_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);
alter table payments enable row level security;
drop policy if exists "read own payments" on payments;
create policy "read own payments" on payments for select
  using (has_role(array['advisor','admin']) or exists (select 1 from bookings b where b.id = booking_id and b.user_id = auth.uid()));
drop policy if exists "staff manage payments" on payments;
create policy "staff manage payments" on payments for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

create table if not exists payouts (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references bookings on delete set null,
  payee text not null check (payee in ('host', 'organizer', 'zaniheza')),
  host_id uuid references hosts on delete set null,
  organizer_id uuid references organizers on delete set null,
  amount numeric,
  currency text,
  status text not null default 'due' check (status in ('due', 'paid', 'cancelled')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
alter table payouts enable row level security;
drop policy if exists "payees read own payouts" on payouts;
create policy "payees read own payouts" on payouts for select using (
  has_role(array['advisor','admin'])
  or exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid())
  or exists (select 1 from organizers o where o.id = organizer_id and o.owner_id = auth.uid())
);
drop policy if exists "staff manage payouts" on payouts;
create policy "staff manage payouts" on payouts for all
  using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

-- ============ 7. BOOKING REQUESTS (the only way members create bookings) ============
-- Trip seats: always a request until payments are connected
create or replace function request_trip(p_trip uuid, p_seats int, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare t trips; p profiles; bid uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into t from trips where id = p_trip and status = 'approved';
  if not found then raise exception 'This Trip is not open for booking.'; end if;
  if p_seats < 1 or p_seats > t.capacity - t.seats_booked then raise exception 'Not enough seats left.'; end if;
  select * into p from profiles where id = auth.uid();
  insert into bookings (kind, trip_id, user_id, name, email, seats, unit_amount, amount_total, currency, status, note)
  values ('trip', t.id, auth.uid(), p.full_name, p.email, p_seats, t.price, t.price * p_seats, t.currency, 'requested', left(p_note, 500))
  returning id into bid;
  return bid;
end $$;

-- Events: free -> "going" straight away; paid -> a request
create or replace function join_event(p_event uuid, p_people int default 1, p_token text default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare e events; p profiles; bid uuid; st text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into e from events where id = p_event and status = 'approved'
    and (visibility = 'public' or link_token = p_token);
  if not found then raise exception 'This event is not open.'; end if;
  if e.starts_at < now() then raise exception 'This event has already started.'; end if;
  if p_people < 1 or p_people > 10 or (e.capacity is not null and e.going_count + p_people > e.capacity) then
    raise exception 'Not enough places left.';
  end if;
  select id into bid from bookings where event_id = e.id and user_id = auth.uid() and status in ('going', 'requested', 'confirmed', 'paid');
  if found then return bid; end if;
  st := case when e.price > 0 then 'requested' else 'going' end;
  select * into p from profiles where id = auth.uid();
  insert into bookings (kind, event_id, user_id, name, email, seats, unit_amount, amount_total, currency, status, note)
  values ('event', e.id, auth.uid(), p.full_name, p.email, p_people, e.price, e.price * p_people, e.currency, st, left(p_note, 500))
  returning id into bid;
  return bid;
end $$;

-- Book me: a request for a host's time
create or replace function request_host_time(p_host uuid, p_unit text, p_hours numeric, p_starts_at timestamptz,
                                             p_people int default 1, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare r host_rates; p profiles; bid uuid; hrs numeric; amt numeric;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select r2.* into r from host_rates r2 join hosts h on h.id = r2.host_id
    where r2.host_id = p_host and r2.status = 'approved' and r2.active and h.status = 'approved';
  if not found then raise exception 'This host is not taking bookings right now.'; end if;
  if p_starts_at < now() + make_interval(hours => r.notice_hours) then
    raise exception 'Please book at least % hours ahead.', r.notice_hours;
  end if;
  if p_people < 1 or p_people > r.max_people then raise exception 'This host takes up to % people.', r.max_people; end if;
  if p_unit = 'hour' and r.hourly is not null then
    hrs := greatest(coalesce(p_hours, 1), r.min_hours); amt := r.hourly * hrs;
  elsif p_unit = 'half_day' and r.half_day is not null then hrs := 4; amt := r.half_day;
  elsif p_unit = 'full_day' and r.full_day is not null then hrs := 8; amt := r.full_day;
  else raise exception 'That option is not offered by this host.';
  end if;
  select * into p from profiles where id = auth.uid();
  insert into bookings (kind, host_id, user_id, name, email, seats, rate_unit, hours, starts_at, host_fee, amount_total, currency, status, note)
  values ('host_time', p_host, auth.uid(), p.full_name, p.email, p_people, p_unit, hrs, p_starts_at, amt, amt, r.currency, 'requested', left(p_note, 500))
  returning id into bid;
  return bid;
end $$;

-- Travelers may cancel their own request or "I'm in" before it is paid
create or replace function cancel_my_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings set status = 'cancelled', updated_at = now()
  where id = p_booking and user_id = auth.uid() and status in ('requested', 'confirmed', 'going');
end $$;

revoke execute on function request_trip(uuid, int, text) from public, anon;
revoke execute on function join_event(uuid, int, text, text) from public, anon;
revoke execute on function request_host_time(uuid, text, numeric, timestamptz, int, text) from public, anon;
revoke execute on function cancel_my_booking(uuid) from public, anon;
grant execute on function request_trip(uuid, int, text) to authenticated;
grant execute on function join_event(uuid, int, text, text) to authenticated;
grant execute on function request_host_time(uuid, text, numeric, timestamptz, int, text) to authenticated;
grant execute on function cancel_my_booking(uuid) to authenticated;

-- Seats and "going" counts follow the booking status (a seat is taken once a booking is paid,
-- or once a free event's "I'm in" is made)
create or replace function booking_counts() returns trigger
language plpgsql security definer set search_path = public as $$
declare was_taken boolean := false; is_taken boolean := false;
begin
  if tg_op = 'UPDATE' then
    was_taken := old.status in ('paid', 'going');
    new.updated_at := now();
  end if;
  is_taken := new.status in ('paid', 'going');
  if is_taken = was_taken then return new; end if;
  -- Stripe's confirm_booking() already moves Trip seats itself
  if new.kind = 'trip' and new.stripe_session_id is null then
    update trips set seats_booked = greatest(0, seats_booked + case when is_taken then new.seats else -new.seats end) where id = new.trip_id;
  elsif new.kind = 'event' then
    perform set_config('zaniheza.counting', 'on', true);
    update events set going_count = greatest(0, going_count + case when is_taken then new.seats else -new.seats end) where id = new.event_id;
    perform set_config('zaniheza.counting', '', true);
  end if;
  if is_taken and new.status = 'paid' and tg_op = 'UPDATE' and new.stripe_session_id is null then
    new.paid_at := coalesce(new.paid_at, now());
    insert into payments (booking_id, provider, amount, currency, recorded_by)
    values (new.id, 'manual', new.amount_total, new.currency, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists booking_counts on bookings;
create trigger booking_counts before insert or update of status on bookings for each row execute function booking_counts();

-- Trip chat link also opens for bookings the team marked paid by hand (unchanged rule: status = paid)

-- Hosts see who booked their Trips, events and Book-me time (first name, people, status; never email)
create or replace view host_bookings as
  select b.id, b.kind, b.status, b.seats, b.starts_at, b.rate_unit, b.hours, b.created_at,
         coalesce(t.title, e.title, 'Book me') as title,
         coalesce(t.starts_at, e.starts_at, b.starts_at) as happens_at,
         split_part(coalesce(p.full_name, b.name, ''), ' ', 1) as first_name
  from bookings b
  left join trips t on t.id = b.trip_id
  left join events e on e.id = b.event_id
  left join profiles p on p.id = b.user_id
  where b.status in ('requested', 'confirmed', 'going', 'paid', 'refunded')
    and exists (
      select 1 from hosts h where h.user_id = auth.uid()
        and (h.id = t.host_id or h.id = e.host_id or h.id = b.host_id)
    );
grant select on host_bookings to authenticated;

-- ============ 8. FEED POSTS ============
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'plan', 'event_share', 'trip_share')),
  body text check (char_length(body) <= 1000),
  town text,
  date_from date,
  date_to date,
  event_id uuid references events on delete cascade,
  trip_id uuid references trips on delete cascade,
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now()
);
create index if not exists posts_created_idx on posts (created_at desc);
alter table posts enable row level security;
drop policy if exists "read published posts" on posts;
create policy "read published posts" on posts for select
  using (status = 'published' or author_id = auth.uid() or has_role(array['advisor','admin']));
drop policy if exists "members post as themselves" on posts;
create policy "members post as themselves" on posts for insert
  with check (author_id = auth.uid() and status = 'published');
drop policy if exists "members delete own posts" on posts;
create policy "members delete own posts" on posts for delete using (author_id = auth.uid() or has_role(array['admin']));
drop policy if exists "staff moderate posts" on posts;
create policy "staff moderate posts" on posts for update using (has_role(array['advisor','admin']));

-- A public event shared to the Feed gets its own post when it goes live
create or replace function post_event_to_feed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and new.visibility = 'public' and new.share_to_feed
     and (tg_op = 'INSERT' or old.status is distinct from 'approved' or old.visibility is distinct from 'public')
     and new.created_by is not null
     and not exists (select 1 from posts where event_id = new.id and kind = 'event_share') then
    insert into posts (author_id, kind, event_id, town) values (new.created_by, 'event_share', new.id, new.town);
  end if;
  return new;
end $$;
drop trigger if exists post_event_to_feed on events;
create trigger post_event_to_feed after insert or update of status, visibility on events for each row execute function post_event_to_feed();

-- ============ CHECK ============
select 'events' as item, to_regclass('public.events') is not null as ok
union all select 'host_rates', to_regclass('public.host_rates') is not null
union all select 'organizers', to_regclass('public.organizers') is not null
union all select 'payments', to_regclass('public.payments') is not null
union all select 'posts', to_regclass('public.posts') is not null
union all select 'join_event()', to_regprocedure('public.join_event(uuid,int,text,text)') is not null;
