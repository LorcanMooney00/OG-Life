-- OG Life: the pages of the Notes book. Both people can write on a page, tick things off
-- on it, keep it at the front, and tear it out. A torn-out page is kept for 30 days.
--
-- Run after usage_limits.sql and push_queue.sql, and before publishing the app that writes
-- on the pages. Safe to run twice. Everything is in one transaction: if the live database
-- differs from these files, it stops and changes nothing.
--
-- Nothing that is already written changes. Copies of the app from before this carry on
-- working. What they save is counted and signed too, and what they delete is kept.
--
-- New for people: either of the two can now take away a note or a reminder, as they can
-- events and shopping. Before, only the one who wrote it could.
begin;

-- Waits for whoever is using these tables, but not for long. Then it can be run again.
set local lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- 1. What a page knows about itself.
-- ---------------------------------------------------------------------------
alter table public.shared_entries
  -- Counted up with every change of the words or ticks. The app sends the number it
  -- started from, so two people who write at once can never overwrite each other.
  add column if not exists version integer not null default 1,
  -- When each person's words on it last changed, by their id.
  add column if not exists signed jsonb not null default '{}',
  add column if not exists front boolean not null default false;
grant update (front) on public.shared_entries to authenticated;

-- Who changed the ones from before is not known, so they are signed by who wrote them.
update public.shared_entries set signed = jsonb_build_object(created_by, created_at)
  where signed = '{}';

-- What is written on a page, whatever is ticked. The marks are explained in
-- src/lib/notes/lines.ts.
create or replace function private.words_on(body text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(body, '^[#☐☑]( |$)', '', 'gn'), '\n\s*', E'\n', 'g'), E' \n')
$$;

create or replace function private.sign_page() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- One that is put back has its signatures already.
    if new.signed = '{}' then
      new.signed := jsonb_build_object(new.created_by, now());
    end if;
  elsif new.body is distinct from old.body then
    new.version := old.version + 1;
    if auth.uid() is not null and private.words_on(new.body) <> private.words_on(old.body) then
      new.signed := old.signed || jsonb_build_object(auth.uid(), now());
    end if;
  end if;
  return new;
end $$;
drop trigger if exists sign_page on public.shared_entries;
create trigger sign_page before insert or update of body on public.shared_entries
  for each row execute function private.sign_page();

-- ---------------------------------------------------------------------------
-- 2. Room for 20,000 letters instead of 2,000. The rest of the function is as it
--    is in usage_limits.sql.
-- ---------------------------------------------------------------------------
alter table public.shared_entries drop constraint shared_entries_body_check;
alter table public.shared_entries add constraint shared_entries_body_check
  check (length(trim(body)) between 1 and 20000);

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
    if (adding or new.body is distinct from old.body) and char_length(new.body) > 20000 then
      raise exception 'That page is too long to save. Carry on writing on a new one.';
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

-- ---------------------------------------------------------------------------
-- 3. Torn-out pages, for both to read and to put back for 30 days.
-- ---------------------------------------------------------------------------
create table if not exists public.torn_pages (
  id uuid primary key,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null,
  body text not null,
  version integer not null,
  signed jsonb not null,
  front boolean not null,
  torn_by uuid not null references auth.users(id) on delete cascade,
  torn_at timestamptz not null default now()
);
create index if not exists torn_pages_by on public.torn_pages (created_by);
create index if not exists torn_pages_torn_by on public.torn_pages (torn_by);
alter table public.torn_pages enable row level security;
revoke all on public.torn_pages from public, anon, authenticated;
grant select on public.torn_pages to authenticated;
drop policy if exists torn_pages_read on public.torn_pages;
create policy torn_pages_read on public.torn_pages for select to authenticated
  using (created_by = any ((select private.my_people())::uuid[])
    and torn_at > now() - interval '30 days'
    -- Undo in an older copy of the app writes the page again and leaves this one.
    and not exists (select 1 from public.shared_entries e where e.id = torn_pages.id));

alter policy entries_remove on public.shared_entries
  using (created_by = any ((select private.my_people())::uuid[]));

create or replace function private.keep_torn_pages() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Nobody is signed in when an account is deleted, and then nothing is kept.
  if auth.uid() is null then return null; end if;
  insert into public.torn_pages (id, created_by, created_at, body, version, signed, front, torn_by)
  select id, created_by, created_at, body, version, signed, front, auth.uid()
    from torn where due_at is null
  on conflict (id) do update set body = excluded.body, version = excluded.version,
    signed = excluded.signed, front = excluded.front, torn_by = excluded.torn_by, torn_at = now();
  -- The newest 200 for each person, so that nobody can fill the database with them.
  delete from public.torn_pages t using (
    select id, row_number() over (partition by created_by order by torn_at desc, id) as n
    from public.torn_pages where created_by in (select created_by from torn)) older
  where t.id = older.id and older.n > 200;
  return null;
end $$;
revoke all on function private.keep_torn_pages() from public, anon, authenticated;
drop trigger if exists keep_torn_pages on public.shared_entries;
create trigger keep_torn_pages after delete on public.shared_entries
  referencing old table as torn for each statement execute function private.keep_torn_pages();

-- Says whether the page is in the book. It keeps its writer, its signatures and its
-- place there. Nobody may write those themselves, so this runs with the owner's rights.
create or replace function public.put_back(page uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare torn public.torn_pages;
begin
  delete from public.torn_pages where id = page and created_by = any (private.my_people())
    and torn_at > now() - interval '30 days' returning * into torn;
  if found then
    -- As with an Undo elsewhere, the other person gets no alert about it.
    insert into public.og_recently_removed (id) values (page)
      on conflict (id) do update set removed_at = now();
    insert into public.shared_entries (id, created_by, created_at, body, version, signed, front)
      values (torn.id, torn.created_by, torn.created_at, torn.body, torn.version, torn.signed, torn.front)
      on conflict (id) do nothing;
  end if;
  return exists (select 1 from public.shared_entries
    where id = page and created_by = any (private.my_people()));
end $$;
revoke all on function public.put_back(uuid) from public, anon;
grant execute on function public.put_back(uuid) to authenticated;

select cron.schedule('og-torn-pages', '23 3 * * *',
  $$delete from public.torn_pages where torn_at < now() - interval '30 days'$$);

-- ---------------------------------------------------------------------------
-- 4. "Recent activity". A page is saved every few seconds while someone writes on it,
--    which is one thing to tell and not a hundred. The rest is as in shared_space.sql.
-- ---------------------------------------------------------------------------
create or replace function public.record_space_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  verb text := case when tg_op='INSERT' then 'added' else 'updated' end;
  label text;
begin
  if auth.uid() is null then return new; end if;
  if tg_table_name='calendar_events' then
    label := new.title;
  elsif tg_table_name='shopping_items' then
    if tg_op='UPDATE' and new.purchased <> old.purchased then
      verb := case when new.purchased then 'checked off' else 'put back' end;
    elsif tg_op='UPDATE' and new.item_name=old.item_name and new.quantity is not distinct from old.quantity then
      return new;
    end if;
    label := new.item_name;
  elsif new.due_at is null then
    label := 'a note';
    if tg_op='INSERT' then
      -- Only a page that is put back is older than this very moment.
      if new.created_at < now() then return new; end if;
    elsif exists (select 1 from public.space_activity a
      where a.actor = auth.uid() and a.owner_id = new.created_by and a.subject = label
        and a.action in ('added','updated') and a.created_at > now() - interval '30 minutes')
      then return new;
    end if;
  else
    label := 'a reminder';
    if tg_op='UPDATE' and new.done <> old.done then verb := case when new.done then 'completed' else 'reopened' end; end if;
  end if;
  insert into public.space_activity(actor,owner_id,action,subject)
  values(auth.uid(),new.created_by,verb,left(label,160));
  return new;
end $$;

commit;
notify pgrst, 'reload schema';
