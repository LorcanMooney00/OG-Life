-- OG Life: goals, for a day, any day of a week or a month, or to aim for. Each is for
-- the person who wrote it, and for their linked partners only while it is shared.
--
-- Run after usage_limits.sql, and before publishing the app that has a Goals book.
-- Safe to run twice. Everything is in one transaction, and nothing that is already
-- there changes, except that space_version() gives one more answer.
--
-- No activity line ever mentions a goal. Its alerts are in goal_alerts.sql, and what its
-- brick pictures need is in bricks.sql. Both have to be run again after this.
begin;

-- New tables that belong to accounts make sign-ins wait for a moment. If the
-- database is too busy for that, this stops and changes nothing.
set local lock_timeout = '5s';

create table if not exists public.goals (
  id uuid primary key, -- the app picks it, so a goal sent twice is one goal
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 240),
  shared boolean not null default false,
  kind text not null,
  -- Its first day, the Monday of its first week, the 1st of its first month, or the day
  -- an aim was set.
  starts_on date not null,
  repeat text not null default 'once' check (repeat in
    ('once', 'daily', 'weekdays', 'weekends', 'weekly', 'biweekly', 'monthly')),
  -- The last day it comes round, or the day to reach an aim by.
  ends_on date,
  position double precision not null
);
create index if not exists goals_by on public.goals (created_by);
-- By itself, as a table from before there were goals for a month has the older rule.
alter table public.goals drop constraint if exists goals_kind_check,
  add constraint goals_kind_check check (kind in ('day', 'week', 'month', 'aim'));

-- The days, or the first days of the weeks or months, it is ticked on and those it is
-- left out of.
create table if not exists public.goal_checks (
  goal_id uuid not null references public.goals(id) on delete cascade,
  occurrence date not null,
  skipped boolean not null default false,
  checked_by uuid default auth.uid() references auth.users(id) on delete set null,
  primary key (goal_id, occurrence)
);
create index if not exists goal_checks_by on public.goal_checks (checked_by);

-- Only what the app sends, so nobody can say who wrote a goal or who ticked it.
alter table public.goals enable row level security;
alter table public.goal_checks enable row level security;
revoke all on public.goals, public.goal_checks from public, anon, authenticated;
grant select, delete,
  insert (id, title, shared, kind, starts_on, repeat, ends_on, position),
  update (title, shared, kind, starts_on, repeat, ends_on, position)
  on public.goals to authenticated;
grant select, delete, insert (goal_id, occurrence, skipped)
  on public.goal_checks to authenticated;

drop policy if exists goals_read on public.goals;
create policy goals_read on public.goals for select to authenticated
  using (created_by = any ((select private.my_people())::uuid[])
    and (shared or created_by = (select auth.uid())));
drop policy if exists goals_add on public.goals;
create policy goals_add on public.goals for insert to authenticated
  with check (created_by = (select auth.uid()));
-- True before and after, so a partner can change a shared goal but not make it private.
drop policy if exists goals_change on public.goals;
create policy goals_change on public.goals for update to authenticated
  using (created_by = any ((select private.my_people())::uuid[])
    and (shared or created_by = (select auth.uid())))
  with check (created_by = any ((select private.my_people())::uuid[])
    and (shared or created_by = (select auth.uid())));
drop policy if exists goals_remove on public.goals;
create policy goals_remove on public.goals for delete to authenticated
  using (created_by = any ((select private.my_people())::uuid[])
    and (shared or created_by = (select auth.uid())));

-- Whoever can see a goal can read, add and remove its ticks: the inner query is itself
-- filtered by the rules above. A list of all the goals, as checks_read has for events,
-- would be gone through again for every goal that is loaded.
drop policy if exists goal_checks_follow on public.goal_checks;
create policy goal_checks_follow on public.goal_checks for all to authenticated
  using (exists (select 1 from public.goals g where g.id = goal_checks.goal_id));

drop trigger if exists og_cap_rows on public.goals;
create trigger og_cap_rows after insert on public.goals
  referencing new table as added for each statement execute function
  public.og_cap_rows('created_by', '10000', 'You have 10,000 goals. Erase some old ones, then try again.');
drop trigger if exists og_cap_rows on public.goal_checks;
create trigger og_cap_rows after insert on public.goal_checks
  referencing new table as added for each statement execute function
  public.og_cap_rows('checked_by', '50000', 'You’ve ticked off too many goals. Erase some old ones, then try again.');

-- As in usage_limits.sql, with 'goals' added. The other answers must stay the same to
-- the letter, or every phone would download everything again.
create or replace function public.space_version() returns jsonb
language sql stable security invoker set search_path = '' as $$
  -- Linking or unlinking someone changes every answer.
  with people as materialized (
    select array(select unnest(private.my_people()) order by 1)::text as ids)
  select jsonb_build_object(
    'calendar', (select md5((select ids from people) || count(*) || ':' ||
        coalesce(sum(hashtextextended(e::text, 0)), 0)) from public.calendar_events e),
    'shopping', (select md5((select ids from people) || count(*) || ':' ||
        coalesce(sum(hashtextextended(i::text, 0)), 0)) from public.shopping_items i),
    'goals', md5((select ids from people) ||
        (select count(*) || ':' || coalesce(sum(hashtextextended(g::text, 0)), 0)
         from public.goals g) || ':' ||
        (select count(*) || ':' || coalesce(sum(hashtextextended(
           c.goal_id || ':' || c.occurrence || ':' || c.skipped, 0)), 0)
         from public.goal_checks c)),
    'notes', (select md5((select ids from people) || count(*) || ':' ||
        coalesce(sum(hashtextextended(n::text, 0)), 0)) from public.shared_entries n),
    'ticks', (select md5((select ids from people) || count(*) || ':' ||
        coalesce(sum(hashtextextended(c.event_id || ':' || c.occurrence, 0)), 0))
        from public.event_checks c),
    -- The same 30 lines the app shows.
    'activity', (select md5((select ids from people) ||
        coalesce(string_agg(a.id::text, ',' order by a.created_at desc, a.id), ''))
        from (select id, created_at from public.space_activity
              order by created_at desc, id limit 30) a),
    'people', md5((select ids from people) ||
        (select coalesce(string_agg(p.id || ':' || p.updated_at, ',' order by p.id), '')
         from public.user_profiles p) ||
        (select coalesce(string_agg(v::text, ',' order by v.other_id), '')
         from public.space_invitations() v)))
$$;

commit;
notify pgrst, 'reload schema';
