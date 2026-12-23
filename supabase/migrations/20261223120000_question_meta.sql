-- Admin-curated "most asked" marks per question. Everyone can read them (they shape everyone's plan and the
-- Top question pages); only admins (discussion_admins) can change them. Set from the star on the Questions page.
create table if not exists public.question_meta (
  question_id text primary key check (question_id ~ '^[a-z0-9_]+:[0-9]+$'),
  most_asked boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.question_meta enable row level security;
drop policy if exists "question_meta read" on public.question_meta;
create policy "question_meta read" on public.question_meta for select to anon, authenticated using (true);
drop policy if exists "question_meta admin insert" on public.question_meta;
create policy "question_meta admin insert" on public.question_meta for insert to authenticated with check (public.discussion_is_admin(auth.uid()));
drop policy if exists "question_meta admin update" on public.question_meta;
create policy "question_meta admin update" on public.question_meta for update to authenticated using (public.discussion_is_admin(auth.uid())) with check (public.discussion_is_admin(auth.uid()));
drop policy if exists "question_meta admin delete" on public.question_meta;
create policy "question_meta admin delete" on public.question_meta for delete to authenticated using (public.discussion_is_admin(auth.uid()));
grant select on public.question_meta to anon, authenticated;
grant insert, update, delete on public.question_meta to authenticated;

-- Is the signed-in user an admin? (shows admin-only controls)
create or replace function public.am_i_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.discussion_is_admin(auth.uid())
$$;
revoke all on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated;

-- Signed-out visitors only read the marks; RLS already blocks their writes, this removes the grant too.
revoke insert, update, delete, truncate, references, trigger on public.question_meta from anon;
