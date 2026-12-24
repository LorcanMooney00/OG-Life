-- OG Life: tells the other person about something that goes back on the list, as they
-- are told about something new. A thing keeps its row once it is bought. So circling
-- it, or writing it again, only changes that row, and push_queue.sql looks at new ones.
--
-- Run after push_queue.sql. Safe to run twice, and it changes no data. To undo it:
--   drop function public.queue_back_on_list() cascade;
create or replace function public.queue_back_on_list() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  news record;
begin
  -- Nobody is signed in when a script tidies up.
  if actor is null then return null; end if;
  for news in
    select p.id as person, array_agg(n.id) as back
    from was o join added n on n.id = o.id
    cross join lateral unnest(private.who_wants(public.og_household(n.created_by), 'shopping')) p(id)
    -- One that was crossed out by mistake goes back to its old place, and is not news.
    -- Nor is one that was taken off, which leaves it no place, and is put back at once.
    -- A word that was rubbed out and brought back looks the same, but was not on the list.
    where o.purchased and not n.purchased and n.sort_order is distinct from o.sort_order
      and not (o.sort_order = 0 and o.updated_at > now() - interval '1 minute'
        and not exists (select 1 from public.og_recently_removed r where r.id = o.id))
      and p.id <> actor
    group by p.id
  loop
    -- One alert for all that is added together, as in queue_partner_alert.
    update public.og_push_queue q
      set ids = q.ids || news.back,
          send_after = least(now() + interval '45 seconds', q.created_at + interval '3 minutes')
      where q.recipients = array[news.person] and q.body->>'type' = 'shopping'
        and q.body->>'by' = actor::text and q.attempts = 0;
    if not found then
      insert into public.og_push_queue(recipients, body, ids, send_after)
      values (array[news.person], jsonb_build_object('type', 'shopping', 'by', actor), news.back,
        now() + interval '45 seconds');
    end if;
  end loop;
  return null;
-- A failed alert must never undo a save.
exception when others then
  raise warning 'og push: %', sqlerrm;
  return null;
end $$;
revoke all on function public.queue_back_on_list() from public, anon, authenticated;

drop trigger if exists og_back_on_list on public.shopping_items;
create trigger og_back_on_list after update on public.shopping_items
  referencing old table as was new table as added
  for each statement execute function public.queue_back_on_list();
