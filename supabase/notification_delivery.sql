-- Apply after shared_space.sql and the original push + reminder scripts.
-- Deploy the matching send-push-notification function first.
begin;

-- Keep the configured endpoints, schedules and per-project event logic intact.
-- pg_net's default deadline (5 s) can expire during a function cold start.
do $$
declare
  fn regprocedure;
  definition text;
begin
  foreach fn in array array[
    'public.notify_partner_push_on_calendar_insert()'::regprocedure,
    'public.notify_partner_push_on_shopping_insert()'::regprocedure,
    'public.send_og_calendar_event_reminders()'::regprocedure,
    'public._og_post_advance_reminder(text,text,uuid,text,date,text,uuid,uuid,text,boolean)'::regprocedure
  ] loop
    definition := pg_get_functiondef(fn);
    if position('timeout_milliseconds' in definition) = 0 then
      if position('net.http_post(' in definition) = 0 then
        raise exception 'Unexpected push function: %',fn;
      end if;
      execute replace(definition,'net.http_post(','net.http_post(timeout_milliseconds := 30000,');
    end if;
  end loop;
end $$;

-- These functions run through triggers and cron only.
revoke execute on function public.send_og_calendar_event_reminders(),
 public.send_og_calendar_advance_reminders(),
 public._og_post_advance_reminder(text,text,uuid,text,date,text,uuid,uuid,text,boolean)
 from public, anon, authenticated;
revoke all on public.og_push_config, public.calendar_event_reminder_log from public,anon,authenticated;

create or replace function public.reset_calendar_notification() returns trigger
language plpgsql set search_path='' as $$
begin
  if (new.event_date,new.event_time,new.recurrence) is distinct from
     (old.event_date,old.event_time,old.recurrence) then
    new.reminder_sent_at := null;
  end if;
  return new;
end $$;
drop trigger if exists reset_calendar_notification on public.calendar_events;
create trigger reset_calendar_notification before update of event_date,event_time,recurrence
on public.calendar_events for each row execute function public.reset_calendar_notification();

-- Use one generic lock-screen message for a due reminder. Its body stays in OG Life.
create or replace function public.queue_og_alert(kind text, recipient uuid)
returns bigint language plpgsql security definer set search_path='' as $$
declare endpoint text; secret text;
begin
  select value into strict endpoint from public.og_push_config where key='edge_url';
  select value into strict secret from public.og_push_config where key='webhook_secret';
  if endpoint not like 'https://%.supabase.co/functions/v1/send-push-notification'
    or length(secret)<16 or secret like 'REPLACE%' then
    raise exception 'Push configuration is incomplete';
  end if;
  return net.http_post(
    url:=endpoint, timeout_milliseconds:=30000,
    headers:=jsonb_build_object('Content-Type','application/json','x-og-push-secret',secret),
    body:=jsonb_build_object('type',kind,'user_id',recipient)
  );
end $$;
revoke all on function public.queue_og_alert(text,uuid) from public,anon,authenticated;

-- No user-supplied recipient, title, URL or body. One test per account per minute.
create table if not exists public.og_push_tests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  queued_at timestamptz not null default now()
);
alter table public.og_push_tests add column if not exists request_id bigint;
alter table public.og_push_tests enable row level security;
revoke all on public.og_push_tests from public,anon,authenticated;
create or replace function public.request_test_push() returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  insert into public.og_push_tests(user_id) values(auth.uid())
  on conflict(user_id) do update set queued_at=now()
    where public.og_push_tests.queued_at <= now()-interval '1 minute';
  if not found then raise exception 'Wait one minute before testing again.'; end if;
  update public.og_push_tests set request_id=public.queue_og_alert('test',auth.uid())
    where user_id=auth.uid();
end $$;
revoke all on function public.request_test_push() from public,anon,authenticated;
grant execute on function public.request_test_push() to authenticated;

-- Only expose the caller's last test outcome. Never return webhook responses,
-- provider identifiers, request IDs or details of other subscriptions.
create or replace function public.push_test_status() returns text
language sql stable security definer set search_path='' as $$
  select case
    when r.timed_out then 'unknown'
    when r.status_code=200 then 'accepted'
    when r.status_code=422 then 'unsubscribed'
    when r.id is not null then 'failed'
    when t.queued_at < now()-interval '35 seconds' then 'unknown'
    else 'queued' end
  from public.og_push_tests t left join net._http_response r on r.id=t.request_id
  where t.user_id=auth.uid()
$$;
revoke all on function public.push_test_status() from public,anon,authenticated;
grant execute on function public.push_test_status() to authenticated;

alter table public.shared_entries add column if not exists push_queued_for timestamptz;
create index if not exists og_pending_reminder_due on public.shared_entries(due_at)
  where not done and due_at is not null;
create or replace function public.send_due_og_reminders() returns void
language plpgsql security definer set search_path='' as $$
declare entry record; recipient uuid;
begin
  -- Catch short cron interruptions without sending old overdue items on startup.
  for entry in select id,created_by,due_at from public.shared_entries
    where not done and due_at <= now() and due_at > now()-interval '15 minutes'
      and push_queued_for is distinct from due_at
    for update skip locked
  loop
    for recipient in select entry.created_by union
      select partner_id from public.partner_links where user_id=entry.created_by
    loop
      perform public.queue_og_alert('reminder', recipient);
    end loop;
    update public.shared_entries set push_queued_for=entry.due_at where id=entry.id;
  end loop;
end $$;
revoke all on function public.send_due_og_reminders() from public,anon,authenticated;

-- Internal queue bookkeeping must not appear as a partner edit.
drop trigger if exists log_entries on public.shared_entries;
create trigger log_entries after insert or update of body,due_at,done on public.shared_entries
  for each row execute function public.record_space_activity();

select cron.schedule('og-shared-reminders','* * * * *','select public.send_due_og_reminders()');
commit;
