-- AI mock interviewer, free providers (Dec 2026): how a session runs and the self-review ratings.
-- mode 'ai' = the AI interviewer asks and follows up; 'self' = self-review (answer, compare with the model answer, rate yourself),
-- used when no AI key is set, the AI is busy, or the site-wide daily AI cap is reached.
alter table public.mock_sessions
  add column if not exists mode text not null default 'ai' check (mode in ('ai', 'self')),
  add column if not exists provider text,
  add column if not exists ratings jsonb not null default '{}'::jsonb;
create index if not exists mock_sessions_day_mode on public.mock_sessions (day, mode);
