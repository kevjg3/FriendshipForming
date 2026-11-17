-- Moment: schema, access rules, live updates and photo storage.
--
-- Every table has row-level security. The rules, in plain words:
--   * Profiles and moments are visible to every signed-in person (that is how people discover each other).
--   * A connection request is visible only to the two people in it.
--   * A shared space, and everything in it (moments placed there, links, chat, plan), is visible only
--     to its members. Public groups show their name and members so people can ask to join.
--   * People can only change their own things. Accepting a request is done by one function so the
--     space, its members and its first messages are created together.

-- ── Tables ──────────────────────────────────────────────────────────────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  avatar text not null default '' check (char_length(avatar) <= 2048),
  neighborhood text not null default '' check (char_length(neighborhood) <= 60),
  interest_ids text[] not null default '{}' check (cardinality(interest_ids) <= 60),
  created_at timestamptz not null default now()
);

-- The "about me" line is private until people are connected, so it lives apart from the public profile.
create table public.profile_bios (
  id uuid primary key references public.profiles (id) on delete cascade,
  bio text not null default '' check (char_length(bio) <= 160)
);

-- Interests are made by people: posting with a new one creates it for everyone. The id is the name
-- in lower case with dashes, so "Rock Climbing" and "rock climbing" are the same interest.
create table public.interests (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(id) <= 48),
  name text not null check (char_length(trim(name)) between 2 and 40),
  parent_id text references public.interests (id) on delete cascade,
  -- auth.users, not profiles: people start interests while setting up their profile, before it exists.
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index interests_parent on public.interests (parent_id);

-- Starter interests, so a new community is not blank.
insert into public.interests (id, name, parent_id) values
  ('books', 'Books', null),
  ('indie-bookstores', 'Indie bookstores', 'books'),
  ('used-rare', 'Used & rare finds', 'indie-bookstores'),
  ('staff-picks', 'Staff picks', 'indie-bookstores'),
  ('book-clubs', 'Book clubs', 'books'),
  ('scifi-circle', 'Sci-fi circles', 'book-clubs'),
  ('translated-fiction', 'Translated fiction', 'book-clubs'),
  ('poetry-zines', 'Poetry & zines', 'books'),
  ('open-mics', 'Open mic nights', 'poetry-zines'),
  ('riso-zines', 'Risograph zines', 'poetry-zines'),
  ('coffee', 'Coffee', null),
  ('pour-over', 'Pour-over', 'coffee'),
  ('light-roasts', 'Light roasts', 'pour-over'),
  ('single-origin', 'Single-origin beans', 'pour-over'),
  ('work-cafes', 'Cafés to work from', 'coffee'),
  ('quiet-corners', 'Quiet corners', 'work-cafes'),
  ('late-hours', 'Open late', 'work-cafes'),
  ('espresso-bars', 'Espresso bars', 'coffee'),
  ('cortados', 'Cortados', 'espresso-bars'),
  ('standing-bars', 'Standing bars', 'espresso-bars'),
  ('food', 'Food', null),
  ('patio-dining', 'Patio dining', 'food'),
  ('sunset-tables', 'Sunset tables', 'patio-dining'),
  ('byob', 'BYOB spots', 'patio-dining'),
  ('night-markets', 'Night markets', 'food'),
  ('street-tacos', 'Street tacos', 'night-markets'),
  ('dessert-stalls', 'Dessert stalls', 'night-markets'),
  ('noodles-dumplings', 'Noodles & dumplings', 'food'),
  ('hand-pulled', 'Hand-pulled noodles', 'noodles-dumplings'),
  ('soup-dumplings', 'Soup dumplings', 'noodles-dumplings'),
  ('music', 'Music', null),
  ('vinyl', 'Vinyl digging', 'music'),
  ('soul-70s', '70s soul', 'vinyl'),
  ('dollar-bins', 'Dollar bins', 'vinyl'),
  ('live-jazz', 'Live jazz', 'music'),
  ('late-sets', 'Late sets', 'live-jazz'),
  ('jam-sessions', 'Jam sessions', 'live-jazz'),
  ('house-shows', 'House shows', 'music'),
  ('indie-folk', 'Indie folk', 'house-shows'),
  ('diy-venues', 'DIY venues', 'house-shows'),
  ('art', 'Art', null),
  ('open-studios', 'Open studios', 'art'),
  ('ceramics', 'Ceramics', 'open-studios'),
  ('printmaking', 'Printmaking', 'open-studios'),
  ('galleries', 'Galleries', 'art'),
  ('first-fridays', 'First Fridays', 'galleries'),
  ('photography', 'Photography', 'galleries'),
  ('murals', 'Murals & street art', 'art'),
  ('mural-walks', 'Mural walks', 'murals'),
  ('sticker-art', 'Sticker & paste-up art', 'murals');

create table public.moments (
  id text primary key check (char_length(id) between 1 and 80),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  photo text not null check (char_length(photo) between 1 and 2048),
  caption text not null check (char_length(caption) between 1 and 280),
  place text not null check (char_length(place) between 1 and 80),
  neighborhood text not null check (char_length(neighborhood) <= 60),
  date date not null,
  interest_ids text[] not null check (cardinality(interest_ids) between 1 and 12),
  activity text not null default '' check (char_length(activity) <= 80),
  created_at timestamptz not null default now()
);
create index moments_owner on public.moments (owner_id);
create index moments_created on public.moments (created_at desc);

create table public.saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  moment_id text not null references public.moments (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, moment_id)
);

create table public.spaces (
  id text primary key check (char_length(id) between 1 and 80),
  kind text not null check (kind in ('pair', 'group')),
  name text not null default '' check (char_length(name) <= 60),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  interest_ids text[] not null default '{}' check (cardinality(interest_ids) <= 12),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.space_members (
  space_id text not null references public.spaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('member', 'invited', 'requested')),
  created_at timestamptz not null default clock_timestamp(),
  primary key (space_id, user_id)
);
create index space_members_user on public.space_members (user_id);

create table public.connections (
  id text primary key check (char_length(id) between 1 and 80),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  from_moment text not null references public.moments (id) on delete cascade,
  to_moment text not null references public.moments (id) on delete cascade,
  shared_interest_ids text[] not null default '{}' check (cardinality(shared_interest_ids) <= 12),
  note text not null default '' check (char_length(note) <= 140),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  space_id text references public.spaces (id) on delete set null,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_user <> to_user)
);
-- At most one open request between two people, whichever of them sent it.
create unique index connections_one_pending on public.connections (least(from_user, to_user), greatest(from_user, to_user)) where status = 'pending';
create index connections_to on public.connections (to_user);

create table public.space_nodes (
  space_id text not null references public.spaces (id) on delete cascade,
  moment_id text not null references public.moments (id) on delete cascade,
  x double precision not null,
  y double precision not null,
  added_by uuid not null references public.profiles (id) on delete cascade,
  primary key (space_id, moment_id)
);

create table public.space_links (
  id text primary key check (char_length(id) between 1 and 120),
  space_id text not null references public.spaces (id) on delete cascade,
  a text not null references public.moments (id) on delete cascade,
  b text not null references public.moments (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  reason_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  check (a <> b)
);
create index space_links_space on public.space_links (space_id);

create table public.messages (
  id text primary key check (char_length(id) between 1 and 120),
  space_id text not null references public.spaces (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  moment_id text references public.moments (id) on delete set null,
  system boolean not null default false,
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or moment_id is not null or system)
);
create index messages_space on public.messages (space_id, created_at);

create table public.plans (
  id text primary key check (char_length(id) between 1 and 80),
  space_id text not null unique references public.spaces (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  date date not null,
  status text not null default 'draft' check (status in ('draft', 'proposed')),
  proposed_by uuid references public.profiles (id) on delete set null
);

create table public.plan_rsvps (
  plan_id text not null references public.plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rsvp text not null check (rsvp in ('going', 'maybe', 'no')),
  primary key (plan_id, user_id)
);

create table public.plan_stops (
  id text primary key check (char_length(id) between 1 and 80),
  plan_id text not null references public.plans (id) on delete cascade,
  moment_id text references public.moments (id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  place text not null default '' check (char_length(place) <= 80),
  time text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  duration_min integer not null check (duration_min between 15 and 720)
);
create index plan_stops_plan on public.plan_stops (plan_id);

-- ── Helpers used by the rules (security definer so the rules do not recurse) ───────────────────

create function public.is_space_member(p_space text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members where space_id = p_space and user_id = auth.uid() and status = 'member')
$$;

create function public.is_space_owner(p_space text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from spaces where id = p_space and owner_id = auth.uid())
$$;

create function public.is_member_of(p_space text, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members where space_id = p_space and user_id = p_user and status = 'member')
$$;

-- A space is visible to anyone with a row in it (member, invited, asked to join), and public groups to everyone.
create function public.can_see_space(p_space text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members where space_id = p_space and user_id = auth.uid())
      or exists (select 1 from spaces where id = p_space and kind = 'group' and is_public)
$$;

-- True when the signed-in person shares a space (pair or group) with p_user, or is p_user.
create function public.shares_space_with(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_user = auth.uid() or exists (
    select 1 from space_members mine join space_members theirs on theirs.space_id = mine.space_id
    where mine.user_id = auth.uid() and mine.status = 'member' and theirs.user_id = p_user and theirs.status = 'member'
  )
$$;

create function public.plan_space(p_plan text) returns text
language sql stable security definer set search_path = public as $$
  select space_id from plans where id = p_plan
$$;

-- ── Privileges: signed-out visitors get nothing; updates are limited to the columns people edit ──

revoke all on all tables in schema public from anon;
grant select, insert, delete on all tables in schema public to authenticated;
revoke update on all tables in schema public from authenticated;
grant update (name, avatar, neighborhood, interest_ids) on public.profiles to authenticated;
grant update (bio) on public.profile_bios to authenticated;
grant update (photo, caption, place, neighborhood, date, interest_ids, activity) on public.moments to authenticated;
grant update (name, interest_ids, is_public) on public.spaces to authenticated;
grant update (status) on public.space_members to authenticated;
grant update (status, responded_at) on public.connections to authenticated;
grant update (x, y) on public.space_nodes to authenticated;
grant update (title, date, status, proposed_by) on public.plans to authenticated;
grant update (rsvp) on public.plan_rsvps to authenticated;
grant update (title, place, time, duration_min, moment_id) on public.plan_stops to authenticated;

revoke all on function public.is_space_member, public.is_space_owner, public.is_member_of, public.can_see_space, public.shares_space_with, public.plan_space from public, anon;
grant execute on function public.is_space_member, public.is_space_owner, public.is_member_of, public.can_see_space, public.shares_space_with, public.plan_space to authenticated;

-- ── Row-level security ──────────────────────────────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.profile_bios enable row level security;
alter table public.interests enable row level security;
alter table public.moments enable row level security;
alter table public.saves enable row level security;
alter table public.spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.connections enable row level security;
alter table public.space_nodes enable row level security;
alter table public.space_links enable row level security;
alter table public.messages enable row level security;
alter table public.plans enable row level security;
alter table public.plan_rsvps enable row level security;
alter table public.plan_stops enable row level security;

create policy "profiles are visible to signed-in people" on public.profiles for select to authenticated using (true);
create policy "people create their own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "people edit their own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "bios are visible to the person and people they are connected with" on public.profile_bios for select to authenticated using (public.shares_space_with(id));
create policy "people write their own bio" on public.profile_bios for insert to authenticated with check (id = auth.uid());
create policy "people edit their own bio" on public.profile_bios for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "interests are visible to signed-in people" on public.interests for select to authenticated using (true);
-- Anyone can start an interest, at the top level or up to two levels under an existing one.
create policy "people start interests" on public.interests for insert to authenticated with check (
  -- "interests.parent_id" is the new row; a bare "parent_id" inside the subquery would mean the parent's own column.
  created_by = auth.uid() and (
    interests.parent_id is null
    or exists (
      select 1 from public.interests p
      where p.id = interests.parent_id and (p.parent_id is null or exists (select 1 from public.interests g where g.id = p.parent_id and g.parent_id is null))
    )
  )
);

create policy "moments are visible to signed-in people" on public.moments for select to authenticated using (true);
create policy "people post their own moments" on public.moments for insert to authenticated with check (owner_id = auth.uid());
create policy "people edit their own moments" on public.moments for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "people delete their own moments" on public.moments for delete to authenticated using (owner_id = auth.uid());

create policy "saves are private" on public.saves for select to authenticated using (user_id = auth.uid());
create policy "people save for themselves" on public.saves for insert to authenticated with check (user_id = auth.uid());
create policy "people unsave their own" on public.saves for delete to authenticated using (user_id = auth.uid());

create policy "spaces are visible to the people in them" on public.spaces for select to authenticated using (public.can_see_space(id));
create policy "people start groups" on public.spaces for insert to authenticated with check (owner_id = auth.uid() and kind = 'group');
create policy "owners edit their groups" on public.spaces for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "members are visible with their space" on public.space_members for select to authenticated using (user_id = auth.uid() or public.can_see_space(space_id));
create policy "owners invite, people ask to join" on public.space_members for insert to authenticated with check (
  (public.is_space_owner(space_id) and (status = 'invited' or (status = 'member' and user_id = auth.uid())))
  or (user_id = auth.uid() and status = 'requested' and exists (select 1 from public.spaces s where s.id = space_id and s.kind = 'group' and s.is_public))
);
create policy "invitees accept, owners approve" on public.space_members for update to authenticated
  using ((user_id = auth.uid() and status = 'invited') or (status = 'requested' and public.is_space_owner(space_id)))
  with check (status = 'member');
create policy "people leave, owners remove" on public.space_members for delete to authenticated using (user_id = auth.uid() or public.is_space_owner(space_id));

create policy "requests are visible to the two people" on public.connections for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());
create policy "people send requests from their own moment" on public.connections for insert to authenticated with check (
  from_user = auth.uid() and status = 'pending' and space_id is null and responded_at is null
  and exists (select 1 from public.moments m where m.id = from_moment and m.owner_id = auth.uid())
  and exists (select 1 from public.moments m where m.id = to_moment and m.owner_id = to_user)
);
create policy "senders cancel, receivers decline" on public.connections for update to authenticated
  using (status = 'pending' and (from_user = auth.uid() or to_user = auth.uid()))
  with check ((from_user = auth.uid() and status = 'cancelled') or (to_user = auth.uid() and status = 'declined'));

create policy "members see the moments in their space" on public.space_nodes for select to authenticated using (public.is_space_member(space_id));
create policy "members add moments" on public.space_nodes for insert to authenticated with check (public.is_space_member(space_id) and public.is_member_of(space_id, added_by));
create policy "members arrange moments" on public.space_nodes for update to authenticated using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));
create policy "members remove moments" on public.space_nodes for delete to authenticated using (public.is_space_member(space_id));

create policy "members see links" on public.space_links for select to authenticated using (public.is_space_member(space_id));
create policy "members link moments" on public.space_links for insert to authenticated with check (public.is_space_member(space_id) and public.is_member_of(space_id, created_by));
create policy "members unlink moments" on public.space_links for delete to authenticated using (public.is_space_member(space_id));

create policy "members read the chat" on public.messages for select to authenticated using (public.is_space_member(space_id));
create policy "members write in the chat" on public.messages for insert to authenticated with check (
  public.is_space_member(space_id) and (author_id = auth.uid() or (system and public.is_member_of(space_id, author_id)))
);

create policy "members see the plan" on public.plans for select to authenticated using (public.is_space_member(space_id));
create policy "members start the plan" on public.plans for insert to authenticated with check (public.is_space_member(space_id));
create policy "members edit the plan" on public.plans for update to authenticated using (public.is_space_member(space_id)) with check (public.is_space_member(space_id));

create policy "members see answers" on public.plan_rsvps for select to authenticated using (public.is_space_member(public.plan_space(plan_id)));
create policy "people answer for themselves" on public.plan_rsvps for insert to authenticated with check (user_id = auth.uid() and public.is_space_member(public.plan_space(plan_id)));
create policy "people change their answer" on public.plan_rsvps for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Changing a proposed plan clears everyone's answers, so any member may delete them.
create policy "members clear answers" on public.plan_rsvps for delete to authenticated using (public.is_space_member(public.plan_space(plan_id)));

create policy "members see stops" on public.plan_stops for select to authenticated using (public.is_space_member(public.plan_space(plan_id)));
create policy "members add stops" on public.plan_stops for insert to authenticated with check (public.is_space_member(public.plan_space(plan_id)));
create policy "members edit stops" on public.plan_stops for update to authenticated using (public.is_space_member(public.plan_space(plan_id))) with check (public.is_space_member(public.plan_space(plan_id)));
create policy "members remove stops" on public.plan_stops for delete to authenticated using (public.is_space_member(public.plan_space(plan_id)));

-- ── Accepting a request ─────────────────────────────────────────────────────────────────────────
-- Creates the private space, both memberships, the two linked moments and the first messages in one
-- transaction. Only the person the request was sent to can call it, and only while it is pending.

create function public.accept_connection(p_connection text, p_space text, p_interest_ids text[], p_opening text)
returns void language plpgsql security definer set search_path = public as $$
declare
  c connections%rowtype;
begin
  select * into c from connections where id = p_connection for update;
  if not found or c.to_user is distinct from auth.uid() then
    raise exception 'connection not found' using errcode = 'P0002';
  end if;
  if c.status <> 'pending' then
    raise exception 'connection is no longer pending' using errcode = 'P0001';
  end if;

  insert into spaces (id, kind, name, owner_id, interest_ids, is_public)
    values (p_space, 'pair', '', c.from_user, coalesce(p_interest_ids[1:8], '{}'), false);
  insert into space_members (space_id, user_id, status) values (p_space, c.from_user, 'member');
  insert into space_members (space_id, user_id, status) values (p_space, c.to_user, 'member');
  update connections set status = 'accepted', space_id = p_space, responded_at = now() where id = c.id;
  insert into space_nodes (space_id, moment_id, x, y, added_by) values
    (p_space, c.from_moment, -110, 0, c.from_user),
    (p_space, c.to_moment, 110, 0, c.to_user);
  insert into space_links (id, space_id, a, b, created_by, reason_ids)
    values (p_space || '-link0', p_space, c.from_moment, c.to_moment, c.from_user, c.shared_interest_ids);
  insert into messages (id, space_id, author_id, body, system, created_at)
    values (p_space || '-sys0', p_space, c.to_user, left(coalesce(nullif(trim(p_opening), ''), 'You are connected'), 300), true, clock_timestamp());
  if char_length(trim(c.note)) > 0 then
    insert into messages (id, space_id, author_id, body, system, created_at)
      values (p_space || '-note', p_space, c.from_user, trim(c.note), false, clock_timestamp() + interval '1 millisecond');
  end if;
end
$$;

revoke all on function public.accept_connection from public, anon;
grant execute on function public.accept_connection to authenticated;

-- ── Live updates, live signals and photos (only on a real Supabase project) ─────────────────────

do $block$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.profiles, public.profile_bios, public.interests, public.moments, public.saves, public.spaces, public.space_members, public.connections,
      public.space_nodes, public.space_links, public.messages, public.plans, public.plan_rsvps, public.plan_stops;
  end if;

  -- Presence, typing and live dragging travel on a private channel per space ("space:<id>"); only members may join it.
  if to_regclass('realtime.messages') is not null then
    execute $p$create policy "members use their space's live channel" on realtime.messages for select to authenticated
      using (realtime.topic() like 'space:%' and public.is_space_member(substring(realtime.topic() from 7)))$p$;
    execute $p$create policy "members send on their space's live channel" on realtime.messages for insert to authenticated
      with check (realtime.topic() like 'space:%' and public.is_space_member(substring(realtime.topic() from 7)))$p$;
  end if;

  -- Photos: anyone signed in can view; people upload only into a folder named after their own id.
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
      on conflict (id) do nothing;
    execute $p$create policy "people upload their own photos" on storage.objects for insert to authenticated
      with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "people replace their own photos" on storage.objects for update to authenticated
      using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "people delete their own photos" on storage.objects for delete to authenticated
      using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  end if;
end
$block$;
