-- OG Life: an alert for a goal, at the time its bell is set to.
--
-- It goes to the person who wrote the goal, and to their linked partners only while it
-- is shared. A partner never learns that there is a private one, or what it says.
--
-- Deploy the matching send-push-notification function FIRST. Then run this after
-- goals.sql and push_queue.sql, and before publishing the app that has the bell: that
-- app cannot save a goal without the new column. Running goals.sql again takes away the
-- right to set a bell, so run this again after it.
-- Safe to run twice. Everything is in one transaction, and no goal changes.
-- To stop these alerts: select cron.unschedule('og-goal-alerts');
begin;

-- The new column makes everyone who opens their goals wait for a moment. If the
-- database is too busy for that, this stops and changes nothing.
set local lock_timeout = '5s';

-- Minutes from the start of the day a goal is for, so that the alert moves along with
-- it: -300 is 7 pm the evening before. For a week or a month they count from its first
-- day, and for an aim from the day to reach it by. Null for no alert.
alter table public.goals add column if not exists alert_minutes int;
-- By itself, as a table from before there were goals for a month stops at a week.
alter table public.goals drop constraint if exists goals_alert_minutes_check,
  add constraint goals_alert_minutes_check check (alert_minutes between -1440 and 44639);
grant insert (alert_minutes), update (alert_minutes) on public.goals to authenticated;
-- Whether an alert says what a private goal is. Someone else may see the lock screen.
alter table public.alert_settings add column if not exists goal_text boolean not null default false;

-- The same rules as isOn in src/lib/goals.ts, for a day or for the first day of a week
-- or a month. An aim is on the day to reach it by.
create or replace function private.goal_is_on(g public.goals, page date) returns boolean
language sql stable set search_path = '' as $$
  select case
    when g.kind = 'aim' then page = g.ends_on
    when g.kind = 'week' and extract(isodow from page) <> 1 then false
    when g.kind = 'month' and extract(day from page) <> 1 then false
    -- A date that cannot be counted from must not stop everybody's alerts.
    when page < g.starts_on or page > g.ends_on or not isfinite(g.starts_on) then false
    else case g.repeat
      when 'once' then page = g.starts_on
      when 'daily' then true
      when 'weekdays' then extract(isodow from page) < 6
      when 'weekends' then extract(isodow from page) > 5
      when 'weekly' then (page - g.starts_on) % 7 = 0
      when 'biweekly' then (page - g.starts_on) % 14 = 0
      -- The 31st is the last day of a shorter month. For a week, the one with the date in it.
      when 'monthly' then exists (
        select 1 from generate_series(0, case g.kind when 'week' then 6 else 0 end) n
        where extract(day from page + n) = least(extract(day from g.starts_on),
          extract(day from date_trunc('month', (page + n)::timestamp) + interval '1 month - 1 day')))
      end
    end
$$;

-- The alerts due after `since` and up to `until`, as nextAlert in src/lib/goalAlert.ts
-- gives them. None for what is ticked or left out.
create or replace function private.goal_alerts_between(since timestamptz, until timestamptz)
returns table (goal_id uuid, page date, due_at timestamptz)
language sql stable set search_path = '' as $$
  select g.id, p.page, t.due_at
  from (select coalesce((select value from public.og_push_config where key = 'time_zone'), 'UTC') as zone) z
  cross join public.goals g
  -- Only a week and a month have other days than their own. A change made on another phone
  -- meanwhile, or by an older app, can leave one behind. As alertOn in src/lib/goalAlert.ts.
  cross join lateral (select case
    when g.alert_minutes < 0 then g.alert_minutes + case when g.kind in ('week', 'month') then 1440 else 0 end
    when g.kind = 'month' then g.alert_minutes
    when g.kind = 'week' then g.alert_minutes % 10080
    else g.alert_minutes % 1440 end as minutes) m
  -- The days it can be for, and one more, as the clocks may have gone back. The 31st is up
  -- to three days sooner in a shorter month.
  cross join lateral (select (since at time zone z.zone - interval '1 minute' * m.minutes)::date as first,
    (until at time zone z.zone - interval '1 minute' * m.minutes)::date
      + case g.kind when 'month' then 4 else 1 end as last) d
  cross join lateral (select d.first + n as page from generate_series(0, d.last - d.first) n) p
  cross join lateral (select interval '1 minute' * case g.kind
    when 'month' then m.minutes % 1440
      + 1440 * least(m.minutes / 1440, (p.page + interval '1 month')::date - p.page - 1)
    else m.minutes end as bell) b
  -- On the night the clocks go back, half past one comes twice. This is the first one,
  -- as in the app.
  cross join lateral (select least((p.page + b.bell) at time zone z.zone,
    (p.page + b.bell - interval '1 hour') at time zone z.zone + interval '1 hour') as due_at) t
  where g.alert_minutes is not null and t.due_at > since and t.due_at <= until
    and private.goal_is_on(g, p.page)
    -- Once is once, whichever day it was ticked on.
    and not exists (select 1 from public.goal_checks c where c.goal_id = g.id
      and (c.occurrence = p.page or not c.skipped and (g.repeat = 'once' or g.kind = 'aim')))
$$;
revoke all on function private.goal_is_on(public.goals, date),
  private.goal_alerts_between(timestamptz, timestamptz) from public, anon, authenticated;

-- Runs every minute. Each run takes what is due since the one before, so nothing is
-- sent twice, and a bell set for a time that has just gone sends nothing. After an
-- interruption it goes back 15 minutes at most.
create or replace function public.send_og_goal_alerts() returns void
language plpgsql security definer set search_path = '' as $$
declare
  zone text := coalesce((select value from public.og_push_config where key = 'time_zone'), 'UTC');
  today date := (now() at time zone zone)::date;
  monday date := date_trunc('week', today::timestamp)::date;
  seen timestamptz;
begin
  -- The very first run only sets the time.
  insert into public.og_push_config(key, value) values ('goal_alerts_until', now()::text)
    on conflict (key) do nothing;
  if found then return; end if;
  -- A second run waits here until the first is done, and then sees its time.
  select value::timestamptz into seen from public.og_push_config where key = 'goal_alerts_until' for update;
  if seen >= now() then return; end if;
  update public.og_push_config set value = now()::text where key = 'goal_alerts_until';

  -- One alert for each person. People who are told exactly the same share a row.
  insert into public.og_push_queue(recipients, body)
  select array_agg(told.person order by told.person), told.body
  from (
    select p.id as person, jsonb_build_object('type', 'goals',
      -- After midnight "Tomorrow" is wrong, so a phone that is off until then gets none.
      'day_left', extract(epoch from (today + 1)::timestamp at time zone zone - now())::int,
      'when', case when count(distinct coalesce(w.word, '')) = 1 then min(w.word) end,
      -- For a month it is only the 1st, and today is a better page to open.
      'date', case when count(distinct a.page) = 1 then min(a.page) filter (where g.kind <> 'month') end,
      -- Others may see the lock screen too. So what a private goal says is left out,
      -- unless this person chose to see it, and it is only counted.
      'items', coalesce(jsonb_path_query_array(
        jsonb_agg(jsonb_strip_nulls(jsonb_build_object('title', g.title, 'aim', case g.kind when 'aim' then true end))
          order by a.due_at, g.position, g.id) filter (where g.shared or s.goal_text), '$[0 to 2]'), '[]'),
      'count', count(*)) as body
    from private.goal_alerts_between(greatest(seen, now() - interval '15 minutes'), now()) a
    join public.goals g on g.id = a.goal_id
    -- A private goal is for nobody but the person who wrote it.
    cross join lateral unnest(case when g.shared then public.og_household(g.created_by)
      else array[g.created_by] end) p(id)
    left join public.alert_settings s on s.user_id = p.id
    cross join lateral (select case
      when g.kind = 'week' then case a.page when monday then 'this_week' end
      when g.kind = 'month' then null
      else case a.page when today then 'today' when today + 1 then 'tomorrow' end end as word) w
    group by p.id) told
  group by told.body;
  -- At once, or a goal that is ticked or locked in the next minute would still be sent.
  perform public.send_queued_og_alerts();
end $$;
revoke all on function public.send_og_goal_alerts() from public, anon, authenticated;
select cron.schedule('og-goal-alerts', '* * * * *', 'select public.send_og_goal_alerts()');

commit;
notify pgrst, 'reload schema';
