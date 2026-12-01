create policy "creators can delete their interests" on public.interests
for delete to authenticated using (created_by = auth.uid());

-- References stored as arrays need the same protection as the taxonomy's parent key.
create function public.guard_interest_deletion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from public.interests where parent_id = old.id)
    or exists (select from public.profiles where old.id = any(interest_ids))
    or exists (select from public.moments where old.id = any(interest_ids))
    or exists (select from public.spaces where old.id = any(interest_ids))
    or exists (select from public.connections where old.id = any(shared_interest_ids))
    or exists (select from public.space_links where old.id = any(reason_ids)) then
    raise exception 'Interest is in use' using errcode = '40001';
  end if;
  return old;
end $$;
create trigger guard_interest_deletion before delete on public.interests
for each row execute function public.guard_interest_deletion();

-- Lock each referenced interest against deletion until the write commits.
create function public.check_interest_references() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ids text[]; found_ids text[];
begin
  execute format('select ($1).%I', tg_argv[0]) into ids using new;
  select array(select id from public.interests where id = any(ids) order by id for key share) into found_ids;
  if not ids <@ found_ids then
    raise exception 'An interest no longer exists' using errcode = '40001';
  end if;
  return new;
end $$;

do $$
declare t text; col text;
begin
  for t, col in values ('profiles','interest_ids'), ('moments','interest_ids'), ('spaces','interest_ids'),
    ('connections','shared_interest_ids'), ('space_links','reason_ids') loop
    execute format('create trigger check_interest_references before insert or update of %I on public.%I
      for each row execute function public.check_interest_references(%L)', col, t, col);
  end loop;
end $$;

revoke all on function public.guard_interest_deletion(), public.check_interest_references() from public, anon, authenticated;
