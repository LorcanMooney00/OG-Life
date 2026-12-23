-- OG Life: things added together become one alert, and a failed alert is tried
-- again instead of being lost.
--
-- Deploy the matching send-push-notification function FIRST: it understands both
-- the old requests and these. Then run this after notification_delivery.sql.
-- Safe to run twice. Deletes nothing but its own finished alerts. Running
-- push_partner_alerts.sql afterwards would bring back one alert for each item.
begin;

-- Event times are the couple's own clock, but the database keeps UTC. Without
-- this, a reminder for 7 pm in summer is an hour late, after the event started.
insert into public.og_push_config(key, value) values ('time_zone', 'Europe/Dublin')
  on conflict (key) do nothing;

-- One row is one notification. Its id is also the OneSignal idempotency key, so a
-- retry can never arrive twice. A row is deleted once its outcome is known.
create table if not exists public.og_push_queue (
  id uuid primary key default gen_random_uuid(),
  recipients uuid[] not null,
  body jsonb not null,
  ids uuid[],                       -- new items or events, named when it is sent
  created_at timestamptz not null default now(),
  send_after timestamptz not null default now(),
  attempts int not null default 0,
  request_id bigint
);
alter table public.og_push_queue enable row level security;
revoke all on public.og_push_queue from public, anon, authenticated;

-- What was deleted in the last ten minutes. Pressing Undo adds the same row again,
-- which is not news to anybody.
create table if not exists public.og_recently_removed (
  id uuid primary key,
  removed_at timestamptz not null default now()
);
alter table public.og_recently_removed enable row level security;
revoke all on public.og_recently_removed from public, anon, authenticated;
create or replace function public.note_removed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.og_recently_removed(id) select id from removed
    on conflict (id) do update set removed_at = now();
  return null;
exception when others then
  raise warning 'og push: %', sqlerrm;
  return null;
end $$;
revoke all on function public.note_removed() from public, anon, authenticated;
drop trigger if exists og_note_removed on public.shopping_items;
create trigger og_note_removed after delete on public.shopping_items
  referencing old table as removed for each statement execute function public.note_removed();
drop trigger if exists og_note_removed on public.calendar_events;
create trigger og_note_removed after delete on public.calendar_events
  referencing old table as removed for each statement execute function public.note_removed();

-- Things added within 45 seconds of each other become one notification, sent
-- at most 3 minutes after the first. A failed alert must never undo a save.
create or replace function public.queue_partner_alert() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  kind text := case tg_table_name when 'shopping_items' then 'shopping' else 'event' end;
  partner record;
begin
  for partner in
    select l.partner_id as id, array_agg(n.id) as added_ids
    from added n join public.partner_links l on l.user_id = n.created_by
    where not exists (select 1 from public.og_recently_removed r
      where r.id = n.id and r.removed_at > now() - interval '10 minutes')
    group by l.partner_id
  loop
    update public.og_push_queue q
      set ids = q.ids || partner.added_ids,
          send_after = least(now() + interval '45 seconds', q.created_at + interval '3 minutes')
      where q.recipients = array[partner.id] and q.body->>'type' = kind
        and q.ids is not null and q.attempts = 0;
    if not found then
      insert into public.og_push_queue(recipients, body, ids, send_after)
      values (array[partner.id], jsonb_build_object('type', kind), partner.added_ids, now() + interval '45 seconds');
    end if;
  end loop;
  return null;
exception when others then
  raise warning 'og push: %', sqlerrm;
  return null;
end $$;
revoke all on function public.queue_partner_alert() from public, anon, authenticated;

drop trigger if exists on_shopping_item_partner_push on public.shopping_items;
create trigger on_shopping_item_partner_push after insert on public.shopping_items
  referencing new table as added for each statement execute function public.queue_partner_alert();
drop trigger if exists on_calendar_event_partner_push on public.calendar_events;
create trigger on_calendar_event_partner_push after insert on public.calendar_events
  referencing new table as added for each statement execute function public.queue_partner_alert();

-- Everyone who can see something its creator made: the creator and linked partners.
create or replace function public.og_household(owner uuid) returns uuid[]
language sql stable set search_path='' as $$
  select array_agg(id) from (select owner as id union
    select partner_id from public.partner_links where user_id = owner) people
$$;
revoke all on function public.og_household(uuid) from public, anon, authenticated;

-- Sends what is waiting, and checks what was sent 2 minutes ago. Three attempts at
-- most, none after 15 minutes. Handler replies: 200 accepted, 422 no device,
-- 400/401 will never work. Anything else (busy, down, over quota, no reply) is retried.
create or replace function public.send_queued_og_alerts() returns void
language plpgsql security definer set search_path='' as $$
declare
  q record; code int; names text[]; total int; day date; clock text; extra jsonb;
  endpoint text; secret text; served text[] := '{}';
begin
  select value into strict endpoint from public.og_push_config where key='edge_url';
  select value into strict secret from public.og_push_config where key='webhook_secret';
  delete from public.og_recently_removed where removed_at < now() - interval '10 minutes';
  for q in select * from public.og_push_queue where send_after <= now()
    order by created_at limit 500 for update skip locked
  loop
    code := null;
    if q.request_id is not null then
      select r.status_code into code from net._http_response r where r.id = q.request_id;
    end if;
    if code in (200, 400, 401, 422) or q.attempts >= 3
       or q.created_at < now() - interval '15 minutes' then
      if code is distinct from 200 and code is distinct from 422 then
        raise warning 'og push: gave up on a % alert, last status %', q.body->>'type', code;
      end if;
      delete from public.og_push_queue where id = q.id;
      continue;
    end if;
    -- One alert a minute for the same people. The provider switches alerts off for
    -- the whole app if too many go out at once.
    continue when q.recipients::text = any(served);
    extra := '{}';
    if q.ids is not null then
      -- Anything deleted or bought while waiting is no longer news.
      if q.body->>'type' = 'shopping' then
        select array_agg(s.item_name order by s.sort_order, s.created_at), count(*) into names, total
          from public.shopping_items s where s.id = any(q.ids) and not s.purchased;
      else
        select array_agg(e.title order by e.event_date, e.event_time), count(*), min(e.event_date), min(e.event_time)
          into names, total, day, clock from public.calendar_events e where e.id = any(q.ids);
      end if;
      if total = 0 then delete from public.og_push_queue where id = q.id; continue; end if;
      extra := jsonb_build_object('names', to_jsonb(names[1:3]), 'count', total);
      if total = 1 and q.body->>'type' = 'event' then
        extra := extra || jsonb_build_object('event_date', day, 'event_time', clock);
      end if;
    end if;
    update public.og_push_queue set attempts = attempts + 1, send_after = now() + interval '2 minutes',
      request_id = net.http_post(url := endpoint, timeout_milliseconds := 30000,
        headers := jsonb_build_object('Content-Type','application/json','x-og-push-secret',secret),
        body := q.body || extra || jsonb_build_object('user_ids', to_jsonb(q.recipients), 'key', q.id))
      where id = q.id;
    served := served || q.recipients::text;
  end loop;
end $$;
revoke all on function public.send_queued_og_alerts() from public, anon, authenticated;

create or replace function public.send_due_og_reminders() returns void
language plpgsql security definer set search_path='' as $$
begin
  -- Catch short interruptions without sending old overdue items on startup. The
  -- alert carries no detail, so one is enough however many are due.
  with due as (
    update public.shared_entries set push_queued_for = due_at where id in (
      select id from public.shared_entries
      where not done and due_at <= now() and due_at > now() - interval '15 minutes'
        and push_queued_for is distinct from due_at
      for update skip locked)
    returning created_by)
  insert into public.og_push_queue(recipients, body)
    select public.og_household(created_by), '{"type":"reminder"}' from due group by created_by;
  perform public.send_queued_og_alerts();
end $$;
revoke all on function public.send_due_og_reminders() from public, anon, authenticated;

-- Sent up to 35 and no later than 5 minutes ahead, so a short cron interruption
-- delays a reminder instead of losing it. One unreadable time cannot stop the rest.
create or replace function public.send_og_calendar_event_reminders() returns void
language plpgsql security definer set search_path='' as $$
declare
  ev record;
  zone text := coalesce((select value from public.og_push_config where key='time_zone'), 'UTC');
begin
  for ev in
    select e.id, e.title, e.event_date, e.event_time, e.created_by from public.calendar_events e
    where e.recurrence = 'none' and e.reminder_sent_at is null
      and e.event_date between current_date - 1 and current_date + 2
      and e.created_at < now() - interval '10 minutes'
      and case when e.event_time ~ '^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$'
        then (e.event_date + e.event_time::time) at time zone zone
             between now() + interval '5 minutes' and now() + interval '35 minutes' end
    for update skip locked
  loop
    insert into public.og_push_queue(recipients, body) values (public.og_household(ev.created_by),
      jsonb_build_object('type','event','reminder_kind','30min','title',ev.title,
        'event_date',ev.event_date,'event_time',ev.event_time));
    update public.calendar_events set reminder_sent_at = now() where id = ev.id;
  end loop;
end $$;
revoke all on function public.send_og_calendar_event_reminders() from public, anon, authenticated;

-- Day-before and week-before notices use the same queue. Running at 09:00, 10:00,
-- 11:00 and 12:00 UTC covers a missed run; the reminder log stops repeats.
create or replace function public._og_post_advance_reminder(
  p_base_url text, p_secret text, p_event_id uuid, p_title text, p_target_date date, p_event_time text,
  p_created_by uuid, p_target_user uuid, p_kind text, p_is_anniversary boolean
) returns void language sql security definer set search_path='' as $$
  insert into public.og_push_queue(recipients, body) values (array[p_target_user], jsonb_build_object(
    'type','event','reminder_kind',p_kind,'title',p_title,'event_date',p_target_date,
    'event_time',p_event_time,'is_anniversary',p_is_anniversary))
$$;
select cron.schedule('og-calendar-advance-reminders', '0 9-12 * * *', 'select public.send_og_calendar_advance_reminders()');
commit;
