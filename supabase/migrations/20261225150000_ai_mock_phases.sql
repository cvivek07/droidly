-- AI mock interviewer, real interview flow (Dec 2026): the interviewer (name, company style) and the phase:
-- warmup (tell me about yourself) -> questions -> closing (your questions for me). Older sessions stay 'questions'.
alter table public.mock_sessions
  add column if not exists phase text not null default 'questions' check (phase in ('warmup', 'questions', 'closing')),
  add column if not exists persona jsonb;
