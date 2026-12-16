-- ZaNiheza host account information + duplicate/fake ID review signals.
-- DO NOT RUN without Charles approval. Frontend degrades gracefully until then.
-- Idempotent: safe to run again.
--
-- PRIVACY DESIGN: approved hosts are public-readable under the hosts RLS
-- policy ("read approved hosts"), so private data must NEVER live as columns
-- on public.hosts. It lives in two private tables with RLS and no public read:
--   host_account_info - owner read/write, staff read
--   host_id_checks    - owner insert/update own, staff read
-- No raw ID number is stored. Hashes/features are review flags only,
-- never auto-reject.

-- ============ 1. PRIVATE TABLES ============
create table if not exists public.host_account_info (
  host_id uuid primary key references public.hosts(id) on delete cascade,
  user_id uuid not null,
  account_type text not null default 'individual'
    check (account_type in ('individual', 'business')),
  legal_name text,
  business_name text,
  business_registration_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists host_account_info_user_id_idx
  on public.host_account_info (user_id);

create table if not exists public.host_id_checks (
  host_id uuid primary key references public.hosts(id) on delete cascade,
  user_id uuid not null,
  id_front_hash text,
  id_back_hash text,
  id_duplicate_of uuid references public.hosts(id) on delete set null,
  id_features jsonb,
  id_fake_flags jsonb not null default '[]'::jsonb,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists host_id_checks_user_id_idx
  on public.host_id_checks (user_id);
create index if not exists host_id_checks_front_hash_idx
  on public.host_id_checks (id_front_hash) where id_front_hash is not null;
create index if not exists host_id_checks_back_hash_idx
  on public.host_id_checks (id_back_hash) where id_back_hash is not null;

comment on table public.host_account_info is
  'Private host account information. Owner read/write, staff read. Never public, never on hosts.';
comment on table public.host_id_checks is
  'Private ID duplicate/commonality signals. Owner insert/update own, staff read. No public read, no raw ID number.';

-- ============ 2. RLS: OWNER + STAFF ONLY, NO PUBLIC READ ============
alter table public.host_account_info enable row level security;
alter table public.host_id_checks enable row level security;

revoke all on public.host_account_info from anon;
revoke all on public.host_id_checks from anon;
grant select, insert, update, delete on public.host_account_info to authenticated;
grant select, insert, update on public.host_id_checks to authenticated;

-- Owner rows must match a host record the caller actually owns, so nobody
-- can write private rows pointing at someone else's host_id.
drop policy if exists "owner read account info" on public.host_account_info;
create policy "owner read account info" on public.host_account_info
  for select using (user_id = auth.uid() or has_role(array['advisor','admin']));

drop policy if exists "owner insert account info" on public.host_account_info;
create policy "owner insert account info" on public.host_account_info
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.hosts h where h.id = host_id and h.user_id = auth.uid())
  );

drop policy if exists "owner update account info" on public.host_account_info;
create policy "owner update account info" on public.host_account_info
  for update
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.hosts h where h.id = host_id and h.user_id = auth.uid())
  );

drop policy if exists "owner delete account info" on public.host_account_info;
create policy "owner delete account info" on public.host_account_info
  for delete using (user_id = auth.uid());

drop policy if exists "owner read id checks" on public.host_id_checks;
create policy "owner read id checks" on public.host_id_checks
  for select using (user_id = auth.uid() or has_role(array['advisor','admin']));

drop policy if exists "owner insert id checks" on public.host_id_checks;
create policy "owner insert id checks" on public.host_id_checks
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.hosts h where h.id = host_id and h.user_id = auth.uid())
  );

drop policy if exists "owner update id checks" on public.host_id_checks;
create policy "owner update id checks" on public.host_id_checks
  for update
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.hosts h where h.id = host_id and h.user_id = auth.uid())
  );
-- No delete policy on host_id_checks: reuse signals survive ID photo
-- deletion after a decision. Staff read only, via the select policy above.

-- ============ 3. UPDATED_AT + DUPLICATE FLAG TRIGGER ============
create or replace function public.host_private_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists host_account_info_touch on public.host_account_info;
create trigger host_account_info_touch
  before update on public.host_account_info
  for each row execute function public.host_private_touch();

drop trigger if exists host_id_checks_touch on public.host_id_checks;
create trigger host_id_checks_touch
  before update on public.host_id_checks
  for each row execute function public.host_private_touch();

-- Same ID file hash on another host record: flag for admin review.
-- Security definer so it can see other rows the owner cannot read.
-- Never auto-reject, never block the submission.
create or replace function public.host_id_checks_duplicate_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.id_duplicate_of := null;
  if new.id_front_hash is not null or new.id_back_hash is not null then
    select c.host_id into new.id_duplicate_of
      from public.host_id_checks c
     where c.host_id <> new.host_id
       and c.user_id is distinct from new.user_id
       and ((new.id_front_hash is not null and new.id_front_hash in (c.id_front_hash, c.id_back_hash))
         or (new.id_back_hash is not null and new.id_back_hash in (c.id_front_hash, c.id_back_hash)))
     order by c.created_at
     limit 1;
  end if;
  return new;
end $$;

drop trigger if exists aaa_host_id_checks_duplicate_check on public.host_id_checks;
create trigger aaa_host_id_checks_duplicate_check
  before insert or update of id_front_hash, id_back_hash on public.host_id_checks
  for each row execute function public.host_id_checks_duplicate_check();

-- ============ 4. REMOVE ANY LEGACY PRIVATE COLUMNS FROM HOSTS ============
-- Earlier draft of this migration (and batch1) put these on public.hosts.
-- If that draft was ever run, copy what exists into the private tables,
-- then drop the columns so approved-host public reads can never expose them.
do $$
declare
  has_account boolean;
  has_checks boolean;
begin
  select exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'hosts' and column_name = 'account_type')
    into has_account;
  if has_account then
    execute $sql$
      insert into public.host_account_info
        (host_id, user_id, account_type, legal_name, business_name, business_registration_number)
      select id, user_id, coalesce(account_type, 'individual'), legal_name,
             business_name, business_registration_number
        from public.hosts
       where user_id is not null
         and (legal_name is not null or business_name is not null
              or business_registration_number is not null or account_type = 'business')
      on conflict (host_id) do nothing
    $sql$;
  end if;

  select exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'hosts' and column_name = 'id_front_hash')
    into has_checks;
  if has_checks then
    execute $sql$
      insert into public.host_id_checks
        (host_id, user_id, id_front_hash, id_back_hash, id_duplicate_of, id_features, id_fake_flags)
      select id, user_id, id_front_hash, id_back_hash, id_duplicate_of,
             id_features, coalesce(id_fake_flags, '[]'::jsonb)
        from public.hosts
       where user_id is not null
         and (id_front_hash is not null or id_back_hash is not null or id_features is not null)
      on conflict (host_id) do nothing
    $sql$;
  elsif exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'hosts' and column_name = 'id_fake_flags') then
    execute $sql$
      insert into public.host_id_checks (host_id, user_id, id_fake_flags)
      select id, user_id, coalesce(id_fake_flags, '[]'::jsonb)
        from public.hosts
       where user_id is not null and coalesce(id_fake_flags, '[]'::jsonb) <> '[]'::jsonb
      on conflict (host_id) do nothing
    $sql$;
  end if;
end $$;

drop trigger if exists aaa_hosts_id_duplicate_check on public.hosts;
drop function if exists public.hosts_id_duplicate_check();
alter table public.hosts
  drop column if exists account_type,
  drop column if exists legal_name,
  drop column if exists business_name,
  drop column if exists business_registration_number,
  drop column if exists id_front_hash,
  drop column if exists id_back_hash,
  drop column if exists id_duplicate_of,
  drop column if exists id_features,
  drop column if exists id_fake_flags;
