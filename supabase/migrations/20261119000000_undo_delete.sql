-- Clear ways out: delete a moment even after connecting through it, end a one-to-one connection,
-- delete your own message, and delete your account. Changes that reach rows belonging to the other
-- person run here, on the server, in one step; everything else still goes through the table rules.

-- Your own chat messages can be deleted (for everyone). Announcements the app writes cannot.
create policy "authors delete their own messages" on public.messages for delete to authenticated
  using (author_id = auth.uid() and not system);

-- A request id makes a retried call safe: the same request is done once, a reused id is refused.
create function public.claim_request(p_request text, p_payload jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare receipt jsonb;
begin
  if p_request is null then return true; end if;
  select payload into receipt from mutation_receipts where id = p_request and user_id = auth.uid();
  if found then
    if receipt is distinct from p_payload then raise exception 'save id already used' using errcode = '23505'; end if;
    return false;
  end if;
  insert into mutation_receipts(id, user_id, payload) values (p_request, auth.uid(), p_payload);
  return true;
end
$$;
revoke all on function public.claim_request from public, anon, authenticated;

-- Deleting a moment takes it out of every space and drops requests made with it (the foreign keys
-- cascade). Chat messages and plan stops that showed it keep their text.
create function public.delete_moment(p_moment text, p_request text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not public.claim_request(p_request, jsonb_build_object('deleteMoment', p_moment)) then return; end if;
  if exists(select 1 from moments where id = p_moment and owner_id <> auth.uid()) then
    raise exception 'You can only delete your own moments.' using errcode = '42501';
  end if;
  delete from moments where id = p_moment;
end
$$;
revoke all on function public.delete_moment from public, anon;
grant execute on function public.delete_moment to authenticated;

-- Ending a connection closes the one-to-one space for both people, with its chat, board and plan.
-- The request that opened it stays as history; either person can connect again later.
create function public.end_connection(p_space text, p_request text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not public.claim_request(p_request, jsonb_build_object('endConnection', p_space)) then return; end if;
  if not exists(select 1 from spaces where id = p_space) then return; end if;
  if not exists(select 1 from spaces where id = p_space and kind = 'pair') or not public.is_space_member(p_space) then
    raise exception 'Only the two people in a one-to-one space can end it.' using errcode = '42501';
  end if;
  delete from spaces where id = p_space;
end
$$;
revoke all on function public.end_connection from public, anon;
grant execute on function public.end_connection to authenticated;

-- Deleting an account removes the login; everything tied to the person goes with it (profile,
-- moments, messages, memberships, saves). Before that, groups they organise pass to the member who
-- joined first, and their one-to-one spaces close so nobody is left in an empty space.
-- Photos live in storage, which foreign keys do not reach: the app removes them before calling this.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g record; successor uuid;
begin
  if me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  for g in select id from spaces where kind = 'group' and owner_id = me for update loop
    select user_id into successor from space_members
      where space_id = g.id and user_id <> me and status = 'member' order by created_at, user_id limit 1;
    if successor is not null then update spaces set owner_id = successor where id = g.id; end if;
  end loop;
  delete from spaces where kind = 'pair' and id in (select space_id from space_members where user_id = me);
  delete from auth.users where id = me;
end
$$;
revoke all on function public.delete_my_account from public, anon;
grant execute on function public.delete_my_account to authenticated;
