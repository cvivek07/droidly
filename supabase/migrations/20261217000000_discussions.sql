-- Discussions on articles and lessons: likes, saves, "mark as read", view counts and comments.
-- Additive only. Every write goes through the functions below (security definer) so the rules live in one place:
-- tables have RLS on and no write policies, so nobody can write to them directly.

-- ---------- tables ----------
create table if not exists public.page_likes (
  page_id    text not null check (page_id ~ '^[a-z0-9_-]{2,80}$'),
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (page_id, user_id)
);

create table if not exists public.page_saves (
  page_id    text not null check (page_id ~ '^[a-z0-9_-]{2,80}$'),
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (page_id, user_id)
);

create table if not exists public.page_reads (
  page_id    text not null check (page_id ~ '^[a-z0-9_-]{2,80}$'),
  user_id    uuid not null references auth.users(id) on delete cascade,
  read_at    timestamptz not null default now(),
  primary key (page_id, user_id)
);

-- One counter row per page per day.
create table if not exists public.page_views (
  page_id text not null check (page_id ~ '^[a-z0-9_-]{2,80}$'),
  day     date not null default (now() at time zone 'Asia/Kolkata')::date,
  n       integer not null default 0,
  primary key (page_id, day)
);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  page_id    text not null check (page_id ~ '^[a-z0-9_-]{2,80}$'),
  user_id    uuid not null references auth.users(id) on delete cascade,
  parent_id  uuid references public.comments(id) on delete cascade,
  body       text not null check (char_length(body) <= 4000),
  created_at timestamptz not null default now(),
  edited_at  timestamptz,
  deleted    boolean not null default false,
  hidden     boolean not null default false
);
create index if not exists comments_page_idx on public.comments (page_id, created_at);
create index if not exists comments_user_idx on public.comments (user_id, created_at);

create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table if not exists public.comment_reports (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  reason     text check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

-- People who can hide or restore any comment. Add yourself once:
--   insert into public.discussion_admins (user_id) select id from auth.users where email = 'you@example.com';
create table if not exists public.discussion_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.page_likes        enable row level security;
alter table public.page_saves        enable row level security;
alter table public.page_reads        enable row level security;
alter table public.page_views        enable row level security;
alter table public.comments          enable row level security;
alter table public.comment_likes     enable row level security;
alter table public.comment_reports   enable row level security;
alter table public.discussion_admins enable row level security;

-- People may read their own saves and reads (the profile page lists them).
drop policy if exists "own rows: select" on public.page_saves;
drop policy if exists "own rows: select" on public.page_reads;
create policy "own rows: select" on public.page_saves for select to authenticated using (auth.uid() = user_id);
create policy "own rows: select" on public.page_reads for select to authenticated using (auth.uid() = user_id);

-- ---------- helpers ----------
create or replace function public.discussion_is_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.discussion_admins a where a.user_id = uid);
$$;

create or replace function public.discussion_check_page(p_page text)
returns void language plpgsql immutable as $$
begin
  if p_page is null or p_page !~ '^[a-z0-9_-]{2,80}$' then raise exception 'bad page id'; end if;
end $$;

-- ---------- reading: anyone ----------
-- Counts for a page, plus what the signed-in person did on it.
create or replace function public.page_summary(p_page text)
returns json language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  perform public.discussion_check_page(p_page);
  return json_build_object(
    'likes',    (select count(*) from page_likes where page_id = p_page),
    'comments', (select count(*) from comments where page_id = p_page and not hidden and not deleted),
    'views7',   (select coalesce(sum(n), 0) from page_views where page_id = p_page
                   and day > (now() at time zone 'Asia/Kolkata')::date - 7),
    'liked',    uid is not null and exists (select 1 from page_likes where page_id = p_page and user_id = uid),
    'saved',    uid is not null and exists (select 1 from page_saves where page_id = p_page and user_id = uid),
    'read',     uid is not null and exists (select 1 from page_reads where page_id = p_page and user_id = uid),
    'admin',    uid is not null and public.discussion_is_admin(uid)
  );
end $$;

-- Comments on a page, oldest first, with author name, like counts and flags for the signed-in person.
-- Deleted comments that still have replies come back with an empty body so the thread stays readable.
-- Admins also get hidden comments, marked hidden.
create or replace function public.page_comments(p_page text)
returns json language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); adm boolean := uid is not null and public.discussion_is_admin(uid);
begin
  perform public.discussion_check_page(p_page);
  return coalesce((
    select json_agg(row_to_json(x) order by x.created_at)
    from (
      select c.id, c.parent_id, c.created_at, c.edited_at, c.deleted, c.hidden,
             case when c.deleted then '' else c.body end as body,
             case when c.deleted then null else coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
                  nullif(trim(u.raw_user_meta_data->>'name'), ''), 'Droidly member') end as author,
             case when c.deleted then null else coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') end as avatar,
             public.discussion_is_admin(c.user_id) and not c.deleted as by_team,
             (select count(*) from comment_likes l where l.comment_id = c.id) as likes,
             uid is not null and exists (select 1 from comment_likes l where l.comment_id = c.id and l.user_id = uid) as liked,
             uid is not null and c.user_id = uid as mine,
             uid is not null and exists (select 1 from comment_reports r where r.comment_id = c.id and r.user_id = uid) as reported
      from comments c join auth.users u on u.id = c.user_id
      where c.page_id = p_page
        and (adm or not c.hidden)
        and (not c.deleted or exists (select 1 from comments k where k.parent_id = c.id and not k.deleted and (adm or not k.hidden)))
    ) x), '[]'::json);
end $$;

-- One view of a page. No user data is stored, only a daily count.
create or replace function public.track_view(p_page text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.discussion_check_page(p_page);
  insert into page_views (page_id, day, n) values (p_page, (now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (page_id, day) do update set n = page_views.n + 1;
end $$;

-- ---------- writing: signed in ----------
create or replace function public.toggle_page_like(p_page text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  perform public.discussion_check_page(p_page);
  if exists (select 1 from page_likes where page_id = p_page and user_id = uid) then
    delete from page_likes where page_id = p_page and user_id = uid;
  else
    insert into page_likes (page_id, user_id) values (p_page, uid);
  end if;
  return public.page_summary(p_page);
end $$;

create or replace function public.toggle_page_save(p_page text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  perform public.discussion_check_page(p_page);
  if exists (select 1 from page_saves where page_id = p_page and user_id = uid) then
    delete from page_saves where page_id = p_page and user_id = uid;
  else
    insert into page_saves (page_id, user_id) values (p_page, uid);
  end if;
  return public.page_summary(p_page);
end $$;

create or replace function public.set_page_read(p_page text, p_read boolean)
returns json language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  perform public.discussion_check_page(p_page);
  if p_read then
    insert into page_reads (page_id, user_id) values (p_page, uid) on conflict do nothing;
  else
    delete from page_reads where page_id = p_page and user_id = uid;
  end if;
  return public.page_summary(p_page);
end $$;

create or replace function public.add_comment(p_page text, p_body text, p_parent uuid default null)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); par uuid := p_parent; pp text; gp uuid; new_id uuid;
begin
  if uid is null then raise exception 'sign in first'; end if;
  perform public.discussion_check_page(p_page);
  if char_length(b) < 2 then raise exception 'comment is empty'; end if;
  if char_length(b) > 4000 then raise exception 'comment is too long (4000 characters max)'; end if;
  if (select count(*) from comments where user_id = uid and created_at > now() - interval '10 minutes') >= 10 then
    raise exception 'too many comments, try again in a few minutes';
  end if;
  if par is not null then
    select page_id, parent_id into pp, gp from comments where id = par and not hidden;
    if pp is null or pp <> p_page then raise exception 'reply target not found'; end if;
    if gp is not null then par := gp; end if;   -- replies stay one level deep
  end if;
  insert into comments (page_id, user_id, parent_id, body) values (p_page, uid, par, b) returning id into new_id;
  return new_id;
end $$;

create or replace function public.edit_comment(p_id uuid, p_body text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); b text := btrim(coalesce(p_body, ''));
begin
  if uid is null then raise exception 'sign in first'; end if;
  if char_length(b) < 2 or char_length(b) > 4000 then raise exception 'comment must be 2 to 4000 characters'; end if;
  update comments set body = b, edited_at = now() where id = p_id and user_id = uid and not deleted;
  if not found then raise exception 'comment not found'; end if;
end $$;

create or replace function public.delete_comment(p_id uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  update comments set deleted = true, body = '' where id = p_id and user_id = uid;
  if not found then raise exception 'comment not found'; end if;
end $$;

create or replace function public.toggle_comment_like(p_id uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from comments where id = p_id and not deleted and not hidden) then raise exception 'comment not found'; end if;
  if exists (select 1 from comment_likes where comment_id = p_id and user_id = uid) then
    delete from comment_likes where comment_id = p_id and user_id = uid;
  else
    insert into comment_likes (comment_id, user_id) values (p_id, uid);
  end if;
end $$;

-- Three different people reporting a comment hides it until an admin looks.
create or replace function public.report_comment(p_id uuid, p_reason text default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from comments where id = p_id and user_id <> uid) then raise exception 'comment not found'; end if;
  insert into comment_reports (comment_id, user_id, reason) values (p_id, uid, left(p_reason, 300)) on conflict do nothing;
  if (select count(*) from comment_reports where comment_id = p_id) >= 3 then
    update comments set hidden = true where id = p_id;
  end if;
end $$;

create or replace function public.set_comment_hidden(p_id uuid, p_hidden boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.discussion_is_admin(auth.uid()) then raise exception 'not allowed'; end if;
  update comments set hidden = p_hidden where id = p_id;
  if not p_hidden then delete from comment_reports where comment_id = p_id; end if;
end $$;

-- ---------- who may call what ----------
revoke all on function public.discussion_is_admin(uuid) from public, anon, authenticated;
revoke all on function public.page_summary(text), public.page_comments(text), public.track_view(text),
  public.toggle_page_like(text), public.toggle_page_save(text), public.set_page_read(text, boolean),
  public.add_comment(text, text, uuid), public.edit_comment(uuid, text), public.delete_comment(uuid),
  public.toggle_comment_like(uuid), public.report_comment(uuid, text), public.set_comment_hidden(uuid, boolean)
  from public;
grant execute on function public.page_summary(text), public.page_comments(text), public.track_view(text) to anon, authenticated;
grant execute on function public.toggle_page_like(text), public.toggle_page_save(text), public.set_page_read(text, boolean),
  public.add_comment(text, text, uuid), public.edit_comment(uuid, text), public.delete_comment(uuid),
  public.toggle_comment_like(uuid), public.report_comment(uuid, text), public.set_comment_hidden(uuid, boolean)
  to authenticated;
