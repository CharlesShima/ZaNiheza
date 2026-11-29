-- ZaNiheza accounts update: host page addresses with names, "from" fields, 5-step vetting.
-- Run once in Supabase > SQL Editor. Safe to run again.

-- 1. New host fields
alter table hosts
  add column if not exists slug text,
  add column if not exists home_city text,
  add column if not exists home_country text,
  add column if not exists vet_application boolean not null default true,
  add column if not exists vet_call boolean not null default false,
  add column if not exists vet_id boolean not null default false,
  add column if not exists vet_safety boolean not null default false,
  add column if not exists vet_cohost boolean not null default false;
create unique index if not exists hosts_slug_key on hosts (slug);

-- 2. Page address from the name: zaniheza.com/hosts/firstname-lastname (a number is added if taken)
create or replace function host_slug_base(n text) returns text language sql immutable as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(coalesce(n, '')), '[^a-z0-9]+', '-', 'g')), ''), 'host')
$$;

create or replace function set_host_slug() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; candidate text; i int := 1;
begin
  if new.slug is not null and new.slug <> '' then return new; end if;
  base := host_slug_base(new.name);
  candidate := base;
  while exists (select 1 from hosts where slug = candidate and id <> new.id) loop
    i := i + 1;
    candidate := base || '-' || i;
  end loop;
  new.slug := candidate;
  return new;
end $$;
drop trigger if exists set_host_slug on hosts;
create trigger set_host_slug before insert or update of name, slug on hosts
  for each row execute function set_host_slug();

-- Give existing hosts their address
update hosts set slug = null where slug is null;

-- 3. Hosts can't tick their own vetting steps, change status, or change their page address
create or replace function protect_host_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not has_role(array['advisor','admin']) then
    new.status := old.status;
    new.admin_notes := old.admin_notes;
    new.user_id := old.user_id;
    new.slug := old.slug;
    new.vet_application := old.vet_application;
    new.vet_call := old.vet_call;
    new.vet_id := old.vet_id;
    new.vet_safety := old.vet_safety;
    new.vet_cohost := old.vet_cohost;
  end if;
  return new;
end $$;

drop policy if exists "member applies to host" on hosts;
create policy "member applies to host" on hosts for insert
  with check (
    user_id = auth.uid() and status = 'pending' and admin_notes is null
    and not vet_call and not vet_id and not vet_safety and not vet_cohost
  );
