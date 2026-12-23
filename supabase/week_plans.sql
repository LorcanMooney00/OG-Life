-- Run after event_checks.sql and before push_queue.sql. Lets a calendar entry be
-- for a whole week instead of a day: something to do, ticked off on whichever day
-- it gets done. Safe to run more than once, and quick however many events there
-- are. Existing events are not changed.
--
-- event_date is then the Monday of that week, and there is no time. An older copy
-- of the app can still give it one, which makes it an ordinary event on that date.
-- So whatever reads for_week must also check that there is no time.
alter table public.calendar_events
  add column if not exists for_week boolean not null default false;
notify pgrst, 'reload schema';
