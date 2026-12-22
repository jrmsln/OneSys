-- Privacy fixes, availability for leaders, and setlist reordering.
-- Run this after hardening.sql, music-leader-access.sql and profile-migration.sql.
-- Deploy the username-login Edge Function BEFORE running this file, because
-- step 1 closes the old public username lookup. Safe to run more than once.

begin;

-- 1. Usernames no longer reveal emails. Only the username-login Edge Function
--    (service_role) can turn a username into an email.
revoke all on function public.get_profile_email_by_username(text) from public, anon, authenticated;
grant execute on function public.get_profile_email_by_username(text) to service_role;

-- 2. Teammates can see names and pictures, but not email, phone or address.
revoke select on public.profiles from anon, authenticated;
grant select (id, username, full_name, bio, facebook_url, avatar_url, created_at, updated_at)
  on public.profiles to authenticated;

-- Each person can still load their own full profile.
create or replace function public.get_my_profile()
returns setof public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid();
$$;

revoke all on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;

-- 3. Members can answer an assignment but cannot change its role or service.
revoke update on public.service_assignments from anon, authenticated;
grant update (status, response_note) on public.service_assignments to authenticated;

-- 4. Leaders can see who is available when they build a lineup.
drop policy if exists "Leaders can view team availability" on public.availability;
create policy "Leaders can view team availability"
on public.availability
for select to authenticated
using (public.can_manage_service_assignments());

-- 5. Save a new song order in one step.
create or replace function public.reorder_setlist(
  target_setlist_id uuid,
  ordered_ids uuid[]
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  matching integer;
  total integer;
begin
  if not public.can_manage_service_assignments() then
    raise exception 'Only music leaders can edit setlists';
  end if;

  -- Lock the setlist so two leaders cannot reorder it at the same time.
  perform 1 from public.setlists where id = target_setlist_id for update;
  if not found then
    raise exception 'Setlist not found';
  end if;

  select count(*), count(*) filter (where id = any (ordered_ids))
    into total, matching
    from public.setlist_songs
   where setlist_id = target_setlist_id;

  if total <> matching or total <> coalesce(cardinality(ordered_ids), 0) then
    raise exception 'The setlist changed. Refresh and try again.';
  end if;

  -- Move everything out of the way first, because (setlist_id, position) is unique.
  update public.setlist_songs
     set position = position + 100000
   where setlist_id = target_setlist_id;

  update public.setlist_songs song
     set position = new_order.position
    from unnest(ordered_ids) with ordinality as new_order(id, position)
   where song.id = new_order.id
     and song.setlist_id = target_setlist_id;
end;
$$;

revoke all on function public.reorder_setlist(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_setlist(uuid, uuid[]) to authenticated;

commit;
