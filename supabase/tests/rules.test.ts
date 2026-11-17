import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * Runs the real migration in an in-process Postgres and checks the access rules as different people.
 * The few Supabase pieces the migration relies on (roles, auth.uid(), auth.users) are stood in for here.
 */
const MIGRATION = readFileSync(fileURLToPath(new URL('../migrations/20261117000000_moment.sql', import.meta.url)), 'utf8')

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

  it('cannot be faked, renamed, deleted, or nested too deep', async () => {
    await expect(as(SAM, () => rows(`insert into interests (id, name, created_by) values ('sailing', 'Sailing', $1)`, [MAYA]))).rejects.toThrow(/row-level security/)
    await expect(as(SAM, () => rows(`insert into interests (id, name, created_by) values ('Not A Slug', 'x y', $1)`, [SAM]))).rejects.toThrow(/check constraint/)
    await expect(as(SAM, () => rows(`insert into interests (id, name, parent_id, created_by) values ('v4-boulders', 'V4 boulders', 'bouldering', $1)`, [SAM]))).resolves.toBeDefined()
    await expect(as(SAM, () => rows(`insert into interests (id, name, parent_id, created_by) values ('too-deep', 'Too deep', 'v4-boulders', $1)`, [SAM]))).rejects.toThrow(/row-level security/)
    await expect(as(MAYA, () => rows(`update interests set name = 'Rock sitting' where id = 'rock-climbing'`))).rejects.toThrow(/permission denied/)
    await as(SAM, () => rows(`delete from interests where id = 'rock-climbing'`))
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
