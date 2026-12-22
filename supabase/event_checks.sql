-- Run after shared_space.sql. Shares ticked-off calendar events between linked
-- partners. Safe to run more than once. Existing events are not changed.
begin;
create table if not exists public.event_checks (
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  -- The day of a repeating event ('YYYY-MM-DD'), or '' for a one-off event, so
  -- moving a one-off event to another day keeps its tick.
  occurrence text not null default '' check (occurrence ~ '^(\d{4}-\d{2}-\d{2})?$'),
  checked_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (event_id, occurrence)
);
create index if not exists event_checks_recent on public.event_checks(created_at desc);
alter table public.event_checks enable row level security;
revoke all on public.event_checks from public, anon, authenticated;
grant select, delete, insert (event_id, occurrence) on public.event_checks to authenticated;

-- Whoever can see an event can tick it. The inner query is itself filtered by
-- the calendar_events policies, so access always follows the partner link.
drop policy if exists checks_read on public.event_checks;
create policy checks_read on public.event_checks for select to authenticated
  using (exists (select 1 from public.calendar_events e where e.id = event_id));
drop policy if exists checks_add on public.event_checks;
create policy checks_add on public.event_checks for insert to authenticated
  with check (checked_by = auth.uid() and exists (select 1 from public.calendar_events e where e.id = event_id));
drop policy if exists checks_remove on public.event_checks;
create policy checks_remove on public.event_checks for delete to authenticated
  using (exists (select 1 from public.calendar_events e where e.id = event_id));
commit;
notify pgrst, 'reload schema';
