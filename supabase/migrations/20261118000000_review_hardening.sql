-- Apply after 20261117000000_moment.sql. Existing data and public discovery remain intact.

alter table public.plans add column revision integer not null default 0 check (revision >= 0);
alter table public.plans drop constraint plans_status_check;
alter table public.plans add constraint plans_status_check check (status in ('draft','proposed','cancelled','archived'));
alter table public.plans drop constraint plans_space_id_key;
create unique index plans_one_active on public.plans(space_id) where status <> 'archived';

create function public.validate_plan_proposal() returns trigger
language plpgsql security invoker set search_path=public as $$
begin
  if new.status='proposed' and (tg_op='INSERT' or old.status<>'proposed' or old.proposed_by is distinct from new.proposed_by) then
    if new.proposed_by is distinct from auth.uid() then raise exception 'You can only propose as yourself.' using errcode='42501'; end if;
    if not exists(select 1 from plan_stops where plan_id=new.id) then raise exception 'Add a stop before proposing.' using errcode='23514'; end if;
  end if;
  return new;
end
$$;
revoke all on function public.validate_plan_proposal from public,anon,authenticated;
create trigger validate_proposal before insert or update on public.plans for each row execute function public.validate_plan_proposal();

create table public.space_reads (
  space_id text not null references public.spaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null,
  primary key(space_id,user_id)
);
alter table public.space_reads enable row level security;
revoke all on public.space_reads from anon, authenticated;
grant select, insert, update on public.space_reads to authenticated;
create policy "people see their own read markers" on public.space_reads for select to authenticated using (user_id=auth.uid());
create policy "members record their reads" on public.space_reads for insert to authenticated with check (user_id=auth.uid() and public.is_space_member(space_id));
create policy "members advance their reads" on public.space_reads for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and public.is_space_member(space_id));

create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  primary key(blocker_id,blocked_id), check(blocker_id<>blocked_id)
);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon,authenticated;
grant select,insert,delete on public.blocks to authenticated;
create policy "people see blocks involving them" on public.blocks for select to authenticated using (auth.uid() in (blocker_id,blocked_id));
create policy "people block for themselves" on public.blocks for insert to authenticated with check (blocker_id=auth.uid());
create policy "people undo their own block" on public.blocks for delete to authenticated using (blocker_id=auth.uid());

create table public.reports (
  id text primary key check(char_length(id) between 1 and 100),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check(char_length(trim(reason)) between 1 and 1000),
  created_at timestamptz not null default now(), check(reporter_id<>subject_id)
);
alter table public.reports enable row level security;
revoke all on public.reports from anon,authenticated;
grant select,insert on public.reports to authenticated;
create policy "people see their own reports" on public.reports for select to authenticated using (reporter_id=auth.uid());
create policy "people submit reports for themselves" on public.reports for insert to authenticated with check (reporter_id=auth.uid());

create function public.is_blocked(a uuid,b uuid) returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() in (a,b) and exists(select 1 from blocks where (blocker_id=a and blocked_id=b) or (blocker_id=b and blocked_id=a))
$$;
revoke all on function public.is_blocked from public,anon;
grant execute on function public.is_blocked to authenticated;

create policy "blocked people cannot invite each other" on public.space_members as restrictive for insert to authenticated with check (
  not public.is_blocked((select s.owner_id from spaces s where s.id=space_id),user_id)
);
create policy "blocked people cannot join each other" on public.space_members as restrictive for update to authenticated with check (
  not public.is_blocked((select s.owner_id from spaces s where s.id=space_id),user_id)
);

create function public.lock_plan_version(p_plan text, p_revision integer) returns void
language plpgsql security definer set search_path=public as $$
declare current_revision integer;
begin
  if not public.is_space_member(public.plan_space(p_plan)) then raise exception 'not a member' using errcode='42501'; end if;
  select revision into current_revision from plans where id=p_plan for update;
  if current_revision is distinct from p_revision then raise exception 'Plan changed. Discard this save and review the latest plan.' using errcode='40001'; end if;
  update plans set revision=revision+1 where id=p_plan;
end
$$;
revoke all on function public.lock_plan_version from public, anon;
grant execute on function public.lock_plan_version to authenticated;

-- Only server-generated events may use the system presentation or another person's attribution.
drop policy "members write in the chat" on public.messages;
create policy "members write their own chat messages" on public.messages for insert to authenticated
  with check (public.is_space_member(space_id) and author_id = auth.uid() and not system and not exists (
    select 1 from spaces s join space_members m on m.space_id=s.id where s.id=messages.space_id and s.kind='pair' and public.is_blocked(auth.uid(),m.user_id)
  ));

drop policy "people send requests from their own moment" on public.connections;
create policy "people send requests from their own moment" on public.connections for insert to authenticated with check (
  from_user=auth.uid() and status='pending' and space_id is null and responded_at is null and not public.is_blocked(from_user,to_user)
  and exists(select 1 from moments where id=from_moment and owner_id=auth.uid())
  and exists(select 1 from moments where id=to_moment and owner_id=to_user)
);

drop policy "people leave, owners remove" on public.space_members;
create policy "group members leave, organisers remove" on public.space_members for delete to authenticated using (
  exists(select 1 from spaces s where s.id=space_id and s.kind='group') and (
    (user_id=auth.uid() and not public.is_space_owner(space_id)) or (user_id<>auth.uid() and public.is_space_owner(space_id))
  )
);

create function public.leave_group(p_space text,p_successor uuid default null,p_request text default null) returns void
language plpgsql security definer set search_path=public as $$
declare owner uuid; space_kind text; receipt jsonb;
begin
  select owner_id,kind into owner,space_kind from spaces where id=p_space for update;
  if p_request is not null then
    select payload into receipt from mutation_receipts where id=p_request and user_id=auth.uid();
    if found then
      if receipt is distinct from jsonb_build_object('leave',p_space,'successor',p_successor) then raise exception 'save id already used' using errcode='23505'; end if;
      return;
    end if;
  end if;
  if space_kind is distinct from 'group' or not public.is_space_member(p_space) then raise exception 'not a group member' using errcode='42501'; end if;
  if owner=auth.uid() then
    if p_successor is null or p_successor=auth.uid() or not public.is_member_of(p_space,p_successor) then raise exception 'Choose another accepted member to organise the group.' using errcode='22023'; end if;
    update spaces set owner_id=p_successor where id=p_space;
  end if;
  delete from space_members where space_id=p_space and user_id=auth.uid();
  if p_request is not null then insert into mutation_receipts(id,user_id,payload) values(p_request,auth.uid(),jsonb_build_object('leave',p_space,'successor',p_successor)); end if;
end
$$;
revoke all on function public.leave_group from public,anon;
grant execute on function public.leave_group to authenticated;

create table public.mutation_receipts (
  id text primary key check (char_length(id) between 1 and 100),
  user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.mutation_receipts enable row level security;
revoke all on public.mutation_receipts from anon, authenticated;
grant select, insert on public.mutation_receipts to authenticated;
create policy "people read their own save receipts" on public.mutation_receipts for select to authenticated using (user_id = auth.uid());
create policy "people record their own saves" on public.mutation_receipts for insert to authenticated with check (user_id = auth.uid());

-- Security INVOKER: every statement still obeys table grants and RLS. A compound action either
-- completes entirely or changes nothing. A lost response can be retried with the same request id.
create function public.apply_changes(p_id text, p_ops jsonb, p_plans jsonb default '[]') returns void
language plpgsql security invoker set search_path = public as $$
declare
  op jsonb; plan_version jsonb; tab text; kind text; fields text; expected_keys text[]; actual_keys text[];
  affected integer; previous jsonb;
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
        if affected <> 1 then raise exception 'This changed since you opened it. Discard this save and try again.' using errcode = '40001'; end if;
      else
        execute format('delete from public.%I t where to_jsonb(t) @> $1', tab) using op->'key';
        get diagnostics affected = row_count;
        if affected <> 1 then raise exception 'This changed since you opened it. Reload server state and try again.' using errcode='40001'; end if;
      end if;
    end if;
  end loop;
end
$$;
revoke all on function public.apply_changes from public, anon;
grant execute on function public.apply_changes to authenticated;

-- Events derive their author and text from the changed rows, never from client-supplied prose.
create function public.record_space_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare actor text; event_body text; event_space text; event_id text;
begin
  if auth.uid() is null then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;
  select name into actor from profiles where id = auth.uid();
  if tg_table_name = 'spaces' then
    if new.kind <> 'group' then return new; end if;
    event_space := new.id; event_id := new.id || '-sys0';
    event_body := coalesce(actor, 'Someone') || ' started ' || new.name;
  elsif tg_table_name = 'space_members' then
    if tg_op='DELETE' then
      if old.status <> 'member' then return old; end if;
      event_space := old.space_id;
      select case when old.user_id=auth.uid() then name || ' left the group' else actor || ' removed ' || name || ' from the group' end into event_body from profiles where id=old.user_id;
      insert into messages(id,space_id,author_id,body,system) values('event-'||gen_random_uuid()::text,event_space,auth.uid(),event_body,true);
      return old;
    end if;
    if new.status <> 'member' or (tg_op = 'UPDATE' and old.status = 'member') then return new; end if;
    if not exists(select 1 from spaces where id = new.space_id and kind = 'group' and owner_id <> new.user_id) then return new; end if;
    event_space := new.space_id; event_id := new.space_id || '-join-' || new.user_id;
    select name || ' joined' into event_body from profiles where id = new.user_id;
  elsif tg_table_name = 'plans' then
    if new.status = 'cancelled' and old.status <> 'cancelled' then
      event_body := actor || ' cancelled “' || new.title || '”';
    elsif new.status = 'archived' and old.status <> 'archived' then
      event_body := actor || ' archived “' || new.title || '”';
    elsif new.status = 'proposed' and (old.status <> 'proposed' or old.proposed_by is distinct from new.proposed_by) then
      event_body := actor || ' proposed “' || new.title || '” for ' || new.date;
    elsif old.status = 'proposed' and new.status = 'draft' then
      event_body := actor || ' changed “' || new.title || '”, so it is a draft again and needs everyone''s answer';
    else return new; end if;
    event_space := new.space_id;
  elsif tg_table_name = 'plan_rsvps' then
    if tg_op = 'UPDATE' and old.rsvp = new.rsvp then return new; end if;
    if exists(select 1 from plans where id = new.plan_id and proposed_by = new.user_id) then return new; end if;
    select space_id, actor || ': ' || case new.rsvp when 'going' then 'I''m in' when 'maybe' then 'maybe' else 'can''t make it' end || ' for “' || title || '”'
      into event_space, event_body from plans where id = new.plan_id;
  end if;
  if event_body is not null then
    insert into messages(id, space_id, author_id, body, system) values (
      coalesce(event_id, 'event-' || gen_random_uuid()::text), event_space, auth.uid(), event_body, true
    ) on conflict(id) do nothing;
  end if;
  return new;
end
$$;

do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.space_reads;
    alter publication supabase_realtime add table public.blocks;
    alter publication supabase_realtime add table public.reports;
  end if;
end $$;
revoke all on function public.record_space_event from public, anon, authenticated;
create trigger group_started after insert on public.spaces for each row execute function public.record_space_event();
create trigger group_joined after insert or update on public.space_members for each row execute function public.record_space_event();
create trigger group_left after delete on public.space_members for each row when (pg_trigger_depth() = 0) execute function public.record_space_event();
create trigger plan_changed after update on public.plans for each row execute function public.record_space_event();
create trigger plan_answered after insert or update on public.plan_rsvps for each row execute function public.record_space_event();

-- Acceptance is also idempotent, and the opening announcement is constructed on the server.
create or replace function public.accept_connection(p_connection text, p_space text, p_interest_ids text[], p_opening text)
returns void language plpgsql security definer set search_path = public as $$
declare c connections%rowtype; opening text;
begin
  select * into c from connections where id = p_connection for update;
  if not found or c.to_user is distinct from auth.uid() then raise exception 'connection not found' using errcode = 'P0002'; end if;
  if c.status = 'accepted' and c.space_id = p_space then return; end if;
  if public.is_blocked(c.from_user,c.to_user) then raise exception 'This connection is unavailable.' using errcode='42501'; end if;
  if c.status <> 'pending' then raise exception 'connection is no longer pending' using errcode = 'P0001'; end if;
  select f.name || ' and ' || t.name || ' connected' || coalesce(' over ' || (
    select string_agg(i.name, ' + ' order by x.n) from unnest(c.shared_interest_ids) with ordinality x(id,n) join interests i on i.id = x.id
  ), '') into opening from profiles f, profiles t where f.id = c.from_user and t.id = c.to_user;
  insert into spaces(id,kind,name,owner_id,interest_ids,is_public) values(p_space,'pair','',c.from_user,coalesce(p_interest_ids[1:8],'{}'),false);
  insert into space_members(space_id,user_id,status) values(p_space,c.from_user,'member'),(p_space,c.to_user,'member');
  update connections set status='accepted', space_id=p_space, responded_at=now() where id=c.id;
  insert into space_nodes(space_id,moment_id,x,y,added_by) values(p_space,c.from_moment,-110,0,c.from_user),(p_space,c.to_moment,110,0,c.to_user);
  insert into space_links(id,space_id,a,b,created_by,reason_ids) values(p_space||'-link0',p_space,c.from_moment,c.to_moment,c.from_user,c.shared_interest_ids);
  insert into messages(id,space_id,author_id,body,system,created_at) values(p_space||'-sys0',p_space,c.to_user,opening,true,clock_timestamp());
  if char_length(trim(c.note)) > 0 then
    insert into messages(id,space_id,author_id,body,system,created_at) values(p_space||'-note',p_space,c.from_user,trim(c.note),false,clock_timestamp()+interval '1 millisecond');
  end if;
end
$$;
