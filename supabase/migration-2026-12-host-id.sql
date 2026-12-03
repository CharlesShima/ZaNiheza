-- ZaNiheza: online host verification with ID. No calls or coffee needed.
-- Steps: 1 Application sent, 2 Profile complete (photo + about), 3 Safety pledge, 4 ID checked by ZaNiheza.
-- When the team approves the ID and steps 1-3 are done, the host is verified automatically
-- (public page, Verified badge, Trips open).
-- ID photos go to a PRIVATE storage folder only the host and the ZaNiheza team can open,
-- and the admin screen deletes them after the decision (we keep only "ID checked", the date and who checked).
-- Run ONCE in Supabase > SQL Editor, after migration-2026-12-feed-groups.sql. Safe to run again.

-- ============ 1. NEW COLUMNS ============
alter table hosts
  add column if not exists vet_profile boolean not null default false,
  add column if not exists id_type text,
  add column if not exists id_front_path text,
  add column if not exists id_selfie_path text,
  add column if not exists id_status text not null default 'none',
  add column if not exists id_submitted_at timestamptz,
  add column if not exists id_reviewed_at timestamptz,
  add column if not exists id_reviewed_by uuid references profiles on delete set null,
  add column if not exists id_note text,
  add column if not exists safety_pledge_at timestamptz;
alter table hosts drop constraint if exists hosts_id_status_check;
alter table hosts add constraint hosts_id_status_check check (id_status in ('none', 'submitted', 'approved', 'rejected'));
alter table hosts drop constraint if exists hosts_id_type_check;
alter table hosts add constraint hosts_id_type_check check (id_type is null or id_type in ('national_id', 'passport', 'driving_licence'));

-- ============ 2. PRIVATE STORAGE FOR ID PHOTOS: host-ids/<host's user id>/... ============
insert into storage.buckets (id, name, public) values ('host-ids', 'host-ids', false) on conflict (id) do update set public = false;
drop policy if exists "hosts upload own id" on storage.objects;
create policy "hosts upload own id" on storage.objects for insert to authenticated
  with check (bucket_id = 'host-ids' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "host or team reads id" on storage.objects;
create policy "host or team reads id" on storage.objects for select to authenticated
  using (bucket_id = 'host-ids' and ((storage.foldername(name))[1] = auth.uid()::text or has_role(array['advisor','admin'])));
drop policy if exists "host or team deletes id" on storage.objects;
create policy "host or team deletes id" on storage.objects for delete to authenticated
  using (bucket_id = 'host-ids' and ((storage.foldername(name))[1] = auth.uid()::text or has_role(array['advisor','admin'])));

-- ============ 3. WHO CAN CHANGE WHAT (runs after protect_host_status: triggers run in name order) ============
create or replace function zz_host_verification() returns trigger
language plpgsql security definer set search_path = public as $$
declare staff boolean := auth.uid() is null or has_role(array['advisor','admin']);
begin
  -- Step 2 is worked out, never ticked: a photo and a few lines about you
  new.vet_profile := coalesce(new.photo_url, '') <> '' and char_length(coalesce(new.bio, '')) >= 20;

  if tg_op = 'UPDATE' and not staff then
    -- Hosts can agree to the safety pledge (once), and send their ID for checking. Nothing else.
    new.safety_pledge_at := coalesce(old.safety_pledge_at, case when new.safety_pledge_at is not null then now() end);
    new.id_reviewed_at := old.id_reviewed_at; new.id_reviewed_by := old.id_reviewed_by; new.id_note := old.id_note;
    -- ID photos must sit in the host's own private folder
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
  end if;
  new.vet_id := new.id_status = 'approved';

  -- ID approved + steps 1-3 done = verified, automatically (pending applicants only; never revives paused or rejected hosts)
  if new.vet_id and new.vet_application and new.vet_profile and new.vet_safety and new.status = 'pending' then
    new.status := 'approved';
  end if;
  return new;
end $$;
drop trigger if exists zz_host_verification on hosts;
create trigger zz_host_verification before insert or update on hosts for each row execute function zz_host_verification();

-- ============ 4. APPROVAL NEEDS THE 4 ONLINE STEPS (replaces the old 5-step rule with call and co-host) ============
create or replace function require_full_vetting() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved'
     and (tg_op = 'INSERT' or old.status is distinct from 'approved')
     and not (coalesce(new.vet_application, false) and coalesce(new.vet_profile, false)
              and coalesce(new.vet_safety, false) and coalesce(new.vet_id, false)) then
    raise exception 'This host can’t be verified yet: they need a complete profile, the safety pledge and an approved ID.';
  end if;
  return new;
end $$;
drop trigger if exists require_full_vetting on hosts;
-- named so it runs after zz_host_verification has worked out the steps
drop trigger if exists zzz_require_full_vetting on hosts;
create trigger zzz_require_full_vetting before insert or update on hosts for each row execute function require_full_vetting();

-- Work out "profile complete" for everyone already applied
update hosts set vet_profile = coalesce(photo_url, '') <> '' and char_length(coalesce(bio, '')) >= 20;

-- FAQ wording
update faqs set question = 'Are hosts verified?',
  answer = 'Yes. Every host completes their profile, agrees to our safety pledge and sends their ID, which the ZaNiheza team checks before their page goes live and they can host Trips.'
  where question ilike 'Are hosts vetted%';

-- ============ CHECK ============
select 'ID columns' as item, exists (select 1 from information_schema.columns where table_name = 'hosts' and column_name = 'id_status') as ok
union all select 'private ID folder', exists (select 1 from storage.buckets where id = 'host-ids' and not public);

-- Hosts who are live today without an approved ID (they keep their page until you decide):
select name, town, id_status from hosts where status = 'approved' and id_status <> 'approved' order by name;

-- OPTIONAL: hide them until they upload their ID (their dashboard shows the steps):
-- update hosts set status = 'pending' where status = 'approved' and id_status <> 'approved';
