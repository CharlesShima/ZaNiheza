-- ZaNiheza: a host can only be approved after all 5 vetting steps are ticked.
-- Run once in Supabase > SQL Editor (safe to run again).
-- It only checks the moment a host is (re)approved, so approved hosts can still edit their profile.

create or replace function require_full_vetting() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved'
     and (tg_op = 'INSERT' or old.status is distinct from 'approved')
     and not (coalesce(new.vet_application, false) and coalesce(new.vet_call, false)
              and coalesce(new.vet_id, false) and coalesce(new.vet_safety, false)
              and coalesce(new.vet_cohost, false)) then
    raise exception 'Tick all 5 vetting steps before approving this host.';
  end if;
  return new;
end $$;

drop trigger if exists require_full_vetting on hosts;
create trigger require_full_vetting before insert or update of status on hosts
  for each row execute function require_full_vetting();

-- See which hosts are approved today without all 5 steps:
select name, town,
       (vet_application::int + vet_call::int + vet_id::int + vet_safety::int + vet_cohost::int) as steps_done
from hosts
where status = 'approved'
  and not (vet_application and vet_call and vet_id and vet_safety and vet_cohost)
order by name;

-- OPTIONAL, only after you've ticked the steps for hosts you really vetted:
-- move everyone still incomplete back to pending (this hides their public page).
-- update hosts set status = 'pending'
-- where status = 'approved'
--   and not (vet_application and vet_call and vet_id and vet_safety and vet_cohost);
