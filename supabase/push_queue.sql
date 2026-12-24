-- OG Life: which alerts are sent, to whom and when. Things added together become
-- one alert, and a failed alert is tried again instead of being lost.
--
--   soon       about half an hour before anything with a time, repeating or not
--   tomorrow   one summary at 7 pm, only when something is on (daily plans left out)
--   birthdays  a week before anything yearly
--   plans      a partner added, moved or cancelled something still to come
--   shopping   a partner added to the list
--   notes      a partner left a note
--   reminders  a reminder is due
--
-- Each person can turn each kind off. "soon" and "tomorrow" go only to the person a
-- plan is for. News from a partner waits from 10 pm until 8 am, unless it changes
-- something that starts before noon.
--
-- What is ticked off needs no alert. Of something that repeats, that is only the day
-- that was ticked.
--
-- A to-do is for a whole week and not for a day, so only "plans" mentions it. It is
-- still to come until that Sunday, and carrying it over afterwards is not news.
--
-- Deploy the matching send-push-notification function FIRST: it understands both
-- the old requests and these. Then run this after event_checks.sql,
-- notification_delivery.sql and week_plans.sql.
-- Safe to run twice. Deletes nothing but its own finished alerts. Running
-- push_partner_alerts.sql afterwards would bring back one alert for each item, and
-- either calendar reminder script would bring back the older reminders.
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
-- For plans: each one's id, and how it was before the first change (null if new).
alter table public.og_push_queue add column if not exists changes jsonb;
alter table public.og_push_queue enable row level security;
revoke all on public.og_push_queue from public, anon, authenticated;

-- No row means the defaults. Applies to every device the person uses.
create table if not exists public.alert_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  soon boolean not null default true,
  tomorrow boolean not null default true,
  birthdays boolean not null default true,
  plans boolean not null default true,
  shopping boolean not null default true,
  notes boolean not null default true,
  reminders boolean not null default true,
  reminder_text boolean not null default false,
  quiet_nights boolean not null default true
);
alter table public.alert_settings enable row level security;
revoke all on public.alert_settings from public, anon, authenticated;
grant select, insert, update on public.alert_settings to authenticated;
drop policy if exists alert_settings_own on public.alert_settings;
create policy alert_settings_own on public.alert_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Everyone who can see something its creator made: the creator and linked partners.
create or replace function public.og_household(owner uuid) returns uuid[]
language sql stable set search_path='' as $$
  select array_agg(id) from (select owner as id union
    select partner_id from public.partner_links where user_id = owner) people
$$;
revoke all on function public.og_household(uuid) from public, anon, authenticated;

create schema if not exists private;
create or replace function private.who_wants(people uuid[], kind text) returns uuid[]
language sql stable set search_path='' as $$
  select coalesce(array_agg(p.id order by p.id), '{}') from unnest(people) p(id)
  left join public.alert_settings s on s.user_id = p.id
  where coalesce((to_jsonb(s)->>kind)::boolean, true)
$$;
-- The person a plan is for, or everyone when it is for both.
create or replace function private.plan_people(e public.calendar_events) returns uuid[]
language sql stable set search_path='' as $$
  select case when e.assigned_to = any(h.people) then array[e.assigned_to] else h.people end
  from (select public.og_household(e.created_by) as people) h
$$;
-- The same rules as expandEventInRange in src/lib/calendarOccurrences.ts.
create or replace function private.occurs_on(e public.calendar_events, d date) returns boolean
language sql stable set search_path='' as $$
  select case coalesce(e.recurrence, 'none')
    when 'none' then d = e.event_date
    else d >= e.event_date and (e.recurrence_end_date is null or d <= e.recurrence_end_date)
      and case e.recurrence
        when 'daily' then true
        when 'weekly' then (d - e.event_date) % 7 = 0
        when 'biweekly' then (d - e.event_date) % 14 = 0
        when 'every4weeks' then (d - e.event_date) % 28 = 0
        -- The 31st falls back to the last day of a shorter month.
        when 'monthly' then extract(day from d) = least(extract(day from e.event_date),
          extract(day from date_trunc('month', d::timestamp) + interval '1 month - 1 day'))
        when 'yearly' then extract(month from d) = extract(month from e.event_date)
          and extract(day from d) = least(extract(day from e.event_date),
            extract(day from date_trunc('month', d::timestamp) + interval '1 month - 1 day'))
        else false end
    end
$$;
-- A to-do, for any day of its week. One that has been given a time is not: see
-- week_plans.sql. The brackets in "(e)" are for the message when that has not been
-- run: with them it names the missing column.
create or replace function private.for_week(e public.calendar_events) returns boolean
language sql stable set search_path='' as $$
  select coalesce((e).for_week, false) and coalesce(e.event_time, '') = ''
$$;
-- The next day it is on. For a to-do, the Monday of the next week it is for, as in
-- src/lib/weekPlans.ts, and the week it is now counts to the end.
create or replace function private.next_date(e public.calendar_events, since date) returns date
language sql stable set search_path='' as $$
  select case when private.for_week(e) then date_trunc('week', found.day::timestamp)::date else found.day end
  from (select case when private.for_week(e) then date_trunc('week', since::timestamp)::date else since end as day) start
  cross join lateral (select case when coalesce(e.recurrence, 'none') = 'none'
    then case when e.event_date >= start.day then e.event_date end
    else (select min(greatest(start.day, e.event_date) + n) from generate_series(0, 366) n
      where private.occurs_on(e, greatest(start.day, e.event_date) + n)) end as day) found
$$;
-- Ticked off for that day. What does not repeat is ticked without one, as in tickId
-- in src/lib/eventChecks.ts.
create or replace function private.ticked_off(e public.calendar_events, d date) returns boolean
language sql stable set search_path='' as $$
  select exists (select 1 from public.event_checks t where t.event_id = e.id
    and t.occurrence = case when coalesce(e.recurrence, 'none') = 'none' then '' else to_char(d, 'YYYY-MM-DD') end)
$$;
-- Null for an all-day plan, and for a time that cannot be read.
create or replace function private.starts_at(d date, clock text) returns timestamp
language sql stable set search_path='' as $$
  select case when clock ~ '^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$' then d + clock::time end
$$;
revoke all on function private.who_wants(uuid[], text), private.plan_people(public.calendar_events),
  private.occurs_on(public.calendar_events, date), private.for_week(public.calendar_events),
  private.next_date(public.calendar_events, date), private.ticked_off(public.calendar_events, date),
  private.starts_at(date, text)
  from public, anon, authenticated;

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

-- Things added within 45 seconds of each other become one notification, sent
-- at most 3 minutes after the first. A failed alert must never undo a save.
create or replace function public.queue_partner_alert() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  kind text := case tg_table_name when 'shopping_items' then 'shopping' else 'notes' end;
  news record;
begin
  for news in
    select p.id as person, n.created_by as actor, array_agg(n.id) as added_ids
    from added n join (
      select o.id as owner, unnest(private.who_wants(public.og_household(o.id), kind)) as id
      from (select distinct created_by as id from added) o) p on p.owner = n.created_by
    where p.id <> n.created_by
      -- A reminder is announced when it is due, not when it is written.
      and to_jsonb(n)->>'due_at' is null
      and not exists (select 1 from public.og_recently_removed r
        where r.id = n.id and r.removed_at > now() - interval '10 minutes')
    group by p.id, n.created_by
  loop
    update public.og_push_queue q
      set ids = q.ids || news.added_ids,
          send_after = least(now() + interval '45 seconds', q.created_at + interval '3 minutes')
      where q.recipients = array[news.person] and q.body->>'type' = kind
        and q.body->>'by' = news.actor::text and q.attempts = 0;
    if not found then
      insert into public.og_push_queue(recipients, body, ids, send_after)
      values (array[news.person], jsonb_build_object('type', kind, 'by', news.actor), news.added_ids,
        now() + interval '45 seconds');
    end if;
  end loop;
  return null;
exception when others then
  raise warning 'og push: %', sqlerrm;
  return null;
end $$;
revoke all on function public.queue_partner_alert() from public, anon, authenticated;

-- Remembers how each plan was before the first change. What to say is worked out
-- when the alert is sent, so a plan moved and moved back, or deleted and brought
-- back with Undo, is not mentioned at all.
create or replace function public.queue_plan_changes() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  touched jsonb;
  news record;
begin
  if tg_op = 'INSERT' then
    select jsonb_agg(jsonb_build_object('id', n.id, 'owner', n.created_by, 'was', null)) into touched from added n;
    actor := coalesce(actor, (select created_by from added limit 1));
  elsif tg_op = 'DELETE' then
    select jsonb_agg(jsonb_build_object('id', o.id, 'owner', o.created_by, 'was', to_jsonb(o) - 'notes')) into touched from was o;
  else
    select jsonb_agg(jsonb_build_object('id', o.id, 'owner', o.created_by, 'was', to_jsonb(o) - 'notes')) into touched
      from was o join added n on n.id = o.id
      where (o.event_date, o.event_time, o.for_week) is distinct from (n.event_date, n.event_time, n.for_week);
    -- A new time deserves its own reminder.
    delete from public.calendar_event_reminder_log l
      where l.kind = '30min' and l.event_id in (select (t->>'id')::uuid from jsonb_array_elements(touched) t);
  end if;
  -- Nobody is signed in when an account is deleted or a script tidies up.
  if touched is null or actor is null then return null; end if;
  for news in
    select p.id as person, jsonb_object_agg(t->>'id', t->'was') as changes
    from jsonb_array_elements(touched) t join (
      select o.id as owner, unnest(private.who_wants(public.og_household(o.id), 'plans')) as id
      from (select distinct (x->>'owner')::uuid as id from jsonb_array_elements(touched) x) o
    ) p on p.owner = (t->>'owner')::uuid
    where p.id <> actor group by p.id
  loop
    update public.og_push_queue q
      set changes = news.changes || q.changes, -- the earliest state is kept
          send_after = least(now() + interval '45 seconds', q.created_at + interval '3 minutes')
      where q.recipients = array[news.person] and q.body->>'type' = 'plans'
        and q.body->>'by' = actor::text and q.attempts = 0;
    if not found then
      insert into public.og_push_queue(recipients, body, changes, send_after)
      values (array[news.person], jsonb_build_object('type', 'plans', 'by', actor), news.changes,
        now() + interval '45 seconds');
    end if;
  end loop;
  return null;
exception when others then
  raise warning 'og push: %', sqlerrm;
  return null;
end $$;
revoke all on function public.queue_plan_changes() from public, anon, authenticated;

drop trigger if exists on_shopping_item_partner_push on public.shopping_items;
create trigger on_shopping_item_partner_push after insert on public.shopping_items
  referencing new table as added for each statement execute function public.queue_partner_alert();
drop trigger if exists on_note_partner_push on public.shared_entries;
create trigger on_note_partner_push after insert on public.shared_entries
  referencing new table as added for each statement execute function public.queue_partner_alert();
drop trigger if exists on_calendar_event_partner_push on public.calendar_events;
create trigger on_calendar_event_partner_push after insert on public.calendar_events
  referencing new table as added for each statement execute function public.queue_plan_changes();
drop trigger if exists on_plan_moved on public.calendar_events;
create trigger on_plan_moved after update on public.calendar_events
  referencing old table as was new table as added for each statement execute function public.queue_plan_changes();
drop trigger if exists on_plan_cancelled on public.calendar_events;
create trigger on_plan_cancelled after delete on public.calendar_events
  referencing old table as was for each statement execute function public.queue_plan_changes();
-- Anything already waiting in the older form.
update public.og_push_queue set body = '{"type":"plans"}', ids = null,
    changes = (select jsonb_object_agg(i, null) from unnest(ids) i)
  where body->>'type' = 'event' and ids is not null;

-- Sends what is waiting, and checks what was sent 2 minutes ago. Three attempts at
-- most, and nothing about a set time after 15 minutes. Handler replies: 200 accepted,
-- 422 no device, 400/401 will never work. Anything else (busy, down, over quota, no
-- reply) is retried.
create or replace function public.send_queued_og_alerts() returns void
language plpgsql security definer set search_path='' as $$
declare
  q record; code int; names text[]; total int; extra jsonb; items jsonb; action text; urgent boolean; to_dos boolean;
  endpoint text; secret text; served uuid[] := '{}'; news boolean;
  zone text := coalesce((select value from public.og_push_config where key='time_zone'), 'UTC');
  clock timestamp := now() at time zone zone;
  morning timestamp := (clock + interval '2 hours')::date + time '08:00';
  night boolean := clock::time >= '22:00' or clock::time < '08:00';
begin
  select value into strict endpoint from public.og_push_config where key='edge_url';
  select value into strict secret from public.og_push_config where key='webhook_secret';
  delete from public.og_recently_removed where removed_at < now() - interval '10 minutes';
  for q in select * from public.og_push_queue where send_after <= now()
    order by body->>'type' in ('plans','shopping','notes'), created_at limit 500 for update skip locked
  loop
    code := null;
    news := q.body->>'type' in ('plans','shopping','notes');
    if q.request_id is not null then
      select r.status_code into code from net._http_response r where r.id = q.request_id;
    end if;
    if code in (200, 400, 401, 422) or q.attempts >= 3
       or q.created_at < now() - (case when news then interval '1 day' else interval '15 minutes' end) then
      if code is distinct from 200 and code is distinct from 422 then
        raise warning 'og push: gave up on a % alert, last status %', q.body->>'type', code;
      end if;
      delete from public.og_push_queue where id = q.id;
      continue;
    end if;
    -- One alert a minute for the same person. The provider switches alerts off for
    -- the whole app if too many go out at once.
    continue when q.recipients && served;
    extra := '{}'; urgent := false;
    if news then
      -- It may have waited all night: people can unlink or change their mind.
      if private.who_wants(q.recipients, q.body->>'type') = '{}' then
        delete from public.og_push_queue where id = q.id;
        continue;
      end if;
      if q.changes is not null then
        select jsonb_agg(jsonb_build_object('what', x.what, 'title', x.title, 'date', x.day, 'time', x.at,
              'recurrence', x.recurrence, 'is_anniversary', x.is_anniversary, 'for_week', x.for_week, 'for_you', x.for_you)
              order by x.place) filter (where x.place <= 3),
            count(*), case when count(distinct x.what) = 1 then min(x.what) end, coalesce(bool_or(x.hurry), false), coalesce(bool_and(x.to_do), false)
          into items, total, action, urgent, to_dos
        from (
          select case when o.id is null then 'added' when n.id is null then 'cancelled' else 'moved' end as what,
            coalesce(n.title, o.title) as title, coalesce(nxt.new_day, n.event_date, nxt.old_day) as day,
            case when n.id is null then o.event_time else n.event_time end as at,
            coalesce(n.recurrence, o.recurrence) as recurrence,
            coalesce(n.is_anniversary, o.is_anniversary, false) as is_anniversary,
            case when n.id is null then nxt.was_to_do else nxt.is_to_do end as for_week,
            coalesce(n.assigned_to = all(q.recipients), false) as for_you,
            case when o.id is null then nxt.is_to_do else nxt.was_to_do end as to_do, -- as the person knows it
            coalesce(private.starts_at(nxt.new_day, n.event_time) between clock and morning + interval '4 hours', false)
              or coalesce(private.starts_at(nxt.old_day, o.event_time) between clock and morning + interval '4 hours', false) as hurry,
            row_number() over (order by coalesce(nxt.new_day, n.event_date, nxt.old_day),
              coalesce(n.event_time, o.event_time) nulls first, coalesce(n.title, o.title)) as place
          from jsonb_each(q.changes) c
          left join public.calendar_events n on n.id = c.key::uuid
          left join lateral jsonb_populate_record(null::public.calendar_events, nullif(c.value, 'null'::jsonb)) o on true
          cross join lateral (select private.for_week(o) as was_to_do, private.for_week(n) as is_to_do,
            case when n.id is not null then private.next_date(n, clock::date) end as new_day,
            case when o.id is not null then private.next_date(o, clock::date) end as old_day) nxt
          -- Leaves out what is over, what never lasted, and what is back as it was. A to-do
          -- has moved only if its week has, and not if it was left over from one that ended.
          -- One ticked off while this waited is no longer news either, unless it repeats.
          where (nxt.new_day is not null or nxt.old_day is not null)
            and q.recipients <@ public.og_household(coalesce(n.created_by, o.created_by))
            and (o.id is null or n.id is null or case when nxt.was_to_do and nxt.is_to_do
              then nxt.old_day is not null and nxt.old_day is distinct from nxt.new_day
              else (nxt.was_to_do, o.event_date, o.event_time) is distinct from (nxt.is_to_do, n.event_date, n.event_time) end)
            and not (coalesce(n.recurrence, 'none') = 'none' and private.ticked_off(n, n.event_date))
        ) x;
        -- Only the database knows the couple's own clock, so it says which week this is,
        -- and how many seconds are left of it.
        extra := jsonb_build_object('items', items, 'count', total, 'what', action, 'to_dos', to_dos,
          'this_week', date_trunc('week', clock)::date,
          'week_left', extract(epoch from ((date_trunc('week', clock) + interval '1 week') at time zone zone) - now())::int);
      elsif q.body->>'type' = 'shopping' then
        -- Anything deleted or bought while waiting is no longer news.
        select array_agg(s.item_name order by s.sort_order, s.created_at), count(*) into names, total
          from public.shopping_items s where s.id = any(q.ids) and not s.purchased
            and q.recipients <@ public.og_household(s.created_by);
        extra := jsonb_build_object('names', to_jsonb(names[1:3]), 'count', total);
      else
        select count(*) into total from public.shared_entries n
          where n.id = any(q.ids) and q.recipients <@ public.og_household(n.created_by);
        extra := jsonb_build_object('count', total);
      end if;
      if total = 0 then delete from public.og_push_queue where id = q.id; continue; end if;
      if night and not urgent and q.attempts = 0 and private.who_wants(q.recipients, 'quiet_nights') <> '{}' then
        update public.og_push_queue set send_after = morning at time zone zone where id = q.id;
        continue;
      end if;
      -- Until someone picks a name, theirs is the start of their email address.
      extra := extra || jsonb_build_object('by', (select nullif(trim(p.username), '') from public.user_profiles p
        where p.id::text = q.body->>'by' and lower(p.username) <> lower(split_part(p.email, '@', 1))));
    end if;
    update public.og_push_queue set attempts = attempts + 1, send_after = now() + interval '2 minutes',
      request_id = net.http_post(url := endpoint, timeout_milliseconds := 30000,
        headers := jsonb_build_object('Content-Type','application/json','x-og-push-secret',secret),
        body := q.body || extra || jsonb_build_object('user_ids', to_jsonb(q.recipients), 'key', q.id))
      where id = q.id;
    served := served || q.recipients;
  end loop;
end $$;
revoke all on function public.send_queued_og_alerts() from public, anon, authenticated;

create or replace function public.send_due_og_reminders() returns void
language plpgsql security definer set search_path='' as $$
begin
  -- Catch short interruptions without sending old overdue items on startup. What the
  -- reminder says is included only for people who asked to see it.
  with due as (
    update public.shared_entries set push_queued_for = due_at where id in (
      select id from public.shared_entries
      where not done and due_at <= now() and due_at > now() - interval '15 minutes'
        and push_queued_for is distinct from due_at
      for update skip locked)
    returning created_by, body, due_at),
  told as (
    select o.created_by, coalesce(s.reminder_text, false) as shows, array_agg(p.id order by p.id) as people
    from (select distinct created_by from due) o
    cross join lateral unnest(private.who_wants(public.og_household(o.created_by), 'reminders')) p(id)
    left join public.alert_settings s on s.user_id = p.id
    group by 1, 2)
  insert into public.og_push_queue(recipients, body)
    select t.people, case when t.shows then jsonb_build_object('type', 'reminder',
      'names', to_jsonb((array_agg(left(d.body, 200) order by d.due_at))[1:3]), 'count', count(*))
      else '{"type":"reminder"}' end
    from told t join due d using (created_by) group by t.created_by, t.shows, t.people;
  perform public.send_queued_og_alerts();
end $$;
revoke all on function public.send_due_og_reminders() from public, anon, authenticated;

-- One alert at 7 pm listing tomorrow, or none when nothing is on. Every-day plans
-- are left out, or there would be an alert every evening of the year. So are to-dos,
-- which are for no day and would be listed every Sunday as if they were for Monday.
create or replace function public.send_og_tomorrow_summary() returns void
language plpgsql security definer set search_path='' as $$
declare
  clock timestamp := now() at time zone coalesce((select value from public.og_push_config where key='time_zone'), 'UTC');
  tomorrow date := clock::date + 1;
begin
  -- Two hours to catch up after an interruption, then it is left for the next day.
  if clock::time not between '19:00' and '21:00' then return; end if;
  insert into public.og_push_config as c (key, value) values ('summary_sent', clock::date::text)
    on conflict (key) do update set value = excluded.value where c.value <> excluded.value;
  if not found then return; end if;
  insert into public.og_push_queue(recipients, body)
  select array_agg(d.person order by d.person), jsonb_build_object('type', 'tomorrow', 'date', tomorrow,
    'items', jsonb_path_query_array(d.items, '$[0 to 2]'), 'count', d.total)
  from (
    select p.id as person, count(*) as total, jsonb_agg(jsonb_build_object('title', e.title, 'time', e.event_time,
      'is_anniversary', coalesce(e.is_anniversary, false)) order by private.starts_at(tomorrow, e.event_time) nulls first, e.title) as items
    from public.calendar_events e
    cross join lateral unnest(private.who_wants(private.plan_people(e), 'tomorrow')) p(id)
    where e.event_date <= tomorrow and e.recurrence is distinct from 'daily' and private.occurs_on(e, tomorrow)
      and not private.for_week(e) and not private.ticked_off(e, tomorrow)
    group by p.id) d
  group by d.items, d.total;
end $$;
revoke all on function public.send_og_tomorrow_summary() from public, anon, authenticated;

-- Runs every five minutes. Sent up to 35 and no later than 5 minutes ahead, so a short
-- interruption delays a reminder instead of losing it. Plans that start together
-- share one alert. One unreadable time cannot stop the rest.
create or replace function public.send_og_calendar_event_reminders() returns void
language plpgsql security definer set search_path='' as $$
declare
  zone text := coalesce((select value from public.og_push_config where key='time_zone'), 'UTC');
  today date := (now() at time zone zone)::date;
begin
  with due as (
    insert into public.calendar_event_reminder_log(event_id, occurrence_date, kind)
    select e.id, d.day, '30min' from public.calendar_events e cross join (values (today), (today + 1)) d(day)
    where e.event_date <= d.day and e.created_at < now() - interval '10 minutes'
      and private.starts_at(d.day, e.event_time) at time zone zone
        between now() + interval '5 minutes' and now() + interval '35 minutes'
      and private.occurs_on(e, d.day) and not private.ticked_off(e, d.day)
    on conflict do nothing returning event_id, occurrence_date)
  insert into public.og_push_queue(recipients, body)
  select array_agg(d.person order by d.person), jsonb_build_object('type', 'soon', 'date', d.day,
    'items', jsonb_path_query_array(d.items, '$[0 to 2]'), 'count', d.total)
  from (
    select p.id as person, min(due.occurrence_date) as day, count(*) as total,
      jsonb_agg(jsonb_build_object('title', e.title, 'time', e.event_time,
        'is_anniversary', coalesce(e.is_anniversary, false)) order by due.occurrence_date, e.event_time, e.title) as items
    from due join public.calendar_events e on e.id = due.event_id
    cross join lateral unnest(private.who_wants(private.plan_people(e), 'soon')) p(id)
    group by p.id) d
  group by d.items, d.day, d.total;
  begin
    perform public.send_og_tomorrow_summary();
  exception when others then
    raise warning 'og push: tomorrow summary: %', sqlerrm;
  end;
end $$;
revoke all on function public.send_og_calendar_event_reminders() from public, anon, authenticated;
-- One-off plans used to be marked on the plan itself.
insert into public.calendar_event_reminder_log(event_id, occurrence_date, kind)
  select id, event_date, '30min' from public.calendar_events where reminder_sent_at > now() - interval '1 hour'
  on conflict do nothing;

-- A week before anything yearly. Running at 09:00, 10:00, 11:00 and 12:00 UTC covers
-- a missed run; the log stops repeats. The day before is in the evening summary.
create or replace function public.send_og_calendar_advance_reminders() returns void
language plpgsql security definer set search_path='' as $$
declare
  day date := (now() at time zone coalesce((select value from public.og_push_config where key='time_zone'), 'UTC'))::date + 7;
begin
  with due as (
    insert into public.calendar_event_reminder_log(event_id, occurrence_date, kind)
    select e.id, day, 'week_before' from public.calendar_events e
    where e.recurrence = 'yearly' and private.occurs_on(e, day) and not private.ticked_off(e, day)
    on conflict do nothing returning event_id)
  insert into public.og_push_queue(recipients, body)
  select w.people, jsonb_build_object('type', 'event', 'reminder_kind', 'week_before', 'title', e.title,
    'event_date', day, 'event_time', e.event_time, 'is_anniversary', coalesce(e.is_anniversary, false))
  from due join public.calendar_events e on e.id = due.event_id
  cross join lateral (select private.who_wants(private.plan_people(e), 'birthdays') as people) w
  where w.people <> '{}';
end $$;
revoke all on function public.send_og_calendar_advance_reminders() from public, anon, authenticated;
select cron.schedule('og-calendar-advance-reminders', '0 9-12 * * *', 'select public.send_og_calendar_advance_reminders()');

-- Left over from the alerts this replaces. Each stops the script if still in use.
drop function if exists public.notify_partner_push_on_calendar_insert();
drop function if exists public.notify_partner_push_on_shopping_insert();
drop function if exists public._og_post_advance_reminder(text, text, uuid, text, date, text, uuid, uuid, text, boolean);
commit;
notify pgrst, 'reload schema';
