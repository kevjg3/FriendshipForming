import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * Runs the real migration in an in-process Postgres and checks the access rules as different people.
 * The few Supabase pieces the migration relies on (roles, auth.uid(), auth.users) are stood in for here.
 */
const MIGRATION_DIR = fileURLToPath(new URL('../migrations/', import.meta.url))
const MIGRATION = readdirSync(MIGRATION_DIR).filter((file) => file.endsWith('.sql')).sort().map((file) => readFileSync(`${MIGRATION_DIR}/${file}`, 'utf8')).join('\n')

const SUPABASE_STANDINS = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`

const MAYA = '00000000-0000-4000-8000-00000000000a'
const ALEX = '00000000-0000-4000-8000-00000000000b'
const TAYLOR = '00000000-0000-4000-8000-00000000000c'
/** Signed up, but in no space with anyone. */
const SAM = '00000000-0000-4000-8000-00000000000d'

let pg: PGlite

async function as<T>(userId: string | null, run: () => Promise<T>): Promise<T> {
  await pg.exec(userId ? `set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);` : `set role anon; select set_config('request.jwt.claim.sub', '', false);`)
  try {
    return await run()
  } finally {
    await pg.exec('reset role;')
  }
}

const rows = async (sql: string, params: unknown[] = []) => (await pg.query(sql, params)).rows
const count = async (sql: string, params: unknown[] = []) => (await rows(sql, params)).length

beforeAll(async () => {
  pg = new PGlite()
  await pg.exec(SUPABASE_STANDINS)
  await pg.exec(MIGRATION)
  for (const [id, name] of [[MAYA, 'Maya'], [ALEX, 'Alex'], [TAYLOR, 'Taylor'], [SAM, 'Sam']]) {
    await pg.query('insert into auth.users (id) values ($1)', [id])
    await as(id, async () => {
      await pg.query(`insert into profiles (id, name, neighborhood, interest_ids) values ($1, $2, 'Fishtown', '{books}')`, [id, name])
      await pg.query(`insert into profile_bios (id, bio) values ($1, $2)`, [id, `${name}'s private line`])
    })
  }
  await as(MAYA, () => pg.query(`insert into moments (id, owner_id, photo, caption, place, neighborhood, date, interest_ids) values ('m-maya', $1, 'p', 'Reading', 'Lark', 'Fishtown', '2026-11-16', '{indie-bookstores}')`, [MAYA]))
  await as(ALEX, () => pg.query(`insert into moments (id, owner_id, photo, caption, place, neighborhood, date, interest_ids) values ('m-alex', $1, 'p', 'Corner', 'Corner Books', 'Rittenhouse', '2026-11-16', '{indie-bookstores}')`, [ALEX]))
  await as(TAYLOR, () => pg.query(`insert into moments (id, owner_id, photo, caption, place, neighborhood, date, interest_ids) values ('m-taylor', $1, 'p', 'Crates', 'Groove', 'Fishtown', '2026-11-16', '{vinyl}')`, [TAYLOR]))
}, 60_000)

describe('profiles and moments', () => {
  it('are visible to signed-in people and hidden from signed-out visitors', async () => {
    expect(await as(TAYLOR, () => count('select * from profiles'))).toBe(4)
    expect(await as(TAYLOR, () => count('select * from moments'))).toBe(3)
    await expect(as(null, () => rows('select * from profiles'))).rejects.toThrow(/permission denied/)
  })

  it('can only be created and changed by their owner', async () => {
    await expect(as(MAYA, () => rows(`insert into moments (id, owner_id, photo, caption, place, neighborhood, date, interest_ids) values ('fake', $1, 'p', 'x', 'y', 'z', '2026-11-16', '{books}')`, [ALEX]))).rejects.toThrow(/row-level security/)
    await as(MAYA, () => rows(`update moments set caption = 'hijacked' where id = 'm-alex'`))
    expect((await rows(`select caption from moments where id = 'm-alex'`))[0]).toEqual({ caption: 'Corner' })
    await as(MAYA, () => rows(`update profiles set name = 'Not Alex' where id = $1`, [ALEX]))
    expect((await rows(`select name from profiles where id = $1`, [ALEX]))[0]).toEqual({ name: 'Alex' })
  })
})

describe('moment discussion', () => {
  it('saves reactions and comments through the app mutation path and enforces authorship', async () => {
    const comment = { id: 'comment-1', moment_id: 'm-maya', user_id: ALEX, body: 'Great spot!', created_at: new Date().toISOString() }
    const reaction = { moment_id: 'm-maya', user_id: ALEX, kind: 'Like' }
    const ops = [{ table: 'comments', kind: 'insert', row: comment }, { table: 'reactions', kind: 'insert', row: reaction }]
    await as(ALEX, () => rows("select apply_changes('discussion-1', $1)", [JSON.stringify(ops)]))
    expect(await as(MAYA, () => count("select from comments where id='comment-1'"))).toBe(1)
    await expect(as(MAYA, () => rows("insert into comments values ('fake-comment','m-maya',$1,'Hello',now())", [ALEX]))).rejects.toThrow(/row-level security/)
    const remove = (user: string) => as(user, () => rows("delete from comments where id='comment-1' returning id"))
    expect(await remove(TAYLOR)).toHaveLength(0)
    expect(await remove(MAYA)).toHaveLength(1)
    await as(ALEX, () => rows("select apply_changes('discussion-repost', $1)", [JSON.stringify([ops[0]])]))
    expect(await remove(ALEX)).toHaveLength(1)
    await as(MAYA, () => rows("delete from reactions where moment_id='m-maya'"))
    expect(await as(ALEX, () => count("select from reactions where moment_id='m-maya'"))).toBe(1)
    await as(ALEX, () => rows("update reactions set kind='Love' where moment_id='m-maya'"))
    await as(ALEX, () => rows("delete from reactions where moment_id='m-maya'"))
    expect(await as(MAYA, () => count("select from reactions where moment_id='m-maya'"))).toBe(0)
  })
})

describe('connection requests', () => {
  it('can only be sent from your own moment to the owner of the other one', async () => {
    await expect(as(MAYA, () => rows(`insert into connections (id, from_user, to_user, from_moment, to_moment) values ('bad', $1, $2, 'm-taylor', 'm-alex')`, [MAYA, ALEX]))).rejects.toThrow(/row-level security/)
    await expect(as(MAYA, () => rows(`insert into connections (id, from_user, to_user, from_moment, to_moment, status) values ('bad2', $1, $2, 'm-maya', 'm-alex', 'accepted')`, [MAYA, ALEX]))).rejects.toThrow(/row-level security/)
    await as(MAYA, () => rows(`insert into connections (id, from_user, to_user, from_moment, to_moment, shared_interest_ids, note) values ('c1', $1, $2, 'm-maya', 'm-alex', '{indie-bookstores}', 'Is that Corner Books?')`, [MAYA, ALEX]))
  })

  it('are visible only to the two people in them', async () => {
    expect(await as(ALEX, () => count('select * from connections'))).toBe(1)
    expect(await as(TAYLOR, () => count('select * from connections'))).toBe(0)
  })

  it('allow only one open request between two people', async () => {
    await expect(as(ALEX, () => rows(`insert into connections (id, from_user, to_user, from_moment, to_moment) values ('c-back', $1, $2, 'm-alex', 'm-maya')`, [ALEX, MAYA]))).rejects.toThrow(/duplicate key/)
  })

  it('cannot be accepted by the sender, or edited beyond its status', async () => {
    await expect(as(MAYA, () => rows(`select accept_connection('c1', 's1', '{}', 'x')`))).rejects.toThrow(/not found/)
    await expect(as(ALEX, () => rows(`update connections set note = 'changed' where id = 'c1'`))).rejects.toThrow(/permission denied/)
    await expect(as(ALEX, () => rows(`update connections set status = 'accepted' where id = 'c1'`))).rejects.toThrow(/row-level security/)
  })

  it('when accepted, open a private space that only the two of them can see', async () => {
    await as(ALEX, () => rows(`select accept_connection('c1', 's1', '{indie-bookstores}', 'Maya and Alex connected over Indie bookstores')`))
    expect((await rows(`select status, space_id from connections where id = 'c1'`))[0]).toEqual({ status: 'accepted', space_id: 's1' })

    for (const person of [MAYA, ALEX]) {
      expect(await as(person, () => count(`select * from spaces where id = 's1'`))).toBe(1)
      expect(await as(person, () => count(`select * from space_nodes where space_id = 's1'`))).toBe(2)
      expect(await as(person, () => rows(`select body from messages where space_id = 's1' order by created_at`))).toEqual([
        { body: 'Maya and Alex connected over Indie bookstores' },
        { body: 'Is that Corner Books?' },
      ])
    }
    expect(await as(TAYLOR, () => count(`select * from spaces where id = 's1'`))).toBe(0)
    expect(await as(TAYLOR, () => count(`select * from messages`))).toBe(0)
    expect(await as(TAYLOR, () => count(`select * from space_nodes`))).toBe(0)
    await expect(as(ALEX, () => rows(`select accept_connection('c1', 's2', '{}', 'again')`))).rejects.toThrow(/no longer pending/)
  })
})

describe('inside a shared space', () => {
  it('accepts friend tags and refuses tags of unconnected people', async () => {
    const publish = (friend: string) => as(MAYA, () => rows(
      `insert into moments (id,owner_id,photo,caption,place,neighborhood,interest_ids,date,tagged_friend_ids)
       values ('tag-test',$1,'p','Reading','Lark','Fishtown','{books}','2026-11-16',array[$2::uuid])`, [MAYA, friend]))
    await expect(publish(SAM)).rejects.toThrow(/Only current friends/)
    await publish(ALEX)
    expect(await rows("select tagged_friend_ids from moments where id='tag-test'")).toEqual([{ tagged_friend_ids: [ALEX] }])
    await pg.exec("delete from moments where id='tag-test'")
  })

  it('only members can write in the chat, and only as themselves', async () => {
    await as(MAYA, () => rows(`insert into messages (id, space_id, author_id, body) values ('m1', 's1', $1, 'Saturday?')`, [MAYA]))
    await expect(as(MAYA, () => rows(`insert into messages (id, space_id, author_id, body) values ('m2', 's1', $1, 'Pretending to be Alex')`, [ALEX]))).rejects.toThrow(/row-level security/)
    await expect(as(TAYLOR, () => rows(`insert into messages (id, space_id, author_id, body) values ('m3', 's1', $1, 'Let me in')`, [TAYLOR]))).rejects.toThrow(/row-level security/)
  })

  it('only members can see and edit the plan, and people answer only for themselves', async () => {
    await as(MAYA, () => rows(`insert into plans (id, space_id, title, date) values ('p1', 's1', 'A Bookish Afternoon', '2026-11-21')`))
    await as(ALEX, () => rows(`insert into plan_stops (id, plan_id, title, place, time, duration_min) values ('st1', 'p1', 'Browse the shelves', 'Corner Books', '14:00', 60)`))
    expect(await as(TAYLOR, () => count('select * from plans'))).toBe(0)
    expect(await as(TAYLOR, () => count('select * from plan_stops'))).toBe(0)
    await expect(as(TAYLOR, () => rows(`insert into plan_stops (id, plan_id, title, time, duration_min) values ('st2', 'p1', 'x', '15:00', 60)`))).rejects.toThrow(/row-level security/)
    await expect(as(ALEX, () => rows(`insert into plan_rsvps (plan_id, user_id, rsvp) values ('p1', $1, 'going')`, [MAYA]))).rejects.toThrow(/row-level security/)
    await as(ALEX, () => rows(`insert into plan_rsvps (plan_id, user_id, rsvp) values ('p1', $1, 'going')`, [ALEX]))
    await expect(as(MAYA, () => rows(`update plan_stops set time = '25:00' where id = 'st1'`))).rejects.toThrow(/check constraint/)
  })
})

describe('groups', () => {
  it('an owner invites people, who choose to join', async () => {
    await as(MAYA, async () => {
      await rows(`insert into spaces (id, kind, name, owner_id, is_public) values ('g1', 'group', 'Book circle', $1, true)`, [MAYA])
      await rows(`insert into space_members (space_id, user_id, status) values ('g1', $1, 'member'), ('g1', $2, 'invited')`, [MAYA, TAYLOR])
    })
    expect(await as(TAYLOR, () => count(`select * from spaces where id = 'g1'`))).toBe(1)
    expect(await as(TAYLOR, () => count(`select * from messages where space_id = 'g1'`))).toBe(0)
    await as(TAYLOR, () => rows(`update space_members set status = 'member' where space_id = 'g1' and user_id = $1`, [TAYLOR]))
    expect((await rows(`select status from space_members where space_id = 'g1' and user_id = $1`, [TAYLOR]))[0]).toEqual({ status: 'member' })
  })

  it('nobody can add themselves as a member, but anyone can ask to join a public group', async () => {
    await expect(as(ALEX, () => rows(`insert into space_members (space_id, user_id, status) values ('g1', $1, 'member')`, [ALEX]))).rejects.toThrow(/row-level security/)
    await as(ALEX, () => rows(`insert into space_members (space_id, user_id, status) values ('g1', $1, 'requested')`, [ALEX]))
    await as(ALEX, () => rows(`update space_members set status = 'member' where space_id = 'g1' and user_id = $1`, [ALEX]))
    expect((await rows(`select status from space_members where space_id = 'g1' and user_id = $1`, [ALEX]))[0]).toEqual({ status: 'requested' })
    await as(MAYA, () => rows(`update space_members set status = 'member' where space_id = 'g1' and user_id = $1`, [ALEX]))
    expect((await rows(`select status from space_members where space_id = 'g1' and user_id = $1`, [ALEX]))[0]).toEqual({ status: 'member' })
  })

  it('nobody can start a private pair space by hand', async () => {
    await expect(as(TAYLOR, () => rows(`insert into spaces (id, kind, owner_id) values ('fake-pair', 'pair', $1)`, [TAYLOR]))).rejects.toThrow(/row-level security/)
  })
})

describe('bios', () => {
  it('stay private until people are connected', async () => {
    // By now Maya, Alex and Taylor share spaces; Sam shares none with anyone.
    expect(await as(ALEX, () => rows(`select bio from profile_bios where id = $1`, [MAYA]))).toEqual([{ bio: "Maya's private line" }])
    expect(await as(TAYLOR, () => count(`select * from profile_bios where id = $1`, [ALEX]))).toBe(1)
    expect(await as(SAM, () => count(`select * from profile_bios where id <> $1`, [SAM]))).toBe(0)
    expect(await as(MAYA, () => count(`select * from profile_bios where id = $1`, [SAM]))).toBe(0)
    expect(await as(SAM, () => count(`select * from profile_bios where id = $1`, [SAM]))).toBe(1)
    await as(SAM, () => rows(`update profile_bios set bio = 'hijacked' where id = $1`, [MAYA]))
    expect((await rows(`select bio from profile_bios where id = $1`, [MAYA]))[0]).toEqual({ bio: "Maya's private line" })
  })
})

describe('interests', () => {
  it('come with starters, and anyone can start a new one', async () => {
    expect(await as(SAM, () => count(`select * from interests where parent_id is null`))).toBe(5)
    await as(SAM, () => rows(`insert into interests (id, name, created_by) values ('rock-climbing', 'Rock climbing', $1)`, [SAM]))
    await as(SAM, () => rows(`insert into interests (id, name, parent_id, created_by) values ('bouldering', 'Bouldering', 'rock-climbing', $1)`, [SAM]))
    expect(await as(MAYA, () => rows(`select name from interests where id = 'rock-climbing'`))).toEqual([{ name: 'Rock climbing' }])
  })

  it('protect ownership, names, and the category hierarchy', async () => {
    await expect(as(SAM, () => rows(`insert into interests (id, name, created_by) values ('sailing', 'Sailing', $1)`, [MAYA]))).rejects.toThrow(/row-level security/)
    await expect(as(SAM, () => rows(`insert into interests (id, name, created_by) values ('Not A Slug', 'x y', $1)`, [SAM]))).rejects.toThrow(/check constraint/)
    await expect(as(SAM, () => rows(`insert into interests (id, name, parent_id, created_by) values ('v4-boulders', 'V4 boulders', 'bouldering', $1)`, [SAM]))).resolves.toBeDefined()
    await expect(as(SAM, () => rows(`insert into interests (id, name, parent_id, created_by) values ('too-deep', 'Too deep', 'v4-boulders', $1)`, [SAM]))).rejects.toThrow(/row-level security/)
    await expect(as(MAYA, () => rows(`update interests set name = 'Rock sitting' where id = 'rock-climbing'`))).rejects.toThrow(/permission denied/)
    await expect(as(SAM, () => rows(`delete from interests where id = 'rock-climbing'`))).rejects.toThrow(/in use/)
    expect(await count(`select * from interests where id = 'rock-climbing'`)).toBe(1)
  })
})

describe('saves', () => {
  it('are private to the person who saved', async () => {
    await as(MAYA, () => rows(`insert into saves (user_id, moment_id) values ($1, 'm-taylor')`, [MAYA]))
    expect(await as(MAYA, () => count('select * from saves'))).toBe(1)
    expect(await as(TAYLOR, () => count('select * from saves'))).toBe(0)
  })
})

describe('review hardening', () => {
  const apply = (id: string, ops: unknown[]) => rows('select apply_changes($1, $2::jsonb)', [id, JSON.stringify(ops)])
  it('rejects forged system events even from a member', async () => {
    for (const author of [MAYA, ALEX]) {
      await expect(as(MAYA, () => rows(`insert into messages(id,space_id,author_id,body,system) values('forged','s1',$1,'Alex agreed',true)`, [author]))).rejects.toThrow(/row-level security/)
    }
  })

  it('rolls back every part of an action when a later write is refused', async () => {
    await expect(as(MAYA, () => apply('atomic-fail', [
      { kind: 'update', table: 'profiles', key: { id: MAYA }, changes: { name: 'Unsaved name' }, expected: { name: 'Maya' } },
      { kind: 'update', table: 'profiles', key: { id: ALEX }, changes: { name: 'Fake Alex' } },
    ]))).rejects.toThrow(/changed since/)
    expect((await rows('select name from profiles where id=$1', [MAYA]))[0]).toEqual({ name: 'Maya' })
    expect(await count(`select * from mutation_receipts where id='atomic-fail'`)).toBe(0)
  })

  it('retries a committed request without repeating it and rejects stale edits', async () => {
    const ops = [{ kind: 'update', table: 'profiles', key: { id: MAYA }, changes: { name: 'Maya J' }, expected: { name: 'Maya' } }]
    await as(MAYA, () => apply('retry-once', ops))
    await as(MAYA, () => apply('retry-once', ops))
    expect((await rows('select name from profiles where id=$1', [MAYA]))[0]).toEqual({ name: 'Maya J' })
    await expect(as(MAYA, () => apply('stale-edit', [{ ...ops[0], changes: { name: 'Maya K' } }]))).rejects.toThrow(/changed since/)
    await expect(as(SAM, () => apply('retry-once', ops))).rejects.toThrow(/save id already used/)
    await as(MAYA, () => rows(`update profiles set name='Maya' where id=$1`, [MAYA]))
  })

  it('records group events on the server and accepts a repeated acceptance safely', async () => {
    await as(MAYA, () => apply('group-save', [
      { kind: 'insert', table: 'spaces', row: { id: 'atomic-group', kind: 'group', name: 'Weekend books', owner_id: MAYA } },
      { kind: 'insert', table: 'space_members', row: { space_id: 'atomic-group', user_id: MAYA, status: 'member' } },
    ]))
    expect(await as(MAYA, () => rows(`select author_id,body,system from messages where space_id='atomic-group'`))).toEqual([{ author_id: MAYA, body: 'Maya started Weekend books', system: true }])
    await as(ALEX, () => rows(`select accept_connection('c1','s1','{}','forged opening')`))
    expect(await count(`select * from messages where id='s1-sys0'`)).toBe(1)
  })

  it('serializes plan revisions and preserves archived itineraries', async () => {
    const operation = [{ kind: 'update', table: 'plans', key: { id: 'p1' }, changes: { title: 'Updated together' }, expected: { title: 'A Bookish Afternoon' } }]
    const save = () => rows('select apply_changes($1,$2::jsonb,$3::jsonb)', ['plan-version', JSON.stringify(operation), JSON.stringify([{ id: 'p1', revision: 0 }])])
    await as(MAYA, save)
    await as(MAYA, save)
    expect((await rows(`select title,revision from plans where id='p1'`))[0]).toEqual({ title: 'Updated together', revision: 1 })
    await expect(as(ALEX, () => rows(`select apply_changes('stale-plan','[]','[{"id":"p1","revision":0}]')`))).rejects.toThrow(/Plan changed/)
    await as(MAYA, () => apply('archive-plan', [{ kind: 'update', table: 'plans', key: { id: 'p1' }, changes: { status: 'archived' } }, { kind: 'insert', table: 'plans', row: { id: 'p-next', space_id: 's1', title: 'Next time', date: '2026-12-01' } }]))
    expect(await count(`select * from plans where space_id='s1'`)).toBe(2)
    expect(await count(`select * from plan_stops where plan_id='p1'`)).toBe(1)
  })

  it('keeps read markers private and monotonic across devices', async () => {
    await as(MAYA, () => apply('read-first', [{ kind: 'insert', table: 'space_reads', row: { space_id: 's1', user_id: MAYA, last_read_at: '2026-11-17T12:00:00Z' } }]))
    await as(MAYA, () => apply('read-stale', [{ kind: 'insert', table: 'space_reads', row: { space_id: 's1', user_id: MAYA, last_read_at: '2026-11-16T12:00:00Z' } }]))
    expect(await as(ALEX, () => count('select * from space_reads'))).toBe(0)
    expect((await as(MAYA, () => rows(`select last_read_at::text as read from space_reads where space_id='s1'`)))[0]).toEqual({ read: '2026-11-17 12:00:00+00' })
    await expect(as(ALEX, () => apply('fake-read', [{ kind: 'insert', table: 'space_reads', row: { space_id: 's1', user_id: MAYA, last_read_at: '2026-11-18T12:00:00Z' } }]))).rejects.toThrow(/row-level security/)
  })

  it('enforces blocks and keeps reports private', async () => {
    await as(MAYA, () => apply('block-alex', [{ kind: 'insert', table: 'blocks', row: { blocker_id: MAYA, blocked_id: ALEX } }]))
    for (const person of [MAYA, ALEX]) await expect(as(person, () => rows(`insert into messages(id,space_id,author_id,body) values('blocked-message','s1',$1,'Hello')`, [person]))).rejects.toThrow(/row-level security/)
    await expect(as(ALEX, () => rows(`insert into connections(id,from_user,to_user,from_moment,to_moment) values('blocked-request',$1,$2,'m-alex','m-maya')`, [ALEX, MAYA]))).rejects.toThrow(/row-level security/)
    await as(MAYA, () => apply('report-alex', [{ kind: 'insert', table: 'reports', row: { id: 'report-1', reporter_id: MAYA, subject_id: ALEX, reason: 'Unwanted contact' } }]))
    expect(await as(MAYA, () => count('select * from reports'))).toBe(1)
    expect(await as(ALEX, () => count('select * from reports'))).toBe(0)
    expect(await as(SAM, () => count('select * from blocks'))).toBe(0)
    await as(ALEX, () => rows(`delete from blocks where blocker_id=$1`, [MAYA]))
    expect(await count('select * from blocks')).toBe(1)
    await as(MAYA, () => rows(`delete from blocks where blocker_id=$1`, [MAYA]))
  })

  it('requires a successor when an organiser leaves and removes their access', async () => {
    await as(MAYA, () => rows(`insert into space_members(space_id,user_id,status) values('atomic-group',$1,'invited')`, [ALEX]))
    await as(ALEX, () => rows(`update space_members set status='member' where space_id='atomic-group' and user_id=$1`, [ALEX]))
    await expect(as(MAYA, () => rows(`select leave_group('atomic-group',null,'leave-invalid')`))).rejects.toThrow(/Choose another accepted member/)
    await as(MAYA, () => rows(`select leave_group('atomic-group',$1,'leave-once')`, [ALEX]))
    await as(MAYA, () => rows(`select leave_group('atomic-group',$1,'leave-once')`, [ALEX]))
    expect((await rows(`select owner_id from spaces where id='atomic-group'`))[0]).toEqual({ owner_id: ALEX })
    expect(await as(MAYA, () => count(`select * from messages where space_id='atomic-group'`))).toBe(0)
    expect(await as(ALEX, () => count(`select * from messages where space_id='atomic-group' and body='Maya left the group'`))).toBe(1)
    await expect(as(MAYA, () => rows(`select leave_group('s1',null)`))).rejects.toThrow(/not a group member/)
  })

  it('only lets a member propose as themselves, with at least one stop', async () => {
    await expect(as(MAYA, () => rows(`update plans set status='proposed',proposed_by=$1 where id='p-next'`, [ALEX]))).rejects.toThrow(/propose as yourself/)
    await expect(as(MAYA, () => rows(`update plans set status='proposed',proposed_by=$1 where id='p-next'`, [MAYA]))).rejects.toThrow(/Add a stop/)
  })

  it('compares array fields exactly when rejecting stale edits', async () => {
    await as(MAYA, () => rows(`update profiles set interest_ids='{books,coffee}' where id=$1`, [MAYA]))
    await expect(as(MAYA, () => apply('stale-interests', [{ kind: 'update', table: 'profiles', key: { id: MAYA }, changes: { interest_ids: ['art'] }, expected: { interest_ids: ['books'] } }]))).rejects.toThrow(/changed since/)
    expect((await rows('select interest_ids from profiles where id=$1', [MAYA]))[0]).toEqual({ interest_ids: ['books', 'coffee'] })
  })

  it('refuses deletes that are not allowed and retries a confirmed delete without repeating it', async () => {
    await expect(as(MAYA, () => apply('forbidden-delete', [{ kind: 'delete', table: 'profiles', key: { id: ALEX } }]))).rejects.toThrow(/not allowed/)
    expect(await count('select * from profiles where id=$1', [ALEX])).toBe(1)
    const operation = [{ kind: 'delete', table: 'saves', key: { user_id: MAYA, moment_id: 'm-taylor' } }]
    await as(MAYA, () => apply('unsave-once', operation))
    await as(MAYA, () => apply('unsave-once', operation))
    expect(await as(MAYA, () => count('select * from saves'))).toBe(0)
  })

  it('treats deleting something already gone as done', async () => {
    await as(MAYA, () => apply('unsave-again', [{ kind: 'delete', table: 'saves', key: { user_id: MAYA, moment_id: 'm-taylor' } }]))
    await as(MAYA, () => apply('remove-missing-stop', [{ kind: 'delete', table: 'plan_stops', key: { id: 'no-such-stop' } }]))
  })

  it('treats an edit someone already made as done, but still refuses a different one', async () => {
    await as(MAYA, () => rows(`update profiles set name='Maya R' where id=$1`, [MAYA]))
    await as(MAYA, () => apply('same-result', [{ kind: 'update', table: 'profiles', key: { id: MAYA }, changes: { name: 'Maya R' }, expected: { name: 'Maya' } }]))
    await expect(as(MAYA, () => apply('different-result', [{ kind: 'update', table: 'profiles', key: { id: MAYA }, changes: { name: 'Maya Q' }, expected: { name: 'Maya' } }]))).rejects.toThrow(/changed since/)
    await expect(as(MAYA, () => apply('missing-row', [{ kind: 'update', table: 'plan_stops', key: { id: 'no-such-stop' }, changes: { title: 'x' } }]))).rejects.toThrow(/changed since/)
    expect((await rows('select name from profiles where id=$1', [MAYA]))[0]).toEqual({ name: 'Maya R' })
    await as(MAYA, () => rows(`update profiles set name='Maya' where id=$1`, [MAYA]))
  })
})

describe('ways out', () => {
  const RAE = '00000000-0000-4000-8000-0000000000e1'
  const BEN = '00000000-0000-4000-8000-0000000000e2'
  const CY = '00000000-0000-4000-8000-0000000000e3'

  /** Rae and Ben connect through their moments; returns once their pair space exists. */
  async function connect(id: string, space: string, from: string, to: string, fromMoment: string, toMoment: string) {
    await as(from, () => rows(`insert into connections (id, from_user, to_user, from_moment, to_moment, shared_interest_ids) values ($1, $2, $3, $4, $5, '{vinyl}')`, [id, from, to, fromMoment, toMoment]))
    await as(to, () => rows(`select accept_connection($1, $2, '{vinyl}', 'Connected over Vinyl')`, [id, space]))
  }

  beforeAll(async () => {
    for (const [id, name] of [[RAE, 'Rae'], [BEN, 'Ben'], [CY, 'Cy']]) {
      await pg.query('insert into auth.users (id) values ($1)', [id])
      await as(id, async () => {
        await pg.query(`insert into profiles (id, name, neighborhood, interest_ids) values ($1, $2, 'Fishtown', '{vinyl}')`, [id, name])
        for (const n of [1, 2]) {
          await pg.query(`insert into moments (id, owner_id, photo, caption, place, neighborhood, date, interest_ids) values ($1, $2, 'p', 'Crates', 'Groove', 'Fishtown', '2026-11-16', '{vinyl}')`, [`w-${name}-${n}`, id])
        }
      })
    }
  })

  it('lets you delete a moment you connected through, taking it out of the space but keeping the chat', async () => {
    await connect('w-c1', 'w-s1', RAE, BEN, 'w-Rae-1', 'w-Ben-1')
    await as(RAE, () => rows(`insert into messages (id, space_id, author_id, body) values ('w-m1', 'w-s1', $1, 'Hi Ben')`, [RAE]))
    await expect(as(BEN, () => rows(`select delete_moment('w-Rae-1')`))).rejects.toThrow(/only delete your own/)
    await as(RAE, () => rows(`select delete_moment('w-Rae-1', 'w-del-1')`))
    await as(RAE, () => rows(`select delete_moment('w-Rae-1', 'w-del-1')`))
    expect(await count(`select * from moments where id = 'w-Rae-1'`)).toBe(0)
    expect(await count(`select * from connections where id = 'w-c1'`)).toBe(0)
    expect(await count(`select * from space_nodes where moment_id = 'w-Rae-1'`)).toBe(0)
    expect(await as(BEN, () => count(`select * from messages where space_id = 'w-s1'`))).toBeGreaterThan(1)
    await expect(as(RAE, () => rows(`select delete_moment('w-Rae-2', 'w-del-1')`))).rejects.toThrow(/already used/)
  })

  it('lets you delete only your own chat messages, never announcements', async () => {
    await expect(as(BEN, () => rows(`delete from messages where id = 'w-m1' returning id`))).resolves.toEqual([])
    expect(await count(`select * from messages where id = 'w-m1'`)).toBe(1)
    await expect(as(RAE, () => rows(`delete from messages where space_id = 'w-s1' and system returning id`))).resolves.toEqual([])
    await as(RAE, () => rows(`delete from messages where id = 'w-m1'`))
    expect(await count(`select * from messages where id = 'w-m1'`)).toBe(0)
  })

  it('lets either person end a one-to-one connection, closing the space for both', async () => {
    await expect(as(CY, () => rows(`select end_connection('w-s1')`))).rejects.toThrow(/Only the two people/)
    await as(BEN, () => rows(`select end_connection('w-s1', 'w-end-1')`))
    expect(await count(`select * from spaces where id = 'w-s1'`)).toBe(0)
    expect(await count(`select * from messages where space_id = 'w-s1'`)).toBe(0)
    await as(BEN, () => rows(`select end_connection('w-s1', 'w-end-1')`))
    // Groups are left through Leave group, not ended.
    await as(RAE, () => rows(`insert into spaces (id, kind, name, owner_id) values ('w-g1', 'group', 'Crate diggers', $1)`, [RAE]))
    await expect(as(RAE, () => rows(`select end_connection('w-g1')`))).rejects.toThrow(/Only the two people/)
  })

  it('deletes an account with everything tied to it, handing groups on and closing its one-to-one spaces', async () => {
    await as(RAE, () => rows(`insert into space_members (space_id, user_id, status) values ('w-g1', $1, 'member'), ('w-g1', $2, 'invited')`, [RAE, CY]))
    await as(CY, () => rows(`update space_members set status = 'member' where space_id = 'w-g1' and user_id = $1`, [CY]))
    await connect('w-c2', 'w-s2', RAE, BEN, 'w-Rae-2', 'w-Ben-2')
    await expect(as(null, () => rows(`select delete_my_account()`))).rejects.toThrow()

    await as(RAE, () => rows(`select delete_my_account()`))
    expect(await count('select * from auth.users where id = $1', [RAE])).toBe(0)
    expect(await count('select * from profiles where id = $1', [RAE])).toBe(0)
    expect(await count('select * from moments where owner_id = $1', [RAE])).toBe(0)
    expect(await count('select * from messages where author_id = $1', [RAE])).toBe(0)
    expect(await count(`select * from spaces where id = 'w-s2'`)).toBe(0)
    expect((await rows(`select owner_id from spaces where id = 'w-g1'`))[0]).toEqual({ owner_id: CY })
    expect(await count('select * from profiles where id = $1', [BEN])).toBe(1)
  })
})

it('only the creator can delete an unused interest and stale drafts cannot reference it', async () => {
  await as(MAYA, () => rows("insert into interests(id,name,created_by) values ('typo','Typo',$1)", [MAYA]))
  expect(await as(ALEX, () => rows("delete from interests where id='typo' returning id"))).toEqual([])
  await as(MAYA, () => rows("insert into interests(id,name,parent_id,created_by) values ('typo-child','Typo child','typo',$1)", [MAYA]))
  await expect(as(MAYA, () => rows("delete from interests where id='typo'"))).rejects.toThrow(/in use/)
  await as(MAYA, () => rows("delete from interests where id='typo-child'"))
  await as(ALEX, () => rows("update profiles set interest_ids='{typo}' where id=$1", [ALEX]))
  await expect(as(MAYA, () => rows("delete from interests where id='typo'"))).rejects.toThrow(/in use/)
  await as(ALEX, () => rows("update profiles set interest_ids='{books}' where id=$1", [ALEX]))
  expect(await as(MAYA, () => rows("delete from interests where id='typo' returning id"))).toHaveLength(1)
  await expect(as(ALEX, () => rows("update profiles set interest_ids='{typo}' where id=$1", [ALEX]))).rejects.toThrow(/no longer exists/)
})

it('a creator can untick and delete an interest in one save, and a refusal undoes both', async () => {
  const remove = (id: string) => as(MAYA, () => rows('select apply_changes($1, $2::jsonb)', [id, JSON.stringify([
    { kind: 'update', table: 'profiles', key: { id: MAYA }, changes: { interest_ids: ['books'] }, expected: { interest_ids: ['books', 'kites'] } },
    { kind: 'delete', table: 'interests', key: { id: 'kites' } },
  ])]))
  const state = async () => ({
    mine: (await rows('select interest_ids from profiles where id=$1', [MAYA]))[0],
    interests: await count("select * from interests where id='kites'"),
  })
  await as(MAYA, () => rows("insert into interests(id,name,created_by) values ('kites','Kites',$1)", [MAYA]))
  await as(MAYA, () => rows("update profiles set interest_ids='{books,kites}' where id=$1", [MAYA]))
  await as(ALEX, () => rows("update profiles set interest_ids='{books,kites}' where id=$1", [ALEX]))

  await expect(remove('kites-in-use')).rejects.toMatchObject({ code: '40001', message: expect.stringMatching(/in use/) })
  expect(await state()).toEqual({ mine: { interest_ids: ['books', 'kites'] }, interests: 1 })

  await as(ALEX, () => rows("update profiles set interest_ids='{books}' where id=$1", [ALEX]))
  await remove('kites-unused')
  expect(await state()).toEqual({ mine: { interest_ids: ['books'] }, interests: 0 })
})
