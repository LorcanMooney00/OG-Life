-- OG Life: the finished brick pictures in the picture album, as they were when they went in.
-- Until this has been run, the app works them out from the goals each time the album is
-- opened, so a page from long ago would change when an old goal does.
--
-- It stands on its own and can be run at any time after schema.sql. The app works
-- with and without it. Safe to run twice: nothing that is there already is changed or lost.
begin;

-- Each person has a copy of their own, so that the album stays whole for both of them,
-- whatever becomes of the link between them.
create table if not exists public.album_pictures (
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- A week that the two of them built, or one's own picture of a month.
  kind text not null check (kind in ('week', 'month')),
  -- The Monday, or the first day of the month.
  page date not null check (page >= '2020-01-01' and
    case kind when 'week' then extract(isodow from page) else extract(day from page) end = 1),
  -- How far it was built and in whose stones. It has the ids of goals, but no words.
  picture jsonb not null check (octet_length(picture::text) < 40000),
  kept_at timestamptz not null default now(),
  primary key (created_by, kind, page)
);
alter table public.album_pictures enable row level security;
revoke all on public.album_pictures from public, anon, authenticated;
-- Nobody changes a picture or takes one out.
grant select, insert (created_by, kind, page, picture)
  on public.album_pictures to authenticated;

-- Both see what either put in since they were linked, so that the first copy of a week is
-- the one they both have. One's own picture of a month is for nobody else.
drop policy if exists album_read on public.album_pictures;
create policy album_read on public.album_pictures for select to authenticated
  using (created_by = (select auth.uid())
    or (kind = 'week' and exists (
      select 1 from public.partner_links l
      where l.user_id = (select auth.uid()) and l.partner_id = created_by
        and l.created_at <= kept_at)));
-- It is for good, so only what has been over for a week. A day less, as the clock here can
-- be a day behind the one on the wall.
drop policy if exists album_add on public.album_pictures;
create policy album_add on public.album_pictures for insert to authenticated
  with check (created_by = (select auth.uid())
    and page + case kind when 'week' then interval '7 days' else interval '1 month' end
      <= current_date - 6);
commit;
notify pgrst, 'reload schema';
