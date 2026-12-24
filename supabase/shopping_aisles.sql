-- Run any time after schema.sql. A thing on the shopping list can then keep the
-- aisle that someone moved it to, and the day it was last crossed out. Safe to run
-- more than once, and quick however long the lists are.
--
-- Nothing else has to change for it. The access rules and grants are for whole rows.
-- The alerts and og_cap_rows only look at rows that are added or deleted, and the
-- activity log only at a name, an amount or a tick. space_version() reads whole rows,
-- so every phone loads its list once more and finds the new columns.
--
-- Best run once both phones have a copy of the app that knows them. An older copy
-- crosses things out without saying when, and what it buys again keeps its old day.
alter table public.shopping_items
  add column if not exists aisle text constraint shopping_aisle_len
    check (aisle is null or char_length(aisle) <= 20),
  add column if not exists bought_at timestamptz;

-- What was bought before gets the day it last changed. Otherwise it would look as if
-- it was never bought, and "Take it off the list" would forget it. What was taken off
-- has no place on the list (sort_order 0), and the day it was bought is not known. But
-- only the book of 24 December 2026 can take things off. What an older one crossed out
-- was bought, also if it never had a place.
--
-- This is harmless. It moves updated_at to now, but bought_at has the old one by then,
-- and the app only reads updated_at where bought_at is empty. The activity log leaves
-- out what is done in the SQL editor, and a change like this in any case. An update
-- sends no alert. Running it again only fills in what an older copy of the app has
-- crossed out since.
update public.shopping_items set bought_at = updated_at
  where purchased and bought_at is null
    and (sort_order > 0 or updated_at < '2026-12-24 07:26 Europe/Dublin');

notify pgrst, 'reload schema';
