-- AI mock interviewer (phase 1): sessions and turns. Users read their own; all writes go through the
-- ai-interview edge function with the service role.
create table if not exists public.mock_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  round text not null default 'concepts',
  level text,
  topics text[] not null default '{}',
  questions jsonb not null default '[]',
  q_index int not null default 0,
  followups int not null default 0,
  status text not null default 'active' check (status in ('active','scoring','done','failed')),
  day date not null default ((now() at time zone 'Asia/Kolkata')::date),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  scorecard jsonb,
  tokens_in int not null default 0,
  tokens_out int not null default 0
);
create index if not exists mock_sessions_user_day on public.mock_sessions (user_id, day);
create table if not exists public.mock_turns (
  id bigserial primary key,
  session_id uuid not null references public.mock_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('interviewer','candidate')),
  q_index int not null default 0,
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists mock_turns_session on public.mock_turns (session_id, id);
alter table public.mock_sessions enable row level security;
alter table public.mock_turns enable row level security;
create policy "own rows: select" on public.mock_sessions for select using (auth.uid() = user_id);
create policy "own rows: select" on public.mock_turns for select using (auth.uid() = user_id);
grant select on public.mock_sessions, public.mock_turns to authenticated;
