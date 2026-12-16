-- ZaNiheza host account information + duplicate/fake ID review signals.
-- DO NOT RUN without Charles approval. Frontend degrades gracefully until then.
--
-- Privacy review before running: approved hosts are public-readable under the
-- current RLS policy, so account information, ID hashes and ID features must
-- never be selected by public frontend queries. Before production use, review
-- column privileges / explicit public selects / staff-only RPC access so these
-- columns are private in the API too, not only hidden in the UI.
-- No raw ID number is stored. Hashes/features are review flags only.

alter table public.hosts
  add column if not exists account_type text not null default 'individual',
  add column if not exists legal_name text,
  add column if not exists business_name text,
  add column if not exists business_registration_number text,
  add column if not exists id_front_hash text,
  add column if not exists id_back_hash text,
  add column if not exists id_duplicate_of uuid references public.hosts(id) on delete set null,
  add column if not exists id_features jsonb,
  add column if not exists id_fake_flags jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'hosts_account_type_check') then
    alter table public.hosts add constraint hosts_account_type_check
      check (account_type in ('individual', 'business'));
  end if;
end $$;

create index if not exists hosts_id_front_hash_idx on public.hosts (id_front_hash) where id_front_hash is not null;
create index if not exists hosts_id_back_hash_idx on public.hosts (id_back_hash) where id_back_hash is not null;

-- Same ID file hash on another host record: flag for admin review.
-- Never auto-reject, never block the submission.
create or replace function public.hosts_id_duplicate_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.id_front_hash is not null or new.id_back_hash is not null then
    select h.id into new.id_duplicate_of
      from public.hosts h
     where h.id <> new.id
       and h.user_id is distinct from new.user_id
       and ((new.id_front_hash is not null and new.id_front_hash in (h.id_front_hash, h.id_back_hash))
         or (new.id_back_hash is not null and new.id_back_hash in (h.id_front_hash, h.id_back_hash)))
     order by h.created_at
     limit 1;
  end if;
  return new;
end $$;

drop trigger if exists aaa_hosts_id_duplicate_check on public.hosts;
create trigger aaa_hosts_id_duplicate_check
  before insert or update of id_front_hash, id_back_hash on public.hosts
  for each row execute function public.hosts_id_duplicate_check();

comment on column public.hosts.account_type is 'Private account information: individual or business. Never public.';
comment on column public.hosts.legal_name is 'Private account information. Never public.';
comment on column public.hosts.business_name is 'Private account information. Never public.';
comment on column public.hosts.business_registration_number is 'Private account information. Never public.';
comment on column public.hosts.id_front_hash is 'SHA-256 of submitted ID front file. Duplicate review flag only.';
comment on column public.hosts.id_back_hash is 'SHA-256 of submitted ID back file. Duplicate review flag only.';
comment on column public.hosts.id_features is 'Client-extracted ID image features for commonality review. No ID number, no OCR text.';
comment on column public.hosts.id_fake_flags is 'Explainable ID review flags. Human review only, never auto-reject.';
