-- announce edge function: who may trigger it.
-- The trigger key lives in a private schema (not exposed through the API). Only the database (via pg_net)
-- and the edge function (service role, through announce_key_ok) can use it.
create extension if not exists pg_net;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.announce_key (
  id int primary key default 1 check (id = 1),
  secret text not null default encode(extensions.gen_random_bytes(24), 'hex')
);
insert into private.announce_key (id) values (1) on conflict do nothing;

create or replace function public.announce_key_ok(s text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from private.announce_key where secret = s)
$$;
revoke all on function public.announce_key_ok(text) from public, anon, authenticated;
grant execute on function public.announce_key_ok(text) to service_role;
