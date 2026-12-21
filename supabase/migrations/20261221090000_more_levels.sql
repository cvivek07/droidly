-- Goal levels: add Staff (8-12 years) and Architect (12+ years) next to SDE 1, SDE 2 and SDE 3 / Senior.
alter table public.user_goals drop constraint if exists user_goals_level_check;
alter table public.user_goals add constraint user_goals_level_check
  check (level = any (array['0-2'::text, '2-5'::text, '5+'::text, 'staff'::text, 'architect'::text]));
