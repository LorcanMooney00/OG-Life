-- OG Life: less work and less data for every refresh, limits that no real couple
-- should meet, and a nightly tidy-up.
--
-- Run after event_checks.sql and notification_delivery.sql. Safe to run twice.
-- Everything is in one transaction: if the live database differs from these
-- files (a rule with another name, say), it stops and changes nothing.
--
-- It never touches events, shopping, notes, reminders, ticks, photos or accounts.
-- What it does delete is listed at section 5.
begin;

-- ---------------------------------------------------------------------------
-- 1. Access rules. Who can see and change what stays exactly the same, but the
--    list of people is worked out once for each request instead of once for each
--    row, so a refresh reads only the couple's own rows and not everybody's.
-- ---------------------------------------------------------------------------
-- Not an exposed schema, so nothing in it can be called through the API.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.my_people() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select array(select partner_id from public.partner_links where user_id = (select auth.uid()))
         || (select auth.uid())
$$;
revoke all on function private.my_people() from public, anon;
grant execute on function private.my_people() to authenticated; -- the rules need this

alter policy calendar_select_linked on public.calendar_events
  using (created_by = any ((select private.my_people())::uuid[]));
alter policy calendar_update_linked on public.calendar_events
  using (created_by = any ((select private.my_people())::uuid[]));
alter policy calendar_delete_linked on public.calendar_events
  using (created_by = any ((select private.my_people())::uuid[]));
alter policy shopping_select_linked on public.shopping_items
  using (created_by = any ((select private.my_people())::uuid[]));
alter policy shopping_update_linked on public.shopping_items
  using (created_by = any ((select private.my_people())::uuid[]));
alter policy shopping_delete_linked on public.shopping_items
  using (created_by = any ((select private.my_people())::uuid[]));
alter policy entries_read on public.shared_entries
  using (created_by = any ((select private.my_people())::uuid[]));
alter policy entries_change on public.shared_entries
  using (created_by = any ((select private.my_people())::uuid[]));
alter policy activity_read on public.space_activity
  using (owner_id = any ((select private.my_people())::uuid[])
     and actor    = any ((select private.my_people())::uuid[]));
alter policy user_profiles_select_self_or_partner on public.user_profiles
  using (id = any ((select private.my_people())::uuid[]));
-- The inner query is still filtered by the calendar rules, but runs once.
alter policy checks_read on public.event_checks
  using (event_id = any (array(select e.id from public.calendar_events e)));

alter policy partner_links_select_own on public.partner_links
  using ((select auth.uid()) in (user_id, partner_id));
alter policy partner_links_delete_own on public.partner_links
  using ((select auth.uid()) in (user_id, partner_id));
alter policy entries_remove on public.shared_entries
  using (created_by = (select auth.uid()));

-- Signed-out visitors need none of these. They only ever saw empty lists.
revoke all on public.user_profiles, public.partner_links, public.calendar_events,
  public.shopping_items, public.push_subscriptions from anon;
revoke execute on function public.calendar_events_for_month(date, date) from public, anon;

-- ---------------------------------------------------------------------------
-- 2. "Has anything changed?" One short answer for each list, so the app only
--    downloads the lists that differ. It runs as the person asking, so the
--    rules above decide what is counted.
-- ---------------------------------------------------------------------------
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
revoke all on function public.space_version() from public, anon;
grant execute on function public.space_version() to authenticated;

-- The app picks a new note's id, so a note saved twice after a lost reply is
-- one note and not two.
grant insert (id) on public.shared_entries to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Values. Checked only when new or changed, by a trigger: a CHECK constraint
--    would also refuse the reminder job's own update of an old row, and stop
--    that job for everybody.
-- ---------------------------------------------------------------------------
create or replace function public.og_check_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare adding boolean := tg_op = 'INSERT';
begin
  if tg_table_name = 'calendar_events' then
    -- The reminder job reads every event's time. One bad value stops it.
    if (adding or new.event_time is distinct from old.event_time)
       and new.event_time !~ '^(([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?)?$' then
      raise exception 'Choose a time between 00:00 and 23:59.';
    end if;
    if adding or new.event_date is distinct from old.event_date then
      if new.event_date not between '0001-01-01' and '9999-12-31' then
        raise exception 'Choose a date with a four-digit year.';
      end if;
      if (select count(*) from public.calendar_events
          where created_by = new.created_by and event_date = new.event_date) >= 100 then
        raise exception 'That day already has 100 events. Choose another day.';
      end if;
    end if;
  elsif tg_table_name = 'shared_entries' then
    if (adding or new.body is distinct from old.body) and char_length(new.body) > 2000 then
      raise exception 'Keep notes and reminders under 2,000 characters.';
    end if;
  else -- user_profiles
    -- The address always comes from the account. Otherwise one person could
    -- claim another's address and block their sign-up.
    new.email := coalesce((select u.email from auth.users u where u.id = new.id), new.email);
    if adding or new.username is distinct from old.username then
      new.username := left(new.username, 40);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists og_check_row on public.calendar_events;
create trigger og_check_row before insert or update of event_date, event_time
  on public.calendar_events for each row execute function public.og_check_row();
drop trigger if exists og_check_row on public.shared_entries;
create trigger og_check_row before insert or update of body
  on public.shared_entries for each row execute function public.og_check_row();
drop trigger if exists og_check_row on public.user_profiles;
create trigger og_check_row before insert or update of email, username
  on public.user_profiles for each row execute function public.og_check_row();

-- ---------------------------------------------------------------------------
-- 4. How much one account can add. No existing row is checked or changed, and an
--    account already over a limit keeps everything and can still edit and delete.
--    Work in the SQL editor is exempt.
-- ---------------------------------------------------------------------------
create or replace function public.og_cap_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare too_many boolean;
begin
  if auth.uid() is null then return null; end if;
  if (select count(*) from added) > 500 then
    raise exception 'That’s too much at once. Add up to 500 at a time.';
  end if;
  -- Arguments: the owner column, the limit, and what to tell the person.
  execute format(
    'select exists (select 1 from (select distinct %1$I as owner from added) a
       where (select count(*) from (select 1 from public.%2$I t
              where t.%1$I = a.owner limit %3$s + 1) counted) > %3$s)',
    tg_argv[0], tg_table_name, tg_argv[1]::int) into too_many;
  if too_many then raise exception '%', tg_argv[2]; end if;
  return null;
end $$;
create index if not exists event_checks_by on public.event_checks (checked_by);

drop trigger if exists og_cap_rows on public.calendar_events;
create trigger og_cap_rows after insert on public.calendar_events
  referencing new table as added for each statement execute function
  public.og_cap_rows('created_by', '5000', 'Your calendar is full. Delete some old events, then try again.');
drop trigger if exists og_cap_rows on public.shopping_items;
create trigger og_cap_rows after insert on public.shopping_items
  referencing new table as added for each statement execute function
  public.og_cap_rows('created_by', '5000', 'Your shopping list is full. Clear some bought items, then try again.');
drop trigger if exists og_cap_rows on public.shared_entries;
create trigger og_cap_rows after insert on public.shared_entries
  referencing new table as added for each statement execute function
  public.og_cap_rows('created_by', '2000', 'You have 2,000 notes and reminders. Delete some, then try again.');
drop trigger if exists og_cap_rows on public.event_checks;
create trigger og_cap_rows after insert on public.event_checks
  referencing new table as added for each statement execute function
  public.og_cap_rows('checked_by', '20000', 'You’ve ticked off too many events. Delete some old events, then try again.');
drop trigger if exists og_cap_rows on public.push_subscriptions;
create trigger og_cap_rows after insert on public.push_subscriptions
  referencing new table as added for each statement execute function
  public.og_cap_rows('user_id', '50', 'Too many devices are registered for notifications.');
drop trigger if exists og_cap_rows on public.partner_links;
create trigger og_cap_rows after insert on public.partner_links
  referencing new table as added for each statement execute function
  public.og_cap_rows('user_id', '5', 'One of you is already linked with 5 people.');

-- Activity is a by-product, so skip it quietly instead of refusing the change.
create or replace function public.og_calm_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from (select 1 from public.space_activity
      where owner_id = new.owner_id and created_at > now() - interval '1 hour' limit 300) recent) >= 300
    then return null; end if;
  return new;
end $$;
drop trigger if exists og_calm_activity on public.space_activity;
create trigger og_calm_activity before insert on public.space_activity
  for each row execute function public.og_calm_activity();

-- Ten open invitations each. Expired ones are already hidden, so clear them.
create or replace function public.invite_to_space(email_address text) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
 select id into target from auth.users where lower(email) = lower(trim(email_address)) and email_confirmed_at is not null;
 if target is null or target=auth.uid() then raise exception 'Enter the email of another confirmed OG Life account.'; end if;
 if exists(select 1 from public.partner_links where user_id=auth.uid() and partner_id=target) then raise exception 'Already linked.'; end if;
 delete from public.space_invites where sender=auth.uid() and created_at <= now()-interval '7 days';
 if (select count(*) from public.space_invites where sender=auth.uid() and recipient<>target) >= 10 then
   raise exception 'You have 10 invitations waiting. Cancel one, then try again.'; end if;
 insert into public.space_invites(sender,recipient) values(auth.uid(),target)
 on conflict (sender,recipient) do update set created_at=now();
end $$;
revoke all on function public.invite_to_space(text) from public, anon;
grant execute on function public.invite_to_space(text) to authenticated;
revoke all on function public.og_check_row(), public.og_cap_rows(), public.og_calm_activity()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Nightly tidy-up. DELETES, every night at 03:17 UTC and once now:
--    * scheduler run history older than 7 days. A log that nothing in the app
--      reads, and most of the database's size.
--    * "Recent activity" lines past the newest 100 for each person. The app
--      shows 30 in all.
--    * invitations older than 8 days. They stop working at 7.
--    * "reminder already sent" marks for days more than 30 days ago.
-- ---------------------------------------------------------------------------
create or replace function private.og_housekeeping() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- By run number, because runs cut off by a restart have no end time.
  delete from cron.job_run_details where runid <= (
    select max(runid) from cron.job_run_details where start_time < now() - interval '7 days');

  delete from public.space_activity a using (
    select id, row_number() over (partition by owner_id, actor order by created_at desc, id) as n
    from public.space_activity) old
  where a.id = old.id and old.n > 100;

  delete from public.space_invites where created_at < now() - interval '8 days';

  delete from public.calendar_event_reminder_log where occurrence_date < current_date - 30;
end $$;
revoke all on function private.og_housekeeping() from public, anon, authenticated;
select cron.schedule('og-housekeeping', '17 3 * * *', 'select private.og_housekeeping()');
select private.og_housekeeping();

commit;
notify pgrst, 'reload schema';
