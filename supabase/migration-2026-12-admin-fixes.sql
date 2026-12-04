-- ZaNiheza: December fix list. Phone numbers, duplicate host check, manual ID approval, host merge,
-- traveler admin (stats, archive, delete), events (who runs it, partners, meeting point), FAQ wording.
-- Run ONCE in Supabase > SQL Editor, after migration-2026-12-featured-hosts.sql. Safe to run again.

-- ============ 1. PHONE (WhatsApp): private, one format, one account per number ============
alter table profiles
  add column if not exists phone text,
  add column if not exists admin_note text,
  add column if not exists archived_at timestamptz;

-- "0788 123 456", "+250 788-123-456" and "250788123456" all become +250788123456
create or replace function normalize_phone(raw text) returns text
language plpgsql immutable as $$
declare d text;
begin
  if raw is null or btrim(raw) = '' then return null; end if;
  d := regexp_replace(raw, '[^0-9]', '', 'g');
  if d = '' then return null; end if;
  if left(btrim(raw), 1) = '+' then return '+' || d; end if;
  if left(d, 2) = '00' then return '+' || substr(d, 3); end if;
  if left(d, 3) = '250' and length(d) = 12 then return '+' || d; end if;
  if left(d, 1) = '0' and length(d) = 10 then return '+250' || substr(d, 2); end if;
  if left(d, 1) = '7' and length(d) = 9 then return '+250' || d; end if;
  return '+' || d;
end $$;

create or replace function profiles_phone() returns trigger
language plpgsql as $$
begin
  new.phone := normalize_phone(new.phone);
  if new.phone is not null and length(new.phone) not between 9 and 16 then
    raise exception 'That phone number doesn’t look right. Please include the country code, e.g. +250 788 123 456.';
  end if;
  return new;
end $$;
drop trigger if exists profiles_phone on profiles;
create trigger profiles_phone before insert or update of phone on profiles for each row execute function profiles_phone();
create unique index if not exists profiles_phone_unique on profiles (phone) where phone is not null;

-- Members can't edit the team's note or archive themselves
create or replace function protect_profile_admin_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not has_role(array['advisor','admin']) then
    new.admin_note := old.admin_note;
    new.archived_at := old.archived_at;
  end if;
  return new;
end $$;
drop trigger if exists protect_profile_admin_fields on profiles;
create trigger protect_profile_admin_fields before update on profiles for each row execute function protect_profile_admin_fields();

-- The team (advisors too) can edit traveler records in admin; the sign-in email is not editable there
drop policy if exists "staff update profiles" on profiles;
create policy "staff update profiles" on profiles for update using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));

-- Archived members don't appear in the Community
create or replace view public_members as
  select p.id, p.slug, split_part(coalesce(p.full_name, ''), ' ', 1) as first_name, p.avatar_url, p.home_city, p.country,
         p.languages, p.interests, p.towns, p.travel_style, p.buddy_matching, p.share_trips, p.rwanda_from, p.rwanda_to, p.created_at,
         exists (select 1 from hosts h where h.user_id = p.id and h.status = 'approved') as is_host,
         (select h.slug from hosts h where h.user_id = p.id and h.status = 'approved' limit 1) as host_slug,
         p.gallery, p.featured_photo
  from profiles p
  where p.is_public and p.profile_done and p.archived_at is null;
grant select on public_members to anon, authenticated;

-- Archived members can't book or join anything
create or replace function bookings_block_archived() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null and exists (select 1 from profiles where id = new.user_id and archived_at is not null) then
    raise exception 'This account is paused. Contact muraho@zaniheza.com.';
  end if;
  return new;
end $$;
drop trigger if exists bookings_block_archived on bookings;
create trigger bookings_block_archived before insert on bookings for each row execute function bookings_block_archived();

-- ============ 2. DUPLICATE HOSTS: same person, second account ============
-- One account being both traveler and host is NOT a duplicate (one profile + one host record).
alter table hosts
  add column if not exists photo_hash text,
  add column if not exists possible_duplicate_of uuid references hosts on delete set null;

create or replace function norm_name(n text) returns text
language sql immutable as $$
  select regexp_replace(translate(lower(coalesce(n, '')), 'àáâäãåèéêëìíîïòóôöõùúûüýçñ', 'aaaaaaeeeeiiiiooooouuuuycn'), '[^a-z]', '', 'g');
$$;

create or replace function masked_email(e text) returns text
language sql immutable as $$
  select case when e is null or position('@' in e) = 0 then null
              else left(e, 2) || '•••@' || split_part(e, '@', 2) end;
$$;

create or replace function hosts_duplicate_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare dup hosts; dup_email text;
begin
  if auth.uid() is null or has_role(array['advisor','admin']) then return new; end if;
  -- Same name + same district, or same photo + same name, under a different account = the same person applying twice
  select * into dup from hosts h
   where h.id <> new.id and h.user_id is distinct from new.user_id and h.status <> 'rejected'
     and norm_name(h.name) = norm_name(new.name) and norm_name(h.name) <> ''
     and (coalesce(h.district, h.town, '') = coalesce(new.district, new.town, '') or (new.photo_hash is not null and h.photo_hash = new.photo_hash))
   order by h.created_at limit 1;
  if found then
    select masked_email(email) into dup_email from profiles where id = dup.user_id;
    raise exception 'DUPLICATE_HOST: You already have a host application%. Please sign in with that account to edit it, or contact muraho@zaniheza.com if this isn’t you.',
      coalesce(' with ' || dup_email, '') using errcode = 'P0001';
  end if;
  -- Same photo, different name: let it through but flag it for the team
  if new.photo_hash is not null then
    select id into new.possible_duplicate_of from hosts h
     where h.id <> new.id and h.user_id is distinct from new.user_id and h.photo_hash = new.photo_hash
     order by h.created_at limit 1;
  end if;
  return new;
end $$;
drop trigger if exists hosts_duplicate_check on hosts;
create trigger hosts_duplicate_check before insert on hosts for each row execute function hosts_duplicate_check();

-- Flag the duplicates that already exist (e.g. roche-janviere and roche-janviere-2)
update hosts h set possible_duplicate_of = (
  select o.id from hosts o where o.id <> h.id and o.user_id is distinct from h.user_id and norm_name(o.name) = norm_name(h.name)
    and o.created_at < h.created_at order by o.created_at limit 1)
where h.possible_duplicate_of is null and exists (
  select 1 from hosts o where o.id <> h.id and o.user_id is distinct from h.user_id and norm_name(o.name) = norm_name(h.name) and o.created_at < h.created_at);

-- Admin "Merge": keep the first application, move everything from the second onto it, archive the second
create or replace function admin_merge_hosts(p_keep uuid, p_drop uuid) returns void
language plpgsql security definer set search_path = public as $$
declare drop_user uuid;
begin
  if not has_role(array['admin']) then raise exception 'Only admins can merge hosts.'; end if;
  if p_keep = p_drop then raise exception 'Choose two different hosts.'; end if;
  select user_id into drop_user from hosts where id = p_drop;
  update trips set host_id = p_keep where host_id = p_drop;
  update events set host_id = p_keep where host_id = p_drop;
  update bookings set host_id = p_keep where host_id = p_drop;
  update reviews set host_id = p_keep where host_id = p_drop;
  delete from host_rates where host_id = p_drop and exists (select 1 from host_rates where host_id = p_keep);
  update host_rates set host_id = p_keep where host_id = p_drop;
  update hosts set status = 'rejected', is_featured = false, possible_duplicate_of = p_keep,
    admin_notes = trim(coalesce(admin_notes, '') || E'\nMerged into ' || p_keep::text || ' on ' || to_char(now(), 'YYYY-MM-DD'))
    where id = p_drop;
  if drop_user is not null then update profiles set archived_at = coalesce(archived_at, now()) where id = drop_user; end if;
end $$;
revoke execute on function admin_merge_hosts(uuid, uuid) from public, anon;
grant execute on function admin_merge_hosts(uuid, uuid) to authenticated;

-- ============ 3. HOST APPROVAL: the team can approve once the ID is checked, by either route ============
-- Route A: the host uploads their ID, the team approves it in Admin > ID checks (verified automatically
--          once profile + pledge are done).
-- Route B: the team checked the ID another way (e.g. in person): set "ID check" to approved and status
--          to approved in Admin > Hosts, in one Save.
create or replace function require_full_vetting() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') and not coalesce(new.vet_id, false) then
    raise exception 'Can’t approve % yet: their ID hasn’t been checked. Approve it in Admin > ID checks, or set "ID check" to approved here if you checked it another way.', coalesce(new.name, 'this host');
  end if;
  return new;
end $$;

-- Profile step now also needs a phone number (a host we can't call can't host)
create or replace function host_has_phone(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = uid and phone is not null);
$$;

create or replace function zz_host_verification() returns trigger
language plpgsql security definer set search_path = public as $$
declare staff boolean := auth.uid() is null or has_role(array['advisor','admin']);
begin
  new.vet_profile := coalesce(new.photo_url, '') <> '' and char_length(coalesce(new.bio, '')) >= 20 and host_has_phone(new.user_id);

  if tg_op = 'UPDATE' and not staff then
    new.safety_pledge_at := coalesce(old.safety_pledge_at, case when new.safety_pledge_at is not null then now() end);
    new.id_reviewed_at := old.id_reviewed_at; new.id_reviewed_by := old.id_reviewed_by; new.id_note := old.id_note;
    new.possible_duplicate_of := old.possible_duplicate_of; new.is_featured := old.is_featured;
    if new.id_front_path is not null and new.id_front_path not like auth.uid()::text || '/%' then new.id_front_path := old.id_front_path; end if;
    if new.id_selfie_path is not null and new.id_selfie_path not like auth.uid()::text || '/%' then new.id_selfie_path := old.id_selfie_path; end if;
    if old.id_status = 'approved' then
      new.id_status := 'approved'; new.id_type := old.id_type; new.id_front_path := old.id_front_path; new.id_selfie_path := old.id_selfie_path; new.id_submitted_at := old.id_submitted_at;
    elsif new.id_status = 'submitted' and new.id_front_path like auth.uid()::text || '/%' and new.id_selfie_path like auth.uid()::text || '/%' and new.id_type is not null then
      new.id_submitted_at := case when old.id_status = 'submitted' then old.id_submitted_at else now() end;
    else
      new.id_status := old.id_status; new.id_submitted_at := old.id_submitted_at;
    end if;
  end if;

  new.vet_safety := new.safety_pledge_at is not null or (tg_op = 'UPDATE' and staff and new.vet_safety);
  if tg_op = 'UPDATE' and staff and new.id_status is distinct from old.id_status and new.id_status in ('approved', 'rejected') then
    new.id_reviewed_at := now();
    new.id_reviewed_by := auth.uid();
    if new.id_status = 'approved' and new.id_front_path is null and coalesce(new.id_note, '') = '' then new.id_note := 'Checked by the team another way'; end if;
  end if;
  new.vet_id := new.id_status = 'approved';

  if new.vet_id and new.vet_application and new.vet_profile and new.vet_safety and new.status = 'pending' then
    new.status := 'approved';
  end if;
  return new;
end $$;

-- When a host adds their phone later, recheck their steps
create or replace function profiles_recheck_host() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.phone is distinct from old.phone then update hosts set updated_at = now() where user_id = new.id; end if;
  return new;
end $$;
alter table hosts add column if not exists updated_at timestamptz not null default now();
drop trigger if exists profiles_recheck_host on profiles;
create trigger profiles_recheck_host after update of phone on profiles for each row execute function profiles_recheck_host();

-- Emails and phones next to hosts in admin (team only)
create or replace view admin_host_contacts as
  select h.id as host_id, p.email, p.phone, p.archived_at
  from hosts h left join profiles p on p.id = h.user_id
  where has_role(array['advisor','admin']);
grant select on admin_host_contacts to authenticated;

-- ============ 4. TRAVELERS IN ADMIN: stats, archive, delete ============
create or replace view admin_member_stats as
  select p.id,
    count(b.id) filter (where b.kind = 'trip' and b.status in ('requested', 'confirmed', 'paid'))::int as trips_booked,
    count(b.id) filter (where b.kind = 'trip' and b.status = 'paid' and coalesce(t.ends_at, t.starts_at) < now())::int as trips_attended,
    count(b.id) filter (where b.kind = 'event' and b.status in ('going', 'requested', 'confirmed', 'paid'))::int as events_joined,
    count(b.id) filter (where b.kind = 'host_time')::int as bookme_requests,
    coalesce(sum(b.amount_total) filter (where b.status = 'paid'), 0) as total_spent,
    max(b.created_at) as last_booking_at,
    (select u.last_sign_in_at from auth.users u where u.id = p.id) as last_active_at,
    count(b.id) filter (where b.status in ('paid', 'refunded'))::int as paid_bookings,
    (select h.id from hosts h where h.user_id = p.id limit 1) as host_id,
    (select h.status from hosts h where h.user_id = p.id limit 1) as host_status
  from profiles p
  left join bookings b on b.user_id = p.id
  left join trips t on t.id = b.trip_id
  where has_role(array['advisor','admin'])
  group by p.id;
grant select on admin_member_stats to authenticated;

-- Archive: hidden from the Community, can't book; bookings and history stay. Their host page is paused too.
create or replace function admin_archive_member(p_user uuid, p_archive boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not has_role(array['advisor','admin']) then raise exception 'Only the team can archive members.'; end if;
  update profiles set archived_at = case when p_archive then coalesce(archived_at, now()) else null end where id = p_user;
  if p_archive then update hosts set status = 'paused', is_featured = false where user_id = p_user and status in ('approved', 'pending', 'waitlist'); end if;
end $$;

-- Delete: only accounts with no paid bookings (spam, test accounts). Never leaves orphaned bookings.
create or replace function admin_delete_member(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
declare h uuid;
begin
  if not has_role(array['admin']) then raise exception 'Only admins can delete accounts.'; end if;
  if p_user = auth.uid() then raise exception 'You can’t delete your own account here.'; end if;
  if exists (select 1 from profiles where id = p_user and role <> 'traveler') then raise exception 'This is a team account. Remove them from Team first.'; end if;
  if exists (select 1 from bookings where user_id = p_user and status in ('paid', 'refunded')) then
    raise exception 'This member has paid bookings, so their history must be kept. Archive them instead.';
  end if;
  select id into h from hosts where user_id = p_user;
  if h is not null and (exists (select 1 from trips where host_id = h)
     or exists (select 1 from bookings b join events e on e.id = b.event_id where e.host_id = h)
     or exists (select 1 from bookings where host_id = h)) then
    raise exception 'This member hosts Trips, events or bookings. Merge or archive their host record instead.';
  end if;
  delete from bookings where user_id = p_user;
  if h is not null then delete from hosts where id = h; end if;
  delete from auth.users where id = p_user;   -- removes the profile too
end $$;
revoke execute on function admin_archive_member(uuid, boolean) from public, anon;
revoke execute on function admin_delete_member(uuid) from public, anon;
grant execute on function admin_archive_member(uuid, boolean) to authenticated;
grant execute on function admin_delete_member(uuid) to authenticated;

-- ============ 5. EVENTS: who runs it, partners, meeting point and time ============
create table if not exists partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text,
  website text,
  logo_url text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table partners enable row level security;
drop policy if exists "read active partners" on partners;
create policy "read active partners" on partners for select using (is_active or has_role(array['advisor','admin']));
drop policy if exists "staff manage partners" on partners;
create policy "staff manage partners" on partners for all using (has_role(array['advisor','admin'])) with check (has_role(array['advisor','admin']));
grant select on partners to anon, authenticated;
grant insert, update, delete on partners to authenticated;

alter table events
  add column if not exists runner_type text not null default 'own',
  add column if not exists runner_name text,
  add column if not exists partner_id uuid references partners on delete set null,
  add column if not exists meet_point text,
  add column if not exists meet_at timestamptz,
  add column if not exists ticket_url text,
  add column if not exists checked_on date;
alter table events drop constraint if exists events_runner_check;
alter table events add constraint events_runner_check check (runner_type in ('own', 'outside', 'partner'));

-- An event someone else runs is never a ZaNiheza booking: free headcount only, no seats; their own ticket link if paid
create or replace function events_runner_rules() returns trigger
language plpgsql as $$
begin
  if new.runner_type = 'outside' then
    if coalesce(btrim(new.runner_name), '') = '' then raise exception 'Add who runs this event, e.g. City of Kigali.'; end if;
    new.price := 0;
    new.capacity := null;
    new.partner_id := null;
    if new.checked_on is null then new.checked_on := current_date; end if;
  elsif new.runner_type = 'partner' then
    if new.partner_id is null then raise exception 'Choose the partner who runs this event.'; end if;
    new.runner_name := null;
  else
    new.runner_name := null; new.partner_id := null;
    -- Venues keep their own ticket/registration link; host and ZaNiheza events book through ZaNiheza
    if new.posted_by <> 'organizer' then new.ticket_url := null; end if;
  end if;
  if new.ticket_url is not null and new.ticket_url !~* '^https?://' then new.ticket_url := 'https://' || new.ticket_url; end if;
  return new;
end $$;
drop trigger if exists events_runner_rules on events;
create trigger events_runner_rules before insert or update on events for each row execute function events_runner_rules();

-- The poster of an event (even one ZaNiheza or someone else runs) sees who's in: first names and seats only
create or replace view host_bookings as
  select b.id, b.kind, b.status, b.seats, b.starts_at, b.rate_unit, b.hours, b.created_at,
         coalesce(t.title, e.title, 'Book me') as title,
         coalesce(t.starts_at, e.starts_at, b.starts_at) as happens_at,
         split_part(coalesce(p.full_name, b.name, ''), ' ', 1) as first_name,
         b.event_id
  from bookings b
  left join trips t on t.id = b.trip_id
  left join events e on e.id = b.event_id
  left join profiles p on p.id = b.user_id
  where b.status in ('requested', 'confirmed', 'going', 'paid', 'refunded')
    and (exists (
      select 1 from hosts h where h.user_id = auth.uid()
        and (h.id = t.host_id or h.id = e.host_id or h.id = b.host_id))
      or e.created_by = auth.uid());
grant select on host_bookings to authenticated;

-- ============ 6. FAQ: no Stripe any more ============
update faqs set answer = 'Paid Trips and events show “Request to book” for now: we confirm your place, then send you how to pay (mobile money or card). Free events need no payment.'
  where answer ilike '%stripe%';

-- ============ CHECK ============
select 'phone column' as item, exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'phone') as ok
union all select 'duplicate check', exists (select 1 from pg_trigger where tgname = 'hosts_duplicate_check')
union all select 'event runner', exists (select 1 from information_schema.columns where table_name = 'events' and column_name = 'runner_type')
union all select 'partners', to_regclass('public.partners') is not null;

-- Possible duplicate hosts the team should look at (Admin > Hosts shows a Merge button for these)
select h.name, h.district, h.created_at::date, (select name from hosts o where o.id = h.possible_duplicate_of) as duplicate_of
from hosts h where h.possible_duplicate_of is not null and h.status <> 'rejected';
