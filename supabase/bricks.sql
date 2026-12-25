-- OG Life: who ticked a goal, when, and whether the two of them did it together. The
-- brick pictures on the bookshelf are built from this, in the birthstone of each person.
--
-- Run after goals.sql and goal_alerts.sql, and before publishing the app that has the
-- brick pictures: that app cannot load a goal without the new columns. Running goals.sql
-- again takes away the rights that are given here, and the app would then lose new ticks
-- without a word, so run this again right after it.
-- Safe to run twice. Everything is in one transaction, and no goal or tick is added or
-- lost. Nobody wrote down when the ticks from before were made, so those all get the
-- moment this is first run. Copies of the app from before work with it.
--
-- Which stone is whose is set by hand, as no setting in the app does it. Until then the
-- app picks one for each. In the SQL editor, once for each person:
--   update public.user_profiles set stone = 'emerald' where email = 'someone@example.com';
begin;

-- The new columns make everyone who opens the app wait for a moment. If the database is
-- too busy for that, this stops and changes nothing.
set local lock_timeout = '5s';

alter table public.goal_checks
  add column if not exists together boolean not null default false,
  add column if not exists checked_at timestamptz not null default now();
-- Whoever can see a goal can say so on its ticks, by goal_checks_follow in goals.sql. Who
-- made a tick, and when, never changes.
grant insert (together, checked_by, checked_at), update (together) on public.goal_checks
  to authenticated;

-- A goal that moves to another day takes its ticks along as new ones, and so does Undo.
-- Those keep who made them and when, as the app says. But it can only name one of the two
-- people, and no time that is still to come.
create or replace function private.sign_tick() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.checked_by is null or new.checked_by <> all (private.my_people()) then
    new.checked_by := auth.uid();
  end if;
  new.checked_at := least(new.checked_at, now());
  return new;
end $$;
revoke all on function private.sign_tick() from public, anon, authenticated;
drop trigger if exists og_sign_tick on public.goal_checks;
create trigger og_sign_tick before insert on public.goal_checks
  for each row execute function private.sign_tick();

-- Both people read it with the rest of the profile. By the rules in schema.sql nobody can
-- change the profile of someone else.
alter table public.user_profiles
  add column if not exists stone text check (stone in ('emerald', 'ruby'));

-- As in goals.sql, but 'goals' looks at all there is to a tick. The other answers must
-- stay the same to the letter, or every phone would download everything again.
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
        (select count(*) || ':' || coalesce(sum(hashtextextended(c::text, 0)), 0)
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
