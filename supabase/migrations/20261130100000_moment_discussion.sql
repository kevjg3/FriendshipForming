create table public.reactions (
  moment_id text references public.moments on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  kind text not null check (kind in ('Like','Love','Celebrate')),
  primary key (moment_id,user_id)
);
create table public.comments (
  id text primary key,
  moment_id text not null references public.moments on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 500 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default now()
);
create index comments_moment on public.comments(moment_id,created_at);
alter table public.reactions enable row level security;
create policy visible on public.reactions for select to authenticated using (not public.is_blocked(auth.uid(),user_id) and exists (select from public.moments m where m.id = reactions.moment_id and not public.is_blocked(auth.uid(),m.owner_id)));
create policy add_own on public.reactions for insert to authenticated with check (user_id = auth.uid() and exists (select from public.moments m where m.id = reactions.moment_id and not public.is_blocked(auth.uid(),m.owner_id)));
alter table public.comments enable row level security;
create policy visible on public.comments for select to authenticated using (not public.is_blocked(auth.uid(),user_id) and exists (select from public.moments m where m.id = comments.moment_id and not public.is_blocked(auth.uid(),m.owner_id)));
create policy add_own on public.comments for insert to authenticated with check (user_id = auth.uid() and exists (select from public.moments m where m.id = comments.moment_id and not public.is_blocked(auth.uid(),m.owner_id)));
revoke all on public.comments, public.reactions from anon, authenticated, public;
grant select, insert on public.comments, public.reactions to authenticated;
grant update(kind), delete on public.reactions to authenticated;
do $$ begin
  if exists (select from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.comments, public.reactions;
  end if;
end $$;
create policy change_own on public.reactions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and exists (select from public.moments m where m.id = reactions.moment_id and not public.is_blocked(auth.uid(),m.owner_id)));
create policy remove_own on public.reactions for delete to authenticated using (user_id = auth.uid());

create or replace function public.apply_changes(p_id text, p_ops jsonb, p_plans jsonb default '[]') returns void
language plpgsql security invoker set search_path = public as $$
declare
  op jsonb; plan_version jsonb; tab text; kind text; fields text; expected_keys text[]; actual_keys text[];
  affected integer; previous jsonb; already boolean;
begin
  if auth.uid() is null or jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 300 then
    raise exception 'invalid change set' using errcode = '22023';
  end if;
  insert into mutation_receipts(id, user_id, payload) values(p_id, auth.uid(), jsonb_build_object('ops',p_ops,'plans',p_plans)) on conflict(id) do nothing;
  get diagnostics affected = row_count;
  if affected = 0 then
    select payload into previous from mutation_receipts where id = p_id and user_id = auth.uid();
    if previous is distinct from jsonb_build_object('ops',p_ops,'plans',p_plans) then raise exception 'save id already used' using errcode = '23505'; end if;
    return;
  end if;

  -- Lock in a stable order to avoid deadlocks when a batch touches more than one plan.
  for plan_version in select value from jsonb_array_elements(p_plans) order by value->>'id' loop
    perform public.lock_plan_version(plan_version->>'id', (plan_version->>'revision')::integer);
  end loop;
  for op in select value from jsonb_array_elements(p_ops) loop
    tab := op->>'table'; kind := op->>'kind';
    expected_keys := case tab
      when 'profiles' then array['id'] when 'profile_bios' then array['id'] when 'interests' then array['id']
      when 'comments' then array['id'] when 'reactions' then array['moment_id','user_id']
      when 'moments' then array['id'] when 'saves' then array['moment_id','user_id']
      when 'spaces' then array['id'] when 'space_members' then array['space_id','user_id']
      when 'connections' then array['id'] when 'space_nodes' then array['moment_id','space_id']
      when 'space_links' then array['id'] when 'messages' then array['id'] when 'plans' then array['id']
      when 'plan_rsvps' then array['plan_id','user_id'] when 'plan_stops' then array['id'] when 'space_reads' then array['space_id','user_id']
      when 'blocks' then array['blocked_id','blocker_id'] when 'reports' then array['id'] else null end;
    if expected_keys is null or kind not in ('insert','update','delete') then
      raise exception 'invalid operation' using errcode = '22023';
    end if;
    if tab = 'space_reads' and kind in ('insert','update') then
      op := jsonb_build_object('row',coalesce(op->'row', (op->'key') || (op->'changes')));
      insert into space_reads(space_id,user_id,last_read_at) select space_id,user_id,last_read_at from jsonb_populate_record(null::space_reads,op->'row')
        on conflict(space_id,user_id) do update set last_read_at=greatest(space_reads.last_read_at,excluded.last_read_at);
    elsif kind = 'insert' then
      select string_agg(format('%I', key), ', ' order by key) into fields from jsonb_object_keys(op->'row') as key;
      if fields is null then raise exception 'empty insert' using errcode = '22023'; end if;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)%s',
        tab, fields, fields, tab, case when tab = 'interests' then ' on conflict(id) do nothing' else '' end) using op->'row';
    else
      select array_agg(key order by key) into actual_keys from jsonb_object_keys(op->'key') as key;
      if actual_keys is distinct from expected_keys then raise exception 'invalid row key' using errcode = '22023'; end if;
      if kind = 'update' then
        select string_agg(format('%I', key), ', ' order by key) into fields from jsonb_object_keys(op->'changes') as key;
        if fields is null then raise exception 'empty update' using errcode = '22023'; end if;
        execute format('update public.%I t set (%s) = (select %s from jsonb_populate_record(null::public.%I, $1)) where to_jsonb(t) @> $2 and not exists(select 1 from jsonb_each($3) e where (to_jsonb(t)->e.key) is distinct from e.value)',
          tab, fields, fields, tab) using op->'changes', op->'key', coalesce(op->'expected', '{}'::jsonb);
        get diagnostics affected = row_count;
        if affected <> 1 then
          -- Someone already made this exact change: the result is what was asked for.
          execute format('select exists(select 1 from public.%I t, jsonb_populate_record(null::public.%I, $1) r where to_jsonb(t) @> $2 and not exists(select 1 from jsonb_object_keys($1) k where (to_jsonb(t)->k) is distinct from (to_jsonb(r)->k)))',
            tab, tab) into already using op->'changes', op->'key';
          if not already then raise exception 'This changed since you opened it. Discard this save and try again.' using errcode = '40001'; end if;
        end if;
      else
        execute format('delete from public.%I t where to_jsonb(t) @> $1', tab) using op->'key';
        get diagnostics affected = row_count;
        if affected = 0 then
          -- Already gone is done. Still visible means this person may not delete it.
          execute format('select exists(select 1 from public.%I t where to_jsonb(t) @> $1)', tab) into already using op->'key';
          if already then raise exception 'You are not allowed to remove that.' using errcode = '42501'; end if;
        end if;
      end if;
    end if;
  end loop;
end
$$;
revoke all on function public.apply_changes from public, anon;
grant execute on function public.apply_changes to authenticated;
