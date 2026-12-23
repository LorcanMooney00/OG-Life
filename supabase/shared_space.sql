-- Run after schema.sql. All existing plans stay shared, with no change to their creator.
begin;
alter table public.user_profiles add column if not exists avatar_data text
  check (avatar_data is null or (length(avatar_data) <= 70000 and avatar_data like 'data:image/jpeg;base64,%'));
alter table public.calendar_events add column if not exists assigned_to uuid references auth.users(id) on delete set null;
alter table public.calendar_events add column if not exists end_time time;
alter table public.shopping_items add column if not exists sort_order integer not null default 0;

-- Only the creator and their linked partners are valid attendees. Assignment is
-- for planning, never an access-control boundary.
create or replace function public.check_plan_attendee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is not null and new.assigned_to <> new.created_by
     and not exists(select 1 from public.partner_links where user_id=new.created_by and partner_id=new.assigned_to)
    then raise exception 'Choose a linked partner'; end if;
  return new;
end $$;
drop trigger if exists check_plan_attendee on public.calendar_events;
create trigger check_plan_attendee before insert or update of assigned_to on public.calendar_events
for each row execute function public.check_plan_attendee();

create table if not exists public.shared_entries (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check(length(trim(body)) between 1 and 2000),
  due_at timestamptz,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists entries_owner on public.shared_entries(created_by,created_at desc);
alter table public.shared_entries enable row level security;
revoke all on public.shared_entries from public, anon, authenticated;
grant select, delete on public.shared_entries to authenticated;
grant insert (body,due_at), update (body,due_at,done) on public.shared_entries to authenticated;
drop policy if exists entries_read on public.shared_entries;
create policy entries_read on public.shared_entries for select to authenticated using (
 created_by = auth.uid() or exists (select 1 from public.partner_links where user_id=auth.uid() and partner_id=created_by)
);
drop policy if exists entries_add on public.shared_entries;
create policy entries_add on public.shared_entries for insert to authenticated with check (created_by=auth.uid());
drop policy if exists entries_change on public.shared_entries;
create policy entries_change on public.shared_entries for update to authenticated using (
 created_by = auth.uid() or exists (select 1 from public.partner_links where user_id=auth.uid() and partner_id=created_by)
);
drop policy if exists entries_remove on public.shared_entries;
create policy entries_remove on public.shared_entries for delete to authenticated using (created_by=auth.uid());

-- Keep a compact activity log. No note bodies, event notes or deleted titles.
create table if not exists public.space_activity (
 id uuid primary key default gen_random_uuid(),
 actor uuid not null references auth.users(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 action text not null,
 subject text not null,
 created_at timestamptz not null default now()
);
create index if not exists space_activity_recent on public.space_activity(owner_id,created_at desc);
alter table public.space_activity enable row level security;
revoke all on public.space_activity from public, anon, authenticated;
grant select on public.space_activity to authenticated;
drop policy if exists activity_read on public.space_activity;
create policy activity_read on public.space_activity for select to authenticated using (
 (owner_id=auth.uid() or exists(select 1 from public.partner_links where user_id=auth.uid() and partner_id=owner_id))
 and (actor=auth.uid() or exists(select 1 from public.partner_links where user_id=auth.uid() and partner_id=actor))
);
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
  else
    label := case when new.due_at is null then 'a note' else 'a reminder' end;
    if tg_op='UPDATE' and new.done <> old.done then verb := case when new.done then 'completed' else 'reopened' end; end if;
  end if;
  insert into public.space_activity(actor,owner_id,action,subject)
  values(auth.uid(),new.created_by,verb,left(label,160));
  return new;
end $$;
drop trigger if exists log_calendar on public.calendar_events;
create trigger log_calendar after insert or update of title, notes, event_date, event_time, end_time, recurrence, recurrence_end_date, is_anniversary, assigned_to
 on public.calendar_events for each row execute function public.record_space_activity();
drop trigger if exists log_shopping on public.shopping_items;
create trigger log_shopping after insert or update on public.shopping_items for each row execute function public.record_space_activity();
drop trigger if exists log_entries on public.shared_entries;
create trigger log_entries after insert or update of body,due_at,done on public.shared_entries for each row execute function public.record_space_activity();

-- Invitations are delivered inside OG Life only. No account is linked by email alone.
create table if not exists public.space_invites (
 sender uuid not null references auth.users(id) on delete cascade,
 recipient uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key (sender,recipient), check(sender<>recipient)
);
alter table public.space_invites enable row level security;
revoke all on public.space_invites from public, anon, authenticated;
-- Linked two people without asking the other one. Invitations replaced it.
drop function if exists public.link_partner_by_email(text);
revoke insert on public.partner_links from anon, authenticated;

create or replace function public.invite_to_space(email_address text) returns void
language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 select id into target from auth.users where lower(email) = lower(trim(email_address)) and email_confirmed_at is not null;
 if target is null or target=auth.uid() then raise exception 'Enter the email of another confirmed OG Life account.'; end if;
 if exists(select 1 from public.partner_links where user_id=auth.uid() and partner_id=target) then raise exception 'Already linked.'; end if;
 insert into public.space_invites(sender,recipient) values(auth.uid(),target)
 on conflict (sender,recipient) do update set created_at=now();
end $$;

create or replace function public.space_invitations()
returns table(other_id uuid, email text, incoming boolean)
language sql stable security definer set search_path='' as $$
 select u.id, u.email::text, i.recipient=auth.uid()
 from public.space_invites i join auth.users u on u.id=case when i.sender=auth.uid() then i.recipient else i.sender end
 where auth.uid() in (i.sender,i.recipient) and i.created_at>now()-interval '7 days'
$$;

create or replace function public.respond_to_space(other_id uuid,accept_invite boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if accept_invite then
   delete from public.space_invites where sender=other_id and recipient=auth.uid() and created_at>now()-interval '7 days';
   if not found then raise exception 'This invitation is no longer available.'; end if;
   insert into public.partner_links(user_id,partner_id) values(auth.uid(),other_id),(other_id,auth.uid()) on conflict do nothing;
 end if;
 delete from public.space_invites where (sender=other_id and recipient=auth.uid()) or (recipient=other_id and sender=auth.uid());
end $$;

create or replace function public.unlink_space(other_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 delete from public.partner_links where (user_id=auth.uid() and partner_id=other_id) or (user_id=other_id and partner_id=auth.uid());
 update public.calendar_events set assigned_to=null where (created_by=auth.uid() and assigned_to=other_id) or (created_by=other_id and assigned_to=auth.uid());
end $$;
revoke all on function public.invite_to_space(text), public.space_invitations(), public.respond_to_space(uuid,boolean), public.unlink_space(uuid) from public,anon;
grant execute on function public.invite_to_space(text), public.space_invitations(), public.respond_to_space(uuid,boolean), public.unlink_space(uuid) to authenticated;
commit;
