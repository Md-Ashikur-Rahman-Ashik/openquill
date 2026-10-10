-- OpenQuill history storage.
--
-- Run this in the Supabase SQL editor (or `supabase db push`) before using the
-- in-app history drawer. Row level security is what keeps one user's history
-- private; the anon key that ships in the app can only ever read and write the
-- rows that belong to the signed-in user.

create extension if not exists "pgcrypto";

create table if not exists public.history (
  id uuid primary key default gen_random_uuid(),
  -- Defaulting to auth.uid() means the client cannot attribute a row to
  -- somebody else even if it tried to.
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- One of the FEATURES values: paraphrase | summarize | grammar | translator.
  tool text not null,
  -- Writing style for paraphrase/summarize; null for grammar/translate.
  mode text,
  source_language text,
  target_language text,
  detected_language text,
  input text not null,
  output text not null,
  created_at timestamptz not null default now()
);

-- The drawer always reads a single user's entries newest-first.
create index if not exists history_user_created_at_idx
  on public.history (user_id, created_at desc);

alter table public.history enable row level security;

-- Policies are idempotent so this migration can be re-run safely.
drop policy if exists "Users can read their own history" on public.history;
create policy "Users can read their own history"
  on public.history
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own history" on public.history;
create policy "Users can insert their own history"
  on public.history
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own history" on public.history;
create policy "Users can delete their own history"
  on public.history
  for delete
  using (auth.uid() = user_id);
