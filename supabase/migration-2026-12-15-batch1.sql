-- ZaNiheza batch 1, run in Supabase SQL Editor
alter table public.hosts add column if not exists id_back_path text;
-- id_fake_flags lives in private host_id_checks (migration-2026-12-15-host-account-id.sql), never on public-readable hosts.
create table if not exists public.linkup_waves(id uuid primary key default gen_random_uuid(), from_user uuid references auth.users, to_user uuid references auth.users, venue_id uuid, status text default 'pending', expires_at timestamptz default now()+interval '12 hours', created_at timestamptz default now());
alter table public.linkup_waves enable row level security;
create table if not exists public.email_suppression(email text primary key, reason text, created_at timestamptz default now());
create table if not exists public.admin_audit(id uuid primary key default gen_random_uuid(), actor uuid, action text, entity text, entity_id text, created_at timestamptz default now());
alter table public.admin_audit enable row level security;
-- Policies, fake scoring trigger, email automation triggers: review RLS before enabling.
