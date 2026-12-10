-- ZaNiheza, 5 Dec 2026: likes, saves, "I'm going", activity tracking, analytics for organizers, hosts and admin,
-- plus host tools (full names, remove joiner, delete) and the "your own event" block.
-- Safe to run more than once. Run it in Supabase > SQL Editor after all earlier migrations.

-- ============ 1. ORGANIZER PLAN (a = first plan, b = higher plan; names come from Website settings) ============
alter table organizers add column if not exists plan text not null default 'a';
alter table organizers drop constraint if exists organizers_plan_check;
alter table organizers add constraint organizers_plan_check check (plan in ('a', 'b'));

-- Owners can't change their own status, notes, owner or plan
create or replace function protect_organizer_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not has_role(array['advisor','admin']) then
    new.status := old.status; new.admin_notes := old.admin_notes; new.owner_id := old.owner_id; new.plan := old.plan;
  end if;
  return new;
end $$;

-- ============ 2. LIKES, SAVES (My List) AND "I'M GOING" ON EVENTS ============
-- One row per person, event and kind. My List is private: only the person sees their own rows.
create table if not exists event_reactions (
  event_id uuid not null references events on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('like', 'save', 'going')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id, kind)
);
create index if not exists event_reactions_user_idx on event_reactions (user_id, kind, created_at desc);
alter table event_reactions enable row level security;
grant select, insert, delete on event_reactions to authenticated;
drop policy if exists "own reactions" on event_reactions;
create policy "own reactions" on event_reactions for select using (user_id = auth.uid());
drop policy if exists "add own reaction" on event_reactions;
create policy "add own reaction" on event_reactions for insert with check (
  user_id = auth.uid()
  and exists (select 1 from events e where e.id = event_id and e.status = 'approved')
  -- "I'm going" is only for events someone else runs; our own events are joined with a booking
  and (kind <> 'going' or exists (select 1 from events e where e.id = event_id and e.runner_type = 'outside'))
);
drop policy if exists "remove own reaction" on event_reactions;
create policy "remove own reaction" on event_reactions for delete using (user_id = auth.uid());

-- Anonymous counts for everyone ("18 likes", "6 going")
create or replace view event_reaction_counts as
  select event_id,
         count(*) filter (where kind = 'like') as likes,
         count(*) filter (where kind = 'save') as saves,
         count(*) filter (where kind = 'going') as going
  from event_reactions group by event_id;
grant select on event_reaction_counts to anon, authenticated;

-- ============ 3. ACTIVITY: one row per tap or view ============
-- Never readable by members; organizers and hosts only get totals for their own events through the functions below.
create table if not exists activity (
  id bigserial primary key,
  at timestamptz not null default now(),
  user_id uuid references profiles on delete set null,
  visitor text,                -- random id kept in the browser, so signed-out views count once
  action text not null,
  target_type text not null check (target_type in ('event', 'trip', 'host', 'organizer', 'member', 'post')),
  target_id uuid not null,
  source text,                 -- where on ZaNiheza it came from: feed, home, events, host_page, venue_page, my_list, search, direct
  referrer text,               -- outside site, e.g. instagram.com (no full addresses)
  device text check (device is null or device in ('mobile', 'desktop'))
);
create index if not exists activity_target_idx on activity (target_type, target_id, at);
create index if not exists activity_at_idx on activity (at);
create index if not exists activity_action_idx on activity (action, at);
alter table activity enable row level security;
revoke all on activity from anon;
grant select on activity to authenticated;  -- the policy below still limits it to staff
drop policy if exists "staff read activity" on activity;
create policy "staff read activity" on activity for select using (has_role(array['advisor','admin']));
-- No insert, update or delete policies: rows only come from track() and the triggers below.

-- What the website itself records (everything else is recorded by the database when it happens)
create or replace function track(p_action text, p_type text, p_id uuid, p_source text default null,
                                 p_referrer text default null, p_device text default null, p_visitor text default null)
returns void language plpgsql security definer set search_path = public as $$
declare who uuid := auth.uid(); vis text := left(p_visitor, 40); since interval;
begin
  if p_action not in ('view', 'impression', 'ticket_click', 'share', 'directions') then return; end if;
  if p_type not in ('event', 'trip', 'host', 'organizer', 'post') or p_id is null then return; end if;
  if who is null and (vis is null or length(vis) < 8) then return; end if;
  -- the same person viewing again within 30 minutes (or seeing a card again the same day) counts once
  since := case p_action when 'impression' then interval '1 day' when 'view' then interval '30 minutes' else interval '10 seconds' end;
  if exists (select 1 from activity a where a.target_type = p_type and a.target_id = p_id and a.action = p_action
             and a.at > now() - since and ((who is not null and a.user_id = who) or (who is null and a.visitor = vis))) then
    return;
  end if;
  -- a simple brake on scripts: at most 600 rows an hour per person or browser
  if (select count(*) from activity a where a.at > now() - interval '1 hour'
      and ((who is not null and a.user_id = who) or (who is null and a.visitor = vis))) >= 600 then
    return;
  end if;
  insert into activity (user_id, visitor, action, target_type, target_id, source, referrer, device)
  values (who, vis, p_action, p_type, p_id, left(p_source, 30), left(lower(p_referrer), 60),
          case when p_device in ('mobile', 'desktop') then p_device end);
end $$;
grant execute on function track(text, text, uuid, text, text, text, text) to anon, authenticated;

-- Cards seen in a list, sent in one go: [{ "type": "event", "id": "..." }, ...]
create or replace function track_seen(p_items jsonb, p_source text default null, p_device text default null, p_visitor text default null)
returns void language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) limit 40 loop
    begin
      perform track('impression', it->>'type', (it->>'id')::uuid, p_source, null, p_device, p_visitor);
    exception when others then null;
    end;
  end loop;
end $$;
grant execute on function track_seen(jsonb, text, text, text) to anon, authenticated;

-- The database records likes, saves, going, joins, cancels, follows, host claims and "company" requests itself
create or replace function log_reaction() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into activity (user_id, action, target_type, target_id) values (new.user_id, new.kind, 'event', new.event_id);
  else
    insert into activity (user_id, action, target_type, target_id)
    values (old.user_id, case old.kind when 'like' then 'unlike' when 'save' then 'unsave' else 'not_going' end, 'event', old.event_id);
  end if;
  return null;
end $$;
drop trigger if exists log_reaction on event_reactions;
create trigger log_reaction after insert or delete on event_reactions for each row execute function log_reaction();

create or replace function log_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare t_type text; t_id uuid;
begin
  t_type := case when new.trip_id is not null then 'trip' when new.event_id is not null then 'event' else 'host' end;
  t_id := coalesce(new.trip_id, new.event_id, new.host_id);
  if t_id is null then return null; end if;
  if tg_op = 'INSERT' and new.status in ('going', 'requested', 'confirmed', 'paid', 'pending') then
    insert into activity (user_id, action, target_type, target_id, source)
    values (new.user_id, case when new.kind = 'go_together' then 'join_group' else 'join' end, t_type, t_id, new.kind);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'cancelled' then
      insert into activity (user_id, action, target_type, target_id, source) values (new.user_id, 'cancel', t_type, t_id, new.kind);
    elsif new.status = 'paid' then
      insert into activity (user_id, action, target_type, target_id, source) values (new.user_id, 'paid', t_type, t_id, new.kind);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists log_booking on bookings;
create trigger log_booking after insert or update of status on bookings for each row execute function log_booking();

create or replace function log_follow() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into activity (user_id, action, target_type, target_id) values (new.follower_id, 'follow', 'member', new.followee_id);
  else
    insert into activity (user_id, action, target_type, target_id) values (old.follower_id, 'unfollow', 'member', old.followee_id);
  end if;
  return null;
end $$;
drop trigger if exists log_follow on follows;
create trigger log_follow after insert or delete on follows for each row execute function log_follow();

create or replace function log_claim() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'go_together' then
    insert into activity (user_id, action, target_type, target_id, source)
    select h.user_id, 'claim', 'event', new.event_id, new.host_id::text from hosts h where h.id = new.host_id;
  end if;
  return null;
end $$;
drop trigger if exists log_claim on event_hosts;
create trigger log_claim after insert on event_hosts for each row execute function log_claim();

create or replace function log_interest() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into activity (user_id, action, target_type, target_id) values (new.user_id, 'company', 'event', new.event_id);
  return null;
end $$;
drop trigger if exists log_interest on event_interest;
create trigger log_interest after insert on event_interest for each row execute function log_interest();

-- ============ 4. HOST AND ORGANIZER TOOLS ============
-- Nobody joins their own event
create or replace function join_event(p_event uuid, p_people integer default 1, p_token text default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare e events; p profiles; bid uuid; st text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into e from events where id = p_event and status = 'approved'
    and (visibility = 'public' or link_token = p_token);
  if not found then raise exception 'This event is not open.'; end if;
  if owns_event(e) or e.created_by = auth.uid() then raise exception 'This is your own event.'; end if;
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

-- Hosts and organizers see the full name of people who booked with them (never phone or email)
create or replace view host_bookings as
  select b.id, b.kind, b.status, b.seats, b.starts_at, b.rate_unit, b.hours, b.created_at,
         coalesce(t.title, e.title, 'Book me'::text) as title,
         coalesce(t.starts_at, e.starts_at, b.starts_at) as happens_at,
         split_part(coalesce(p.full_name, b.name, ''::text), ' '::text, 1) as first_name,
         b.event_id,
         coalesce(nullif(trim(p.full_name), ''), b.name) as full_name,
         b.trip_id, b.event_host_id, b.user_id
  from bookings b
  left join trips t on t.id = b.trip_id
  left join events e on e.id = b.event_id
  left join profiles p on p.id = b.user_id
  where b.status = any (array['requested', 'confirmed', 'going', 'paid', 'refunded'])
    and (exists (select 1 from hosts h where h.user_id = auth.uid() and (h.id = t.host_id or h.id = e.host_id or h.id = b.host_id))
         or e.created_by = auth.uid());
grant select on host_bookings to authenticated;

create or replace view organizer_bookings as
  select b.id, b.status, b.seats, b.created_at, e.id as event_id, e.title, e.starts_at,
         split_part(coalesce(p.full_name, b.name, ''::text), ' '::text, 1) as first_name,
         coalesce(nullif(trim(p.full_name), ''), b.name) as full_name, b.user_id
  from bookings b
  join events e on e.id = b.event_id
  join organizers o on o.id = e.organizer_id
  left join profiles p on p.id = b.user_id
  where o.owner_id = auth.uid() and b.status = any (array['requested', 'confirmed', 'going', 'paid', 'refunded']);
grant select on organizer_bookings to authenticated;

-- A host or organizer takes someone off their list (not once they've paid: the team handles refunds)
create or replace function remove_joiner(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings; ok boolean;
begin
  select * into b from bookings where id = p_booking;
  if not found then raise exception 'Booking not found.'; end if;
  ok := exists (select 1 from hosts h where h.user_id = auth.uid() and h.id = b.host_id)
     or exists (select 1 from events e where e.id = b.event_id and b.kind = 'event' and owns_event(e))
     or exists (select 1 from trips t join hosts h on h.id = t.host_id where t.id = b.trip_id and h.user_id = auth.uid());
  if not ok then raise exception 'This person didn’t book with you.'; end if;
  if b.status = 'paid' then raise exception 'They’ve paid. Ask the ZaNiheza team to cancel and refund.'; end if;
  if b.status not in ('going', 'requested', 'confirmed', 'pending') then return; end if;
  update bookings set status = 'cancelled', note = left(concat_ws(' · ', note, 'Removed by the host'), 500) where id = p_booking;
end $$;
grant execute on function remove_joiner(uuid) to authenticated;

-- Delete your own event once it's cancelled (or never went live). Paid bookings stay with the team.
create or replace function delete_my_event(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e events;
begin
  select * into e from events where id = p_event;
  if not found then return; end if;
  if not owns_event(e) then raise exception 'You can only delete your own events.'; end if;
  if e.status not in ('cancelled', 'draft', 'pending', 'rejected') then raise exception 'Cancel the event first, then delete it.'; end if;
  if exists (select 1 from bookings where event_id = p_event and status in ('paid', 'confirmed', 'refunded')) then
    raise exception 'This event has paid or confirmed bookings. Ask the ZaNiheza team to remove it.';
  end if;
  delete from bookings where event_id = p_event;
  delete from posts where event_id = p_event;
  delete from events where id = p_event;
end $$;
grant execute on function delete_my_event(uuid) to authenticated;

-- Delete your own Trip while it isn't live (pending, draft or not approved)
create or replace function delete_my_trip(p_trip uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t trips;
begin
  select * into t from trips where id = p_trip;
  if not found then return; end if;
  if t.submitted_by is distinct from auth.uid() and not exists (select 1 from hosts h where h.id = t.host_id and h.user_id = auth.uid()) then
    raise exception 'You can only delete your own Trips.';
  end if;
  if t.status not in ('pending', 'draft', 'rejected') then raise exception 'This Trip is live. Ask the ZaNiheza team to cancel it.'; end if;
  if exists (select 1 from bookings where trip_id = p_trip) then raise exception 'This Trip has bookings. Ask the ZaNiheza team.'; end if;
  delete from posts where trip_id = p_trip;
  delete from trip_private where trip_id = p_trip;
  delete from trips where id = p_trip;
end $$;
grant execute on function delete_my_trip(uuid) to authenticated;

-- ============ 5. ANALYTICS ============
-- Totals for a set of things over the last p_days days. Internal: only the functions below call it.
create or replace function stats_for(p_type text, p_ids uuid[], p_days int)
returns jsonb language sql stable security definer set search_path = public as $$
  with a as (
    select * from activity where target_type = p_type and target_id = any(p_ids) and at > now() - make_interval(days => p_days)
  )
  select jsonb_build_object(
    'impressions', (select count(*) from a where action = 'impression'),
    'views', (select count(*) from a where action = 'view'),
    'visitors', (select count(distinct coalesce(user_id::text, visitor)) from a where action = 'view'),
    'likes', (select count(*) from a where action = 'like'),
    'saves', (select count(*) from a where action = 'save'),
    'going', (select count(*) from a where action = 'going'),
    'ticket_clicks', (select count(*) from a where action = 'ticket_click'),
    'shares', (select count(*) from a where action = 'share'),
    'joins', (select count(*) from a where action in ('join', 'join_group')),
    'cancels', (select count(*) from a where action = 'cancel'),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'views', coalesce(v.n, 0), 'actions', coalesce(v.k, 0)) order by d), '[]'::jsonb)
              from generate_series((now() at time zone 'Africa/Kigali')::date - (p_days - 1), (now() at time zone 'Africa/Kigali')::date, interval '1 day') d
              left join (select (at at time zone 'Africa/Kigali')::date as day,
                                count(*) filter (where action = 'view') as n,
                                count(*) filter (where action in ('like', 'save', 'going', 'join', 'join_group', 'ticket_click', 'share')) as k
                         from a group by 1) v on v.day = d::date),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', s, 'views', n) order by n desc), '[]'::jsonb)
                from (select coalesce(referrer, source, 'direct') as s, count(*) as n from a where action = 'view' group by 1 order by 2 desc limit 8) x),
    'devices', (select coalesce(jsonb_object_agg(device, n), '{}'::jsonb) from (select device, count(*) as n from a where action = 'view' and device is not null group by 1) x)
  )
$$;
revoke all on function stats_for(text, uuid[], int) from public, anon, authenticated;

-- Who looked, in groups of at least 3 people so nobody can be picked out: home country and interests
create or replace function audience_for(p_type text, p_ids uuid[], p_days int)
returns jsonb language sql stable security definer set search_path = public as $$
  with people as (
    select distinct a.user_id from activity a
    where a.target_type = p_type and a.target_id = any(p_ids) and a.user_id is not null
      and a.at > now() - make_interval(days => p_days)
  )
  select jsonb_build_object(
    'people', (select count(*) from people),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('name', c, 'people', n) order by n desc), '[]'::jsonb)
                  from (select coalesce(nullif(p.country, ''), 'Not given') as c, count(*) as n from people x join profiles p on p.id = x.user_id group by 1 having count(*) >= 3 order by 2 desc limit 8) y),
    'interests', (select coalesce(jsonb_agg(jsonb_build_object('name', i, 'people', n) order by n desc), '[]'::jsonb)
                  from (select i, count(*) as n from people x join profiles p on p.id = x.user_id, unnest(coalesce(p.interests, '{}')) i group by 1 having count(*) >= 3 order by 2 desc limit 8) y),
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('hour', h, 'views', n) order by h), '[]'::jsonb)
              from (select extract(hour from at at time zone 'Africa/Kigali')::int as h, count(*) as n from activity
                    where target_type = p_type and target_id = any(p_ids) and action = 'view' and at > now() - make_interval(days => p_days) group by 1) y)
  )
$$;
revoke all on function audience_for(text, uuid[], int) from public, anon, authenticated;

-- Organizer dashboard: every event, sales, and (on the higher plan) the audience
create or replace function organizer_analytics(p_days int default 30, p_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o organizers; ids uuid[]; days int := least(greatest(coalesce(p_days, 30), 1), 365); res jsonb;
begin
  select * into o from organizers where (p_org is null and owner_id = auth.uid()) or (p_org is not null and id = p_org) limit 1;
  if not found or not (o.owner_id = auth.uid() or has_role(array['advisor','admin'])) then raise exception 'Not your venue.'; end if;
  select coalesce(array_agg(id), '{}') into ids from events where organizer_id = o.id;
  res := stats_for('event', ids, days) || jsonb_build_object(
    'plan', o.plan,
    'events', (select coalesce(jsonb_agg(x order by x->>'starts_at' desc), '[]'::jsonb) from (
      select jsonb_build_object('id', e.id, 'title', e.title, 'slug', e.slug, 'starts_at', e.starts_at, 'status', e.status,
        'price', e.price, 'currency', e.currency, 'capacity', e.capacity, 'going', e.going_count,
        'views', (select count(*) from activity a where a.target_type = 'event' and a.target_id = e.id and a.action = 'view'),
        'impressions', (select count(*) from activity a where a.target_type = 'event' and a.target_id = e.id and a.action = 'impression'),
        'likes', coalesce(c.likes, 0), 'saves', coalesce(c.saves, 0),
        'paid_seats', (select coalesce(sum(seats), 0) from bookings b where b.event_id = e.id and b.status = 'paid'),
        'requests', (select coalesce(sum(seats), 0) from bookings b where b.event_id = e.id and b.status in ('requested', 'confirmed')),
        'revenue', (select coalesce(sum(amount_total), 0) from bookings b where b.event_id = e.id and b.status = 'paid')) as x
      from events e left join event_reaction_counts c on c.event_id = e.id where e.organizer_id = o.id) q),
    'sales', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'revenue', r, 'seats', s)), '[]'::jsonb)
              from (select b.currency, sum(b.amount_total) as r, sum(b.seats) as s from bookings b join events e on e.id = b.event_id
                    where e.organizer_id = o.id and b.status = 'paid' group by 1) y),
    'free_going', (select coalesce(sum(b.seats), 0) from bookings b join events e on e.id = b.event_id where e.organizer_id = o.id and b.status = 'going'),
    'audience', case when o.plan = 'b' or has_role(array['advisor','admin']) then audience_for('event', ids, days) end
  );
  return res;
end $$;
grant execute on function organizer_analytics(int, uuid) to authenticated;

-- Host dashboard: page views, Trips, events, groups, followers and earnings
create or replace function host_analytics(p_days int default 30, p_host uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare h hosts; ev uuid[]; tr uuid[]; grp uuid[]; days int := least(greatest(coalesce(p_days, 30), 1), 365);
begin
  select * into h from hosts where (p_host is null and user_id = auth.uid()) or (p_host is not null and id = p_host) limit 1;
  if not found or not (h.user_id = auth.uid() or has_role(array['advisor','admin'])) then raise exception 'Not your host page.'; end if;
  select coalesce(array_agg(id), '{}') into ev from events where host_id = h.id;
  select coalesce(array_agg(id), '{}') into tr from trips where host_id = h.id;
  select coalesce(array_agg(event_id), '{}') into grp from event_hosts where host_id = h.id and role = 'go_together';
  return jsonb_build_object(
    'page', stats_for('host', array[h.id], days),
    'trips', stats_for('trip', tr, days),
    'events', stats_for('event', ev || grp, days),   -- their own events and the ones they lead a group to
    'followers', (select count(*) from follows where followee_id = h.user_id),
    'new_followers', (select count(*) from follows where followee_id = h.user_id and created_at > now() - make_interval(days => days)),
    'bookings', (select coalesce(jsonb_object_agg(kind, s), '{}'::jsonb) from (
                   select b.kind, sum(b.seats) as s from bookings b
                   left join trips t on t.id = b.trip_id left join events e on e.id = b.event_id
                   where (t.host_id = h.id or e.host_id = h.id or b.host_id = h.id)
                     and b.status in ('going', 'requested', 'confirmed', 'paid') and b.created_at > now() - make_interval(days => days)
                   group by 1) y),
    'earned', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'amount', a)), '[]'::jsonb) from (
                 select b.currency, sum(coalesce(b.host_fee, b.amount_total)) as a from bookings b
                 left join trips t on t.id = b.trip_id left join events e on e.id = b.event_id
                 where (t.host_id = h.id or e.host_id = h.id or b.host_id = h.id) and b.status = 'paid' group by 1) y),
    'items', (select coalesce(jsonb_agg(x order by x->>'starts_at' desc), '[]'::jsonb) from (
      select jsonb_build_object('type', 'trip', 'id', t.id, 'title', t.title, 'slug', t.slug, 'starts_at', t.starts_at, 'status', t.status,
        'views', (select count(*) from activity a where a.target_type = 'trip' and a.target_id = t.id and a.action = 'view'),
        'booked', t.seats_booked, 'capacity', t.capacity) as x from trips t where t.host_id = h.id
      union all
      select jsonb_build_object('type', 'event', 'id', e.id, 'title', e.title, 'slug', e.slug, 'starts_at', e.starts_at, 'status', e.status,
        'views', (select count(*) from activity a where a.target_type = 'event' and a.target_id = e.id and a.action = 'view'),
        'saves', coalesce(c.saves, 0), 'booked', e.going_count, 'capacity', e.capacity)
      from events e left join event_reaction_counts c on c.event_id = e.id where e.host_id = h.id
      union all
      select jsonb_build_object('type', 'group', 'id', g.id, 'title', e.title, 'slug', e.slug, 'starts_at', e.starts_at, 'status', g.status,
        'views', (select count(*) from activity a where a.target_type = 'event' and a.target_id = e.id and a.action = 'view'),
        'booked', (select coalesce(sum(seats), 0) from bookings b where b.event_host_id = g.id and b.status in ('going', 'requested', 'confirmed', 'paid')),
        'capacity', g.max_group)
      from event_hosts g join events e on e.id = g.event_id where g.host_id = h.id and g.role = 'go_together' and e.host_id is distinct from h.id) q)
  );
end $$;
grant execute on function host_analytics(int, uuid) to authenticated;

-- Admin: the whole platform
create or replace function admin_analytics(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare days int := least(greatest(coalesce(p_days, 30), 1), 365); since timestamptz;
begin
  if not has_role(array['advisor','admin']) then raise exception 'Staff only.'; end if;
  since := now() - make_interval(days => days);
  return jsonb_build_object(
    'members', (select count(*) from profiles where archived_at is null),
    'new_members', (select count(*) from profiles where created_at > since),
    'hosts', (select count(*) from hosts where status = 'approved'),
    'organizers', (select count(*) from organizers where status = 'approved'),
    'active_members', (select count(distinct user_id) from activity where at > since and user_id is not null),
    'visitors', (select count(distinct coalesce(user_id::text, visitor)) from activity where at > since and action = 'view'),
    'views', (select count(*) from activity where at > since and action = 'view'),
    'actions', (select coalesce(jsonb_object_agg(action, n), '{}'::jsonb) from (select action, count(*) as n from activity where at > since group by 1) x),
    'bookings', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, sum(seats) as n from bookings where created_at > since and status in ('going', 'requested', 'confirmed', 'paid') group by 1) x),
    'revenue', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'amount', a)), '[]'::jsonb) from (select currency, sum(amount_total) as a from bookings where status = 'paid' and coalesce(paid_at, created_at) > since group by 1) x),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'views', coalesce(v.n, 0), 'members', coalesce(m.n, 0), 'bookings', coalesce(b.n, 0)) order by d), '[]'::jsonb)
              from generate_series((now() at time zone 'Africa/Kigali')::date - (days - 1), (now() at time zone 'Africa/Kigali')::date, interval '1 day') d
              left join (select (at at time zone 'Africa/Kigali')::date as day, count(*) as n from activity where at > since and action = 'view' group by 1) v on v.day = d::date
              left join (select (created_at at time zone 'Africa/Kigali')::date as day, count(*) as n from profiles where created_at > since group by 1) m on m.day = d::date
              left join (select (created_at at time zone 'Africa/Kigali')::date as day, count(*) as n from bookings where created_at > since and status <> 'cancelled' group by 1) b on b.day = d::date),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', s, 'views', n) order by n desc), '[]'::jsonb)
                from (select coalesce(referrer, source, 'direct') as s, count(*) as n from activity where at > since and action = 'view' group by 1 order by 2 desc limit 10) x),
    'top_events', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select jsonb_build_object('id', e.id, 'title', e.title, 'slug', e.slug, 'starts_at', e.starts_at, 'runner', coalesce(e.runner_name, o.name, h.name, 'ZaNiheza'),
        'shared', e.runner_type = 'outside',
        'views', count(*) filter (where a.action = 'view'), 'likes', count(*) filter (where a.action = 'like'),
        'saves', count(*) filter (where a.action = 'save'), 'going', count(*) filter (where a.action = 'going'),
        'joins', count(*) filter (where a.action in ('join', 'join_group')), 'claims', count(*) filter (where a.action = 'claim')) as x
      from activity a join events e on e.id = a.target_id
      left join organizers o on o.id = e.organizer_id left join hosts h on h.id = e.host_id
      where a.target_type = 'event' and a.at > since
      group by e.id, o.name, h.name
      order by count(*) filter (where a.action in ('like', 'save', 'going', 'join', 'join_group', 'company')) * 3 + count(*) filter (where a.action = 'view') desc
      limit 12) q),
    'top_runners', (select coalesce(jsonb_agg(jsonb_build_object('name', r, 'events', ne, 'interest', n) order by n desc), '[]'::jsonb) from (
      select coalesce(e.runner_name, o.name, h.name, 'ZaNiheza') as r, count(distinct e.id) as ne, count(*) as n
      from activity a join events e on e.id = a.target_id
      left join organizers o on o.id = e.organizer_id left join hosts h on h.id = e.host_id
      where a.target_type = 'event' and a.at > since and a.action in ('like', 'save', 'going', 'join', 'join_group', 'company')
      group by 1 order by 3 desc limit 10) x),
    'claimed', (select coalesce(jsonb_agg(jsonb_build_object('event', e.title, 'slug', e.slug, 'host', h.name, 'price', g.price, 'currency', g.currency,
                  'booked', (select coalesce(sum(seats), 0) from bookings b where b.event_host_id = g.id and b.status in ('going', 'requested', 'confirmed', 'paid')), 'max', g.max_group)
                  order by e.starts_at desc), '[]'::jsonb)
                from event_hosts g join events e on e.id = g.event_id join hosts h on h.id = g.host_id
                where g.role = 'go_together' and g.status <> 'cancelled' and e.starts_at > now() - interval '1 day'),
    'audience', audience_for('event', (select coalesce(array_agg(id), '{}') from events), days)
  );
end $$;
grant execute on function admin_analytics(int) to authenticated;
