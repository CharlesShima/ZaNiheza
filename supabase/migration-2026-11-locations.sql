-- ZaNiheza host locations: province, district and area (e.g. Kinigi, Musanze), plus a waitlist
-- for districts outside the launch areas. Run once in Supabase > SQL Editor (safe to run again).
alter table hosts
  add column if not exists province text,
  add column if not exists district text,
  add column if not exists area text;

-- Allow the new "waitlist" status
alter table hosts drop constraint if exists hosts_status_check;
alter table hosts add constraint hosts_status_check
  check (status in ('pending', 'approved', 'paused', 'rejected', 'waitlist'));

-- Applicants may start as pending (launch areas) or waitlist (everywhere else)
drop policy if exists "member applies to host" on hosts;
create policy "member applies to host" on hosts for insert
  with check (
    user_id = auth.uid() and status in ('pending', 'waitlist') and admin_notes is null
    and not vet_call and not vet_id and not vet_safety and not vet_cohost
  );

-- Existing hosts: fill the district from their town where it's obvious
update hosts set district = town where district is null and town in ('Musanze', 'Nyanza', 'Huye', 'Rubavu');

-- Keep the travellers' town name in step with the district (all Kigali districts = Kigali)
create or replace function set_host_town() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.district is not null and new.district <> '' then
    new.town := case when new.district in ('Gasabo', 'Kicukiro', 'Nyarugenge') then 'Kigali' else new.district end;
  end if;
  return new;
end $$;
drop trigger if exists set_host_town on hosts;
create trigger set_host_town before insert or update of district on hosts
  for each row execute function set_host_town();
