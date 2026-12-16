-- ZaNiheza host revenue stats + private payout details.
-- DO NOT RUN without Charles approval. Frontend degrades gracefully until then.
-- Idempotent: safe to run again.
--
-- 1. host_analytics gains revenue_daily, revenue_by_type (trip/event/
--    host_time/go_together), pending_revenue and pending_bookings, all
--    scoped to the selected period and to the caller's own host record
--    (staff may view another host, as before). Amounts use host_fee when
--    set, else amount_total; currencies are never merged.
-- 2. host_payout_info is PRIVATE: owner read/write, staff read, no public
--    read, never columns on public-readable hosts. Payout finalizes once
--    Flutterwave is active; details verified before first cash out.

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
    'revenue_daily', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'currency', currency, 'amount', a, 'seats', s, 'bookings', n) order by day), '[]'::jsonb) from (
                 select (coalesce(b.paid_at, b.created_at) at time zone 'Africa/Kigali')::date as day, b.currency,
                        sum(coalesce(b.host_fee, b.amount_total)) as a, sum(b.seats) as s, count(*) as n
                   from bookings b
                   left join trips t on t.id = b.trip_id left join events e on e.id = b.event_id
                  where (t.host_id = h.id or e.host_id = h.id or b.host_id = h.id) and b.status = 'paid'
                    and coalesce(b.paid_at, b.created_at) > now() - make_interval(days => days)
                  group by 1, 2) y),
    'revenue_by_type', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'currency', currency, 'amount', a, 'seats', s, 'bookings', n)), '[]'::jsonb) from (
                 select b.kind, b.currency, sum(coalesce(b.host_fee, b.amount_total)) as a, sum(b.seats) as s, count(*) as n
                   from bookings b
                   left join trips t on t.id = b.trip_id left join events e on e.id = b.event_id
                  where (t.host_id = h.id or e.host_id = h.id or b.host_id = h.id) and b.status = 'paid'
                    and coalesce(b.paid_at, b.created_at) > now() - make_interval(days => days)
                  group by 1, 2) y),
    'pending_revenue', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'amount', a)), '[]'::jsonb) from (
                 select b.currency, sum(coalesce(b.host_fee, b.amount_total)) as a from bookings b
                   left join trips t on t.id = b.trip_id left join events e on e.id = b.event_id
                  where (t.host_id = h.id or e.host_id = h.id or b.host_id = h.id)
                    and b.status in ('requested', 'confirmed')
                    and b.created_at > now() - make_interval(days => days)
                  group by 1) y),
    'pending_bookings', (select coalesce(sum(b.seats), 0) from bookings b
                   left join trips t on t.id = b.trip_id left join events e on e.id = b.event_id
                  where (t.host_id = h.id or e.host_id = h.id or b.host_id = h.id)
                    and b.status in ('requested', 'confirmed')
                    and b.created_at > now() - make_interval(days => days)),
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

-- ============ PRIVATE PAYOUT DETAILS ============
create table if not exists public.host_payout_info (
  host_id uuid primary key references public.hosts(id) on delete cascade,
  user_id uuid not null,
  method text not null default 'mobile_money'
    check (method in ('mobile_money', 'bank')),
  account_name text,
  mobile_number text,
  bank_name text,
  account_number text,
  country text,
  currency text not null default 'RWF',
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists host_payout_info_user_id_idx
  on public.host_payout_info (user_id);
comment on table public.host_payout_info is
  'Private host payout details. Owner read/write, staff read. Never public.';
alter table public.host_payout_info enable row level security;
revoke all on public.host_payout_info from anon;
grant select, insert, update, delete on public.host_payout_info to authenticated;
drop policy if exists "owner read payout info" on public.host_payout_info;
create policy "owner read payout info" on public.host_payout_info
  for select using (user_id = auth.uid() or has_role(array['advisor','admin']));
drop policy if exists "owner insert payout info" on public.host_payout_info;
create policy "owner insert payout info" on public.host_payout_info
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.hosts h where h.id = host_id and h.user_id = auth.uid())
  );
drop policy if exists "owner update payout info" on public.host_payout_info;
create policy "owner update payout info" on public.host_payout_info
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.hosts h where h.id = host_id and h.user_id = auth.uid())
  );
drop policy if exists "owner delete payout info" on public.host_payout_info;
create policy "owner delete payout info" on public.host_payout_info
  for delete using (user_id = auth.uid());
-- Reuse the private-table touch trigger when the account/ID migration ran;
-- create it here too so this file stands alone.
create or replace function public.host_private_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists host_payout_info_touch on public.host_payout_info;
create trigger host_payout_info_touch
  before update on public.host_payout_info
  for each row execute function public.host_private_touch();
