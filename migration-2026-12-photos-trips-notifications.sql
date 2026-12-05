-- ZaNiheza, Phase 2 (Dec 2026): up to 4 photos on events, 5 new Trip fields, booking cutoff, notifications.
-- Run after migration-2026-12-analytics.sql. Safe to run more than once.

-- ============ 1. PHOTOS ============
-- cover_image is photo 1; gallery holds photos 2 to 4 (Trips already had a gallery)
alter table events add column if not exists gallery text[] not null default '{}';
alter table events drop constraint if exists events_gallery_max;
alter table events add constraint events_gallery_max check (coalesce(array_length(gallery, 1), 0) <= 3) not valid;

-- ============ 2. TRIP BUILDER: 5 NEW FIELDS ============
alter table trips add column if not exists stops text[] not null default '{}';          -- places visited, in order
alter table trips add column if not exists not_included text[] not null default '{}';   -- not included / what to bring
alter table trips add column if not exists walking_km numeric check (walking_km is null or walking_km between 0 and 100);
alter table trips add column if not exists step_free boolean;                           -- true = no stairs or steep hills
alter table trips add column if not exists kids_ok boolean;
alter table trips add column if not exists min_age int check (min_age is null or min_age between 0 and 21);
alter table trips add column if not exists booking_cutoff_hours int not null default 2 check (booking_cutoff_hours between 0 and 168);

-- Requests stop at the cutoff (e.g. 2 hours before the start)
create or replace function request_trip(p_trip uuid, p_seats integer, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare t trips; p profiles; bid uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into t from trips where id = p_trip and status = 'approved';
  if not found then raise exception 'This Trip is not open for booking.'; end if;
  if t.starts_at is not null and t.starts_at - make_interval(hours => coalesce(t.booking_cutoff_hours, 0)) < now() then
    raise exception 'Booking for this Trip has closed.';
  end if;
  if exists (select 1 from hosts h where h.id = t.host_id and h.user_id = auth.uid()) then raise exception 'This is your own Trip.'; end if;
  if p_seats < 1 or p_seats > t.capacity - t.seats_booked then raise exception 'Not enough seats left.'; end if;
  select * into p from profiles where id = auth.uid();
  insert into bookings (kind, trip_id, user_id, name, email, seats, unit_amount, amount_total, currency, status, note)
  values ('trip', t.id, auth.uid(), p.full_name, p.email, p_seats, t.price, t.price * p_seats, t.currency, 'requested', left(p_note, 500))
  returning id into bid;
  return bid;
end $$;

-- ============ 3. NOTIFICATIONS ============
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,     -- who it's for
  kind text not null,                                               -- follow, join, cancel, removed, event_cancelled, live, group
  title text not null,
  link text,
  actor_id uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
alter table notifications enable row level security;
grant select, delete on notifications to authenticated;
drop policy if exists "read own notifications" on notifications;
create policy "read own notifications" on notifications for select using (user_id = auth.uid());
drop policy if exists "delete own notifications" on notifications;
create policy "delete own notifications" on notifications for delete using (user_id = auth.uid());

create or replace function mark_notifications_read() returns void
language sql security definer set search_path = public as $$
  update notifications set read_at = now() where user_id = auth.uid() and read_at is null
$$;
grant execute on function mark_notifications_read() to authenticated;

-- First name only, and nothing at all for a private profile
create or replace function public_first_name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when p.is_public then nullif(split_part(coalesce(p.full_name, ''), ' ', 1), '') end from profiles p where p.id = p_user
$$;

create or replace function notify(p_user uuid, p_kind text, p_title text, p_link text, p_actor uuid default null) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, title, link, actor_id)
  select p_user, p_kind, left(p_title, 200), p_link, p_actor where p_user is not null and p_user is distinct from p_actor
$$;
revoke all on function notify(uuid, text, text, text, uuid) from public, anon, authenticated;

-- "Aline started following you"
create or replace function notify_follow() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text := public_first_name(new.follower_id); link text;
begin
  select case when h.slug is not null then '/hosts/' || h.slug end into link from hosts h where h.user_id = new.follower_id and h.status = 'approved';
  if link is null and who is not null then select '/travelers/' || slug into link from profiles where id = new.follower_id; end if;
  perform notify(new.followee_id, 'follow', coalesce(who, 'Someone') || ' started following you', coalesce(link, '/me?tab=followers'), new.follower_id);
  return null;
end $$;
drop trigger if exists notify_follow on follows;
create trigger notify_follow after insert on follows for each row execute function notify_follow();

-- Joins, cancellations and removals, to the right person
create or replace function notify_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid; what text; host_link text; who text := coalesce(public_first_name(new.user_id), 'A traveler'); t_link text;
begin
  -- who runs it: the Trip's host, the group's host, the event's host or venue, or the Book-me host
  if new.trip_id is not null then
    select h.user_id, t.title, '/trips/' || t.slug into owner, what, t_link from trips t join hosts h on h.id = t.host_id where t.id = new.trip_id;
    host_link := '/host?tab=bookings';
  elsif new.kind = 'go_together' then
    select h.user_id, e.title, '/events/' || e.slug into owner, what, t_link from hosts h, events e where h.id = new.host_id and e.id = new.event_id;
    host_link := '/host?tab=events';
  elsif new.event_id is not null then
    select coalesce(h.user_id, o.owner_id), e.title, '/events/' || e.slug,
           case when e.organizer_id is not null then '/organizers/dashboard' else '/host?tab=events' end
      into owner, what, t_link, host_link
      from events e left join hosts h on h.id = e.host_id left join organizers o on o.id = e.organizer_id where e.id = new.event_id;
  elsif new.host_id is not null then
    select h.user_id, 'time with you', '/host?tab=bookings' into owner, what, t_link from hosts h where h.id = new.host_id;
    host_link := '/host?tab=bookings';
  end if;

  if tg_op = 'INSERT' and new.status in ('going', 'requested', 'pending') then
    perform notify(owner, 'join',
      who || case when new.status = 'going' then ' joined ' else ' asked to book ' end || coalesce(what, 'your event')
          || case when new.seats > 1 then ' (' || new.seats || ' people)' else '' end,
      host_link, new.user_id);
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    if coalesce(new.note, '') like '%Removed by the host%' then
      perform notify(new.user_id, 'removed', 'Your place at ' || coalesce(what, 'an event') || ' was cancelled by the host', t_link, owner);
    elsif auth.uid() = new.user_id then
      perform notify(owner, 'cancel', who || ' can’t make it to ' || coalesce(what, 'your event') || ' any more', host_link, new.user_id);
    end if;
  elsif tg_op = 'UPDATE' and new.status = 'confirmed' and old.status = 'requested' then
    perform notify(new.user_id, 'confirmed', 'Your place at ' || coalesce(what, 'your booking') || ' is confirmed. We’ll send you how to pay.', '/me?tab=bookings', null);
  end if;
  return null;
end $$;
drop trigger if exists notify_booking on bookings;
create trigger notify_booking after insert or update of status on bookings for each row execute function notify_booking();

-- An event is cancelled: everyone booked hears it. An event or Trip goes live: whoever posted it hears it.
create or replace function notify_event_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.status = 'cancelled' and old.status = 'approved' then
    for r in select distinct user_id from bookings where event_id = new.id and status in ('going', 'requested', 'confirmed', 'paid') and user_id is not null loop
      perform notify(r.user_id, 'event_cancelled', new.title || ' was cancelled', '/events/' || new.slug, null);
    end loop;
  elsif new.status = 'approved' and old.status in ('pending', 'draft') then
    perform notify(new.created_by, 'live', 'Your event ' || new.title || ' is live', '/events/' || new.slug, null);
  end if;
  return null;
end $$;
drop trigger if exists notify_event_status on events;
create trigger notify_event_status after update of status on events for each row execute function notify_event_status();

create or replace function notify_trip_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status in ('pending', 'draft') then
    perform notify(new.submitted_by, 'live', 'Your Trip ' || new.title || ' is live', '/trips/' || new.slug, null);
  elsif new.status = 'rejected' and old.status is distinct from 'rejected' then
    perform notify(new.submitted_by, 'rejected', 'Your Trip ' || new.title || ' wasn’t approved. Email muraho@zaniheza.com to talk about it.', '/host?tab=trips', null);
  end if;
  return null;
end $$;
drop trigger if exists notify_trip_status on trips;
create trigger notify_trip_status after update of status on trips for each row execute function notify_trip_status();

-- A host starts a group: people who asked for company hear about it
create or replace function notify_group() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; e events; hname text;
begin
  if new.role <> 'go_together' or new.status <> 'active' then return null; end if;
  if tg_op = 'UPDATE' and old.status = 'active' then return null; end if;
  select * into e from events where id = new.event_id;
  select split_part(name, ' ', 1) into hname from hosts where id = new.host_id;
  for r in select user_id from event_interest where event_id = new.event_id loop
    perform notify(r.user_id, 'group', coalesce(hname, 'A host') || ' is taking a group to ' || e.title, '/events/' || e.slug || '#go-together', null);
  end loop;
  return null;
end $$;
drop trigger if exists notify_group on event_hosts;
create trigger notify_group after insert or update of status on event_hosts for each row execute function notify_group();
