-- Interview reports from users: "I was asked this" on a question, and full interview experiences.
-- Additive only. Tables have RLS on and no policies, so all reads and writes go through the functions below.
--   Question tags at a known company count at once (only a company and a month, no free text).
--   A company we don't know yet, and every written experience, waits for an admin (discussion_admins).

-- ---------- tables ----------
create table if not exists public.interview_companies (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name text not null check (char_length(name) between 2 and 60)
);
insert into public.interview_companies (slug, name) values
  ('phonepe', 'PhonePe'), ('makemytrip', 'MakeMyTrip'), ('walmart', 'Walmart'), ('meesho', 'Meesho'), ('swiggy', 'Swiggy'),
  ('paytm', 'Paytm'), ('blinkit', 'Blinkit'), ('zomato', 'Zomato'), ('uber', 'Uber'), ('nykaa', 'Nykaa'), ('adobe', 'Adobe'),
  ('razorpay', 'Razorpay'), ('groww', 'Groww'), ('incred', 'InCred'), ('rapido', 'Rapido'), ('cred', 'CRED'), ('google', 'Google'),
  ('booking-com', 'Booking.com'), ('indus-os', 'Indus OS'), ('flipkart', 'Flipkart'), ('lenskart', 'Lenskart'), ('spotify', 'Spotify'),
  ('sharechat', 'ShareChat')
on conflict (slug) do nothing;

create table if not exists public.question_asked (
  id           bigint generated always as identity primary key,
  question_id  text not null check (question_id ~ '^[a-z0-9_]{2,20}:[a-z0-9_]{1,40}$'),
  user_id      uuid not null references auth.users(id) on delete cascade,
  company_slug text not null,
  company      text not null check (char_length(company) between 2 and 60),
  asked_on     date,                                   -- first day of the month, or null
  created_at   timestamptz not null default now(),
  unique (question_id, user_id, company_slug)
);
create index if not exists question_asked_user_idx on public.question_asked (user_id, created_at);
create index if not exists question_asked_company_idx on public.question_asked (company_slug);

create table if not exists public.interview_experiences (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  company_slug   text not null,
  company        text not null check (char_length(company) between 2 and 60),
  role           text not null check (char_length(role) between 2 and 80),
  interviewed_on date not null,                        -- first day of the month
  outcome        text not null check (outcome in ('offer', 'rejected', 'waiting', 'withdrew', 'private')),
  rounds         text not null check (char_length(rounds) between 40 and 6000),
  questions      text not null default '' check (char_length(questions) <= 4000),
  tips           text not null default '' check (char_length(tips) <= 2000),
  show_name      boolean not null default false,
  status         text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at     timestamptz not null default now(),
  reviewed_at    timestamptz,
  reviewed_by    uuid references auth.users(id) on delete set null
);
create index if not exists interview_experiences_company_idx on public.interview_experiences (company_slug, status, interviewed_on desc);
create index if not exists interview_experiences_user_idx on public.interview_experiences (user_id, created_at);
create index if not exists interview_experiences_reviewer_idx on public.interview_experiences (reviewed_by);

alter table public.interview_companies   enable row level security;
alter table public.question_asked        enable row level security;
alter table public.interview_experiences enable row level security;
revoke all on public.interview_companies, public.question_asked, public.interview_experiences from anon, authenticated;

-- ---------- helpers ----------
create or replace function public.interview_slug(p text)
returns text language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]+', '-', 'g'));
$$;

-- "  phone  pe " -> slug + the name we show: ours if we know the company, else what the person typed
create or replace function public.interview_company(p text, out o_slug text, out o_name text)
language plpgsql stable security definer set search_path = public as $$
declare t text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')); k interview_companies;
begin
  o_slug := public.interview_slug(t);
  if char_length(t) < 2 or char_length(t) > 60 or char_length(o_slug) < 2 then raise exception 'enter the company name'; end if;
  select * into k from interview_companies c where replace(c.slug, '-', '') = replace(o_slug, '-', '') limit 1;
  o_name := coalesce(k.name, t); o_slug := coalesce(k.slug, o_slug);
end $$;

-- null or a month from the last 15 years up to now -> its first day
create or replace function public.interview_month(p date)
returns date language plpgsql stable set search_path = public as $$
begin
  if p is null then return null; end if;
  if p > (now() at time zone 'Asia/Kolkata')::date or p < (now() - interval '15 years')::date then raise exception 'check the interview month'; end if;
  return date_trunc('month', p)::date;
end $$;

-- ---------- question tags ----------
create or replace function public.tag_question(p_question text, p_company text, p_month date default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); s text; n text; known boolean;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_question is null or p_question !~ '^[a-z0-9_]{2,20}:[a-z0-9_]{1,40}$' then raise exception 'bad question id'; end if;
  select o_slug, o_name into s, n from public.interview_company(p_company);
  if (select count(*) from question_asked where user_id = uid and created_at > now() - interval '1 day') >= 60 then
    raise exception 'too many tags today, try again tomorrow';
  end if;
  insert into question_asked (question_id, user_id, company_slug, company, asked_on) values (p_question, uid, s, n, public.interview_month(p_month))
  on conflict (question_id, user_id, company_slug) do update set asked_on = excluded.asked_on;
  known := exists (select 1 from interview_companies where slug = s);
  return json_build_object('slug', s, 'company', n, 'public', known);
end $$;

create or replace function public.untag_question(p_question text, p_slug text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  delete from question_asked where question_id = p_question and company_slug = p_slug and user_id = auth.uid();
end $$;

-- What the signed-in person tagged
create or replace function public.my_question_tags()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('q', question_id, 'slug', company_slug, 'company', company, 'month', asked_on) order by created_at desc), '[]'::json)
  from question_asked where user_id = auth.uid();
$$;

-- Counts for everyone: no user data, known companies only
create or replace function public.question_asked_counts()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('q', x.question_id, 'slug', x.slug, 'company', x.name, 'n', x.n, 'month', x.latest)), '[]'::json)
  from (select a.question_id, c.slug, c.name, count(*) as n, max(a.asked_on) as latest
        from question_asked a join interview_companies c on c.slug = a.company_slug
        group by a.question_id, c.slug, c.name) x;
$$;

-- ---------- experiences ----------
create or replace function public.submit_experience(p_company text, p_role text, p_month date, p_outcome text, p_rounds text,
  p_questions text default '', p_tips text default '', p_show_name boolean default false)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); s text; n text; r text := btrim(coalesce(p_rounds, '')); new_id uuid;
begin
  if uid is null then raise exception 'sign in first'; end if;
  select o_slug, o_name into s, n from public.interview_company(p_company);
  if char_length(btrim(coalesce(p_role, ''))) not between 2 and 80 then raise exception 'enter the role'; end if;
  if p_month is null then raise exception 'choose the interview month'; end if;
  if p_outcome is null or p_outcome not in ('offer', 'rejected', 'waiting', 'withdrew', 'private') then raise exception 'choose the outcome'; end if;
  if char_length(r) < 40 then raise exception 'tell us a little more about the rounds (40 characters or more)'; end if;
  if char_length(r) > 6000 or char_length(coalesce(p_questions, '')) > 4000 or char_length(coalesce(p_tips, '')) > 2000 then raise exception 'that text is too long'; end if;
  if (select count(*) from interview_experiences where user_id = uid and created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many today, try again tomorrow';
  end if;
  insert into interview_experiences (user_id, company_slug, company, role, interviewed_on, outcome, rounds, questions, tips, show_name)
  values (uid, s, n, btrim(p_role), public.interview_month(p_month), p_outcome, r, btrim(coalesce(p_questions, '')), btrim(coalesce(p_tips, '')), coalesce(p_show_name, false))
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.my_experiences()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'company', company, 'role', role, 'month', interviewed_on, 'status', status) order by created_at desc), '[]'::json)
  from interview_experiences where user_id = auth.uid();
$$;

create or replace function public.delete_experience(p_id uuid)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  delete from interview_experiences where id = p_id and user_id = auth.uid();
  if not found then raise exception 'experience not found'; end if;
end $$;

-- Approved ones for a company page (p_slug), or the latest from every company (null). The name shows only if the person chose that.
create or replace function public.company_experiences(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('company', x.company, 'slug', x.company_slug, 'role', x.role, 'month', x.interviewed_on, 'outcome', x.outcome, 'rounds', x.rounds,
    'questions', x.questions, 'tips', x.tips, 'author', x.author) order by x.interviewed_on desc, x.created_at desc), '[]'::json)
  from (select e.*, case when e.show_name then coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), nullif(trim(u.raw_user_meta_data->>'name'), '')) end as author
        from interview_experiences e join auth.users u on u.id = e.user_id
        where (p_slug is null or e.company_slug = p_slug) and e.status = 'approved' order by e.interviewed_on desc, e.created_at desc limit 30) x;
$$;

-- ---------- review: admins ----------
create or replace function public.interview_review_queue()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.discussion_is_admin(auth.uid()) then raise exception 'not allowed'; end if;
  return json_build_object(
    'experiences', (select coalesce(json_agg(json_build_object('id', id, 'company', company, 'known', exists (select 1 from interview_companies c where c.slug = company_slug),
        'role', role, 'month', interviewed_on, 'outcome', outcome, 'rounds', rounds, 'questions', questions, 'tips', tips, 'show_name', show_name, 'created_at', created_at) order by created_at), '[]'::json)
      from interview_experiences where status = 'pending'),
    'companies', (select coalesce(json_agg(json_build_object('slug', x.company_slug, 'name', x.name, 'n', x.n) order by x.n desc), '[]'::json)
      from (select a.company_slug, min(a.company) as name, count(*) as n from question_asked a
            where not exists (select 1 from interview_companies c where c.slug = a.company_slug) group by a.company_slug) x));
end $$;

create or replace function public.review_experience(p_id uuid, p_ok boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.discussion_is_admin(auth.uid()) then raise exception 'not allowed'; end if;
  update interview_experiences set status = case when p_ok then 'approved' else 'rejected' end, reviewed_at = now(), reviewed_by = auth.uid() where id = p_id;
  if not found then raise exception 'experience not found'; end if;
end $$;

-- Accept a new company under the name given (its tags start to count; a known name merges them into that company), or drop its tags
create or replace function public.review_company(p_slug text, p_name text, p_ok boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
declare s text; n text;
begin
  if not public.discussion_is_admin(auth.uid()) then raise exception 'not allowed'; end if;
  if p_ok then
    select o_slug, o_name into s, n from public.interview_company(p_name);
    insert into interview_companies (slug, name) values (s, n) on conflict (slug) do nothing;
    if s <> p_slug then
      delete from question_asked a where a.company_slug = p_slug
        and exists (select 1 from question_asked b where b.question_id = a.question_id and b.user_id = a.user_id and b.company_slug = s);
    end if;
    update question_asked set company_slug = s, company = n where company_slug = p_slug;
    update interview_experiences set company_slug = s, company = n where company_slug = p_slug;
  else
    delete from question_asked a where a.company_slug = p_slug and not exists (select 1 from interview_companies c where c.slug = p_slug);
  end if;
end $$;

-- ---------- who may call what ----------
revoke all on function public.interview_company(text), public.interview_slug(text), public.interview_month(date) from public, anon, authenticated;
revoke all on function public.tag_question(text, text, date), public.untag_question(text, text), public.my_question_tags(), public.question_asked_counts(),
  public.submit_experience(text, text, date, text, text, text, text, boolean), public.my_experiences(), public.delete_experience(uuid),
  public.company_experiences(text), public.interview_review_queue(), public.review_experience(uuid, boolean), public.review_company(text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.question_asked_counts(), public.company_experiences(text) to anon, authenticated;
grant execute on function public.tag_question(text, text, date), public.untag_question(text, text), public.my_question_tags(),
  public.submit_experience(text, text, date, text, text, text, text, boolean), public.my_experiences(), public.delete_experience(uuid),
  public.interview_review_queue(), public.review_experience(uuid, boolean), public.review_company(text, text, boolean) to authenticated;
