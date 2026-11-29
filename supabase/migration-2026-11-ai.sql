-- ZaNiheza AI matching. Run once in Supabase > SQL Editor (safe to run again).
-- Stores each traveller's AI-matched Trips and hosts, with plain-words reasons.
create table if not exists ai_matches (
  user_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('trip', 'host')),
  target_id uuid not null,
  score int not null check (score between 0 and 100),
  reasons text[] not null default '{}',
  model text,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, target_id)
);
alter table ai_matches enable row level security;
drop policy if exists "read own ai matches" on ai_matches;
create policy "read own ai matches" on ai_matches for select using (user_id = auth.uid());
-- Only the ai-match function (service role) writes matches.

alter table profiles add column if not exists ai_matched_at timestamptz;
