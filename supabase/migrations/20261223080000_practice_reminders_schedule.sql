-- Daily practice reminders: run the practice-reminders function every hour at :02.
-- The trigger key lives in private.reminder_key (not exposed through the API); the function checks it
-- through reminder_key_ok, so the only secret to set on the function is RESEND_API_KEY.
create extension if not exists pg_cron;
create schema if not exists private;
create table if not exists private.reminder_key (id int primary key default 1 check (id = 1), secret text not null);
insert into private.reminder_key (secret) values (encode(extensions.gen_random_bytes(24), 'hex')) on conflict (id) do nothing;
revoke all on private.reminder_key from anon, authenticated;

create or replace function public.reminder_key_ok(s text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from private.reminder_key where secret = s)
$$;
revoke all on function public.reminder_key_ok(text) from public, anon, authenticated;
grant execute on function public.reminder_key_ok(text) to service_role;

select cron.unschedule('practice-reminders') where exists (select 1 from cron.job where jobname = 'practice-reminders');
select cron.schedule('practice-reminders', '2 * * * *', $$
  select net.http_post(
    url := 'https://dquheflcmcppldrnckzf.supabase.co/functions/v1/practice-reminders',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select secret from private.reminder_key)),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$$);
