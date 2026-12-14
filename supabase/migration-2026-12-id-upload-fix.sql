-- Fix ID upload: ID file alone submits; live selfie is separate step. PDF/image accepted by frontend.
-- ZaNiheza: live selfie check as a host verification step.
-- Order becomes: Profile -> ID photo -> Live selfie check -> Safety Pledge.
-- The check proves a LIVE person was in front of the camera. It does NOT match the
-- face to the ID photo and does NOT check the ID is genuine — that matching is the
-- next layer (Smile ID etc.), so nothing here claims "identity verified".
--
-- Run ONCE in Supabase > SQL Editor. Safe to run again.
-- IMPORTANT: run AFTER migration-2026-12-admin-fixes.sql if that one is still pending.
-- That file redefines zz_host_verification() without the liveness logic, so running it
-- after this file would silently drop the live-check step from verification.
--
-- Until this runs, the site code reads host.vet_liveness as false, so the live check
-- shows as "To do" for every host in verification and nobody can complete it — the
-- step simply waits. Already-approved hosts are NOT affected: the step only gates
-- hosts still in verification (status = 'pending').

alter table hosts
  add column if not exists liveness_at timestamptz,
  add column if not exists vet_liveness boolean not null default false;

-- Needed by the verification trigger below (same definition as in
-- migration-2026-12-admin-fixes.sql, included here so this file stands alone).
create or replace function host_has_phone(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = uid and phone is not null);
$$;

-- zz_host_verification: the admin-fixes version, plus the live check.
-- vet_liveness follows the vet_safety pattern exactly: set from liveness_at, and the
-- team can tick it by hand (e.g. when a host's camera truly can't work) the same way
-- they can tick the pledge. Hosts can set liveness_at once; they can't change or
-- clear it afterwards. Live check joins the auto-approve condition.
create or replace function zz_host_verification() returns trigger
language plpgsql security definer set search_path = public as $$
declare staff boolean := auth.uid() is null or has_role(array['advisor','admin']);
begin
  new.vet_profile := coalesce(new.photo_url, '') <> '' and char_length(coalesce(new.bio, '')) >= 20 and host_has_phone(new.user_id);

  if tg_op = 'UPDATE' and not staff then
    new.safety_pledge_at := coalesce(old.safety_pledge_at, case when new.safety_pledge_at is not null then now() end);
    new.liveness_at := coalesce(old.liveness_at, case when new.liveness_at is not null then now() end);
    new.id_reviewed_at := old.id_reviewed_at; new.id_reviewed_by := old.id_reviewed_by; new.id_note := old.id_note;
    new.possible_duplicate_of := old.possible_duplicate_of; new.is_featured := old.is_featured;
    if new.id_front_path is not null and new.id_front_path not like auth.uid()::text || '/%' then new.id_front_path := old.id_front_path; end if;
    if new.id_selfie_path is not null and new.id_selfie_path not like auth.uid()::text || '/%' then new.id_selfie_path := old.id_selfie_path; end if;
    if old.id_status = 'approved' then
      new.id_status := 'approved'; new.id_type := old.id_type; new.id_front_path := old.id_front_path; new.id_selfie_path := old.id_selfie_path; new.id_submitted_at := old.id_submitted_at;
    elsif new.id_status = 'submitted' and new.id_front_path like auth.uid()::text || '/%'  and new.id_type is not null then
      new.id_submitted_at := case when old.id_status = 'submitted' then old.id_submitted_at else now() end;
    else
      new.id_status := old.id_status; new.id_submitted_at := old.id_submitted_at;
    end if;
  end if;

  new.vet_safety := new.safety_pledge_at is not null or (tg_op = 'UPDATE' and staff and new.vet_safety);
  new.vet_liveness := new.liveness_at is not null or (tg_op = 'UPDATE' and staff and new.vet_liveness);
  if tg_op = 'UPDATE' and staff and new.id_status is distinct from old.id_status and new.id_status in ('approved', 'rejected') then
    new.id_reviewed_at := now();
    new.id_reviewed_by := auth.uid();
    if new.id_status = 'approved' and new.id_front_path is null and coalesce(new.id_note, '') = '' then new.id_note := 'Checked by the team another way'; end if;
  end if;
  new.vet_id := new.id_status = 'approved';

  if new.vet_id and new.vet_application and new.vet_profile and new.vet_liveness and new.vet_safety and new.status = 'pending' then
    new.status := 'approved';
  end if;
  return new;
end $$;
drop trigger if exists zz_host_verification on hosts;
create trigger zz_host_verification before insert or update on hosts for each row execute function zz_host_verification();

-- Approval now needs all 5 online steps (was 4): profile, ID, live check, pledge.
create or replace function require_full_vetting() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved'
     and (tg_op = 'INSERT' or old.status is distinct from 'approved')
     and not (coalesce(new.vet_application, false) and coalesce(new.vet_profile, false)
              and coalesce(new.vet_safety, false) and coalesce(new.vet_id, false)
              and coalesce(new.vet_liveness, false)) then
    raise exception 'This host can’t be verified yet: they need a complete profile, an approved ID, the live selfie check and the safety pledge.';
  end if;
  return new;
end $$;
drop trigger if exists require_full_vetting on hosts;
drop trigger if exists zzz_require_full_vetting on hosts;
create trigger zzz_require_full_vetting before insert or update on hosts for each row execute function require_full_vetting();

-- ============ CHECK ============
select 'liveness_at column' as item, exists (select 1 from information_schema.columns where table_name = 'hosts' and column_name = 'liveness_at') as ok
union all select 'vet_liveness column', exists (select 1 from information_schema.columns where table_name = 'hosts' and column_name = 'vet_liveness')
union all select 'zz_host_verification trigger', exists (select 1 from pg_trigger where tgname = 'zz_host_verification')
union all select 'zzz_require_full_vetting trigger', exists (select 1 from pg_trigger where tgname = 'zzz_require_full_vetting');
