alter table public.moments add column tagged_friend_ids uuid[] not null default '{}';

-- Pair spaces represent accepted friendships. Check at publication time so
-- an old draft cannot tag a person after the friendship ends.
create function public.validate_moment_friends() returns trigger
language plpgsql set search_path = public as $$
begin
  if exists (
    select from unnest(new.tagged_friend_ids) friend(id)
    where friend.id is null or friend.id = new.owner_id
      or public.is_blocked(new.owner_id, friend.id)
      or not exists (
        select from public.spaces s where s.kind = 'pair'
          and public.is_member_of(s.id, new.owner_id)
          and public.is_member_of(s.id, friend.id)
      )
  ) then
    raise exception 'Only current friends can be tagged.' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger validate_moment_friends before insert on public.moments
for each row execute function public.validate_moment_friends();

create function public.remove_deleted_friend_tags() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.moments set tagged_friend_ids = array_remove(tagged_friend_ids, old.id)
    where old.id = any(tagged_friend_ids);
  return old;
end $$;
revoke all on function public.remove_deleted_friend_tags() from public, anon, authenticated;
create trigger remove_deleted_friend_tags after delete on public.profiles
for each row execute function public.remove_deleted_friend_tags();
