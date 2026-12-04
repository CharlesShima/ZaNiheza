-- ZaNiheza: Go together. A verified host leads a small group to an event (theirs, a venue's, a partner's,
-- or one someone else runs, like CarFree Day). Free hangout, or paid for the host's time. Booked on ZaNiheza.
-- ZaNiheza never sells an outside organizer's ticket: only the host's time.
-- Also: "I'd like company" on events with no group yet, featured events, venues sell on ZaNiheza (no outside ticket links).
-- Run ONCE in Supabase > SQL Editor, after migration-2026-12-admin-fixes.sql. Safe to run again.

-- ============ 1. GROUPS: a host's offer to take travelers to an event ============
alter table event_hosts
  add column if not exists price numeric not null default 0,
  add column if not exists currency text not null default 'RWF',
  add column if not exists note text;
alter table event_hosts drop constraint if exists event_hosts_status_check;
alter table event_hosts add constraint event_hosts_status_check check (status in ('pending', 'active', 'cancelled'));
alter table event_hosts drop constraint if exists event_hosts_price_check;
alter table event_hosts add constraint event_hosts_price_check check (price >= 0);
update event_hosts set max_group = 6 where role = 'go_together' and max_group is null;

-- Verified hosts offer groups themselves. Free groups go live at once; paid ones wait for the team (like Book-me rates).
create or replace function event_hosts_rules() returns trigger
language plpgsql security definer set search_path = public as $$
declare staff boolean := auth.uid() is null or has_role(array['advisor','admin']);
begin
  if not staff then
    if not exists (select 1 from hosts where id = new.host_id and user_id = auth.uid() and status = 'approved') then
      raise exception 'Only verified hosts can take travelers to events.';
    end if;
    new.role := 'go_together';
    if tg_op = 'INSERT' or new.price is distinct from old.price then
      new.status := case when new.status = 'cancelled' then 'cancelled' when new.price > 0 then 'pending' else 'active' end;
    elsif new.status = 'active' and old.status = 'pending' then
      new.status := 'pending';   -- only the team approves a paid group
    end if;
  end if;
  if new.role = 'go_together' and new.max_group is null then new.max_group := 6; end if;
  return new;
end $$;
drop trigger if exists event_hosts_rules on event_hosts;
create trigger event_hosts_rules before insert or update on event_hosts for each row execute function event_hosts_rules();

drop policy if exists "read event hosts" on event_hosts;
create policy "read event hosts" on event_hosts for select
  using ((status = 'active' and exists (select 1 from events e where e.id = event_id))
         or exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid())
         or has_role(array['advisor','admin']));
drop policy if exists "hosts offer groups" on event_hosts;
create policy "hosts offer groups" on event_hosts for insert
  with check (exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid() and h.status = 'approved'));
drop policy if exists "hosts edit own groups" on event_hosts;
create policy "hosts edit own groups" on event_hosts for update
  using (exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid()))
  with check (exists (select 1 from hosts h where h.id = host_id and h.user_id = auth.uid()));
grant select on event_hosts to anon, authenticated;
grant insert, update on event_hosts to authenticated;

-- ============ 2. JOINING A GROUP ============
alter table bookings drop constraint if exists bookings_kind_check;
alter table bookings add constraint bookings_kind_check check (kind in ('trip', 'event', 'host_time', 'go_together'));
alter table bookings drop constraint if exists bookings_target_check;
alter table bookings add constraint bookings_target_check check (
  (kind = 'trip' and trip_id is not null) or
  (kind = 'event' and event_id is not null) or
  (kind = 'host_time' and host_id is not null) or
  (kind = 'go_together' and event_host_id is not null and event_id is not null and host_id is not null)
) not valid;

-- Places taken in each group (counts only, never who)
create or replace view event_group_counts as
  select g.id as event_host_id, coalesce(sum(b.seats) filter (where b.status in ('going', 'requested', 'confirmed', 'paid')), 0)::int as taken
  from event_hosts g left join bookings b on b.event_host_id = g.id and b.kind = 'go_together'
  group by g.id;
grant select on event_group_counts to anon, authenticated;

create or replace function join_group(p_group uuid, p_people int default 1, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare g event_hosts; e events; p profiles; bid uuid; n_taken int;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into g from event_hosts where id = p_group and status = 'active' and role = 'go_together';
  if not found then raise exception 'This group isn’t open.'; end if;
  select * into e from events where id = g.event_id and status = 'approved';
  if not found or e.starts_at < now() then raise exception 'This event isn’t open any more.'; end if;
  if exists (select 1 from hosts where id = g.host_id and user_id = auth.uid()) then raise exception 'This is your own group.'; end if;
  select id into bid from bookings where event_host_id = g.id and user_id = auth.uid() and status in ('going', 'requested', 'confirmed', 'paid');
  if found then return bid; end if;
  select c.taken into n_taken from event_group_counts c where c.event_host_id = g.id;
  if p_people < 1 or p_people > 6 or coalesce(n_taken, 0) + p_people > g.max_group then raise exception 'Not enough places left in this group.'; end if;
  select * into p from profiles where id = auth.uid();
  insert into bookings (kind, event_id, event_host_id, host_id, user_id, name, email, seats, unit_amount, amount_total, currency, status, note)
  values ('go_together', e.id, g.id, g.host_id, auth.uid(), p.full_name, p.email, p_people, g.price, g.price * p_people, g.currency,
          case when g.price > 0 then 'requested' else 'going' end, left(p_note, 500))
  returning id into bid;
  return bid;
end $$;
revoke execute on function join_group(uuid, int, text) from public, anon;
grant execute on function join_group(uuid, int, text) to authenticated;

-- A stopped group cancels its unpaid places (paid ones stay for the team to refund)
create or replace function event_hosts_cancel_bookings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update bookings set status = 'cancelled' where event_host_id = new.id and status in ('going', 'requested', 'confirmed');
  end if;
  return new;
end $$;
drop trigger if exists event_hosts_cancel_bookings on event_hosts;
create trigger event_hosts_cancel_bookings after update of status on event_hosts for each row execute function event_hosts_cancel_bookings();

-- ============ 3. "I'D LIKE COMPANY": tells hosts there's demand for a group ============
create table if not exists event_interest (
  event_id uuid not null references events on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table event_interest enable row level security;
drop policy if exists "see own interest" on event_interest;
create policy "see own interest" on event_interest for select using (user_id = auth.uid() or has_role(array['advisor','admin']));
drop policy if exists "add own interest" on event_interest;
create policy "add own interest" on event_interest for insert with check (user_id = auth.uid());
drop policy if exists "remove own interest" on event_interest;
create policy "remove own interest" on event_interest for delete using (user_id = auth.uid());
grant select, insert, delete on event_interest to authenticated;
create or replace view event_interest_counts as
  select event_id, count(*)::int as people from event_interest group by event_id;
grant select on event_interest_counts to anon, authenticated;

-- ============ 4. FEATURED EVENTS (top of What's on) and venues selling on ZaNiheza ============
alter table events add column if not exists is_featured boolean not null default false;

-- Only events someone else runs may carry their own ticket link (their ticket is separate from the host's group).
-- Host, venue and partner events sell on ZaNiheza.
create or replace function events_runner_rules() returns trigger
language plpgsql as $$
begin
  if new.runner_type = 'outside' then
    if coalesce(btrim(new.runner_name), '') = '' then raise exception 'Add who runs this event, e.g. City of Kigali.'; end if;
    new.price := 0;          -- ZaNiheza never sells an outside organizer's ticket
    new.capacity := null;
    new.partner_id := null;
    if new.checked_on is null then new.checked_on := current_date; end if;
  elsif new.runner_type = 'partner' then
    if new.partner_id is null then raise exception 'Choose the partner who runs this event.'; end if;
    new.runner_name := null; new.ticket_url := null;
  else
    new.runner_name := null; new.partner_id := null; new.ticket_url := null;
  end if;
  if new.ticket_url is not null and new.ticket_url !~* '^https?://' then new.ticket_url := 'https://' || new.ticket_url; end if;
  return new;
end $$;
update events set ticket_url = null where runner_type <> 'outside' and ticket_url is not null;

-- ============ 5. HOSTS SEE WHO JOINED THEIR GROUPS (first names only) ============
-- host_bookings already includes bookings with host_id = the host; group bookings carry host_id.

-- ============ CHECK ============
select 'group prices' as item, exists (select 1 from information_schema.columns where table_name = 'event_hosts' and column_name = 'price') as ok
union all select 'join_group', exists (select 1 from pg_proc where proname = 'join_group')
union all select 'company requests', to_regclass('public.event_interest') is not null
union all select 'featured events', exists (select 1 from information_schema.columns where table_name = 'events' and column_name = 'is_featured');
