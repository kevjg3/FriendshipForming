import { SEED_VERSION } from '../../data/seed'
import type { Db, Plan, Rsvp, Space } from '../../data/types'

/**
 * Translation between the app's in-memory data (`Db`) and database rows, plus the diff that turns one
 * change of `Db` into the inserts, updates and deletes that make the database match. Pure functions,
 * so they are tested without a server.
 */
export const TABLES = [
  'profiles', 'profile_bios', 'interests', 'moments', 'reactions', 'comments', 'saves', 'spaces', 'space_members', 'connections',
  'space_nodes', 'space_links', 'messages', 'plans', 'plan_rsvps', 'plan_stops', 'space_reads', 'blocks', 'reports',
] as const
export type Table = (typeof TABLES)[number]

export type Row = Record<string, unknown>
export type Rows = Record<Table, Row[]>

/** Columns that identify a row in each table. */
export const KEYS: Record<Table, string[]> = {
  reactions: ['moment_id', 'user_id'], comments: ['id'],
  profiles: ['id'], profile_bios: ['id'], interests: ['id'], moments: ['id'], saves: ['user_id', 'moment_id'], spaces: ['id'], space_members: ['space_id', 'user_id'],
  connections: ['id'], space_nodes: ['space_id', 'moment_id'], space_links: ['id'], messages: ['id'], plans: ['id'],
  plan_rsvps: ['plan_id', 'user_id'], plan_stops: ['id'],
  space_reads: ['space_id', 'user_id'],
  blocks: ['blocker_id', 'blocked_id'], reports: ['id'],
}

const iso = (ms: number): string => new Date(ms).toISOString()
const ms = (value: unknown): number => (typeof value === 'number' ? value : Date.parse(String(value)))
const str = (value: unknown): string => (value === null || value === undefined ? '' : String(value))
const strs = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : [])
const nullable = (value: unknown): string | null => (value === null || value === undefined ? null : String(value))

export function dbToRows(db: Db): Rows {
  return {
    profiles: db.profiles.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, neighborhood: p.neighborhood, interest_ids: p.interestIds })),
    profile_bios: db.profiles.map((p) => ({ id: p.id, bio: p.bio })),
    interests: db.interests.map((i) => ({ id: i.id, name: i.name, parent_id: i.parentId, created_by: i.createdBy })),
    moments: db.moments.map((m) => ({
      id: m.id, owner_id: m.ownerId, photo: m.photo, caption: m.caption, place: m.place, neighborhood: m.neighborhood,
      ...(m.taggedFriendIds?.length ? { tagged_friend_ids: m.taggedFriendIds } : {}),
      date: m.date, interest_ids: m.interestIds, activity: m.activity, created_at: iso(m.createdAt),
    })),
    reactions: db.reactions.map(r => ({ moment_id: r.momentId, user_id: r.userId, kind: r.kind })),
    comments: db.comments.map(c => ({ id: c.id, moment_id: c.momentId, user_id: c.userId, body: c.body, created_at: iso(c.createdAt) })),
    saves: db.saves.map((s) => ({ user_id: s.userId, moment_id: s.momentId })),
    spaces: db.spaces.map((s) => ({ id: s.id, kind: s.kind, name: s.name, owner_id: s.ownerId, interest_ids: s.interestIds, is_public: s.isPublic, created_at: iso(s.createdAt) })),
    space_members: db.spaces.flatMap((s) => [
      ...s.memberIds.map((user_id) => ({ space_id: s.id, user_id, status: 'member' })),
      ...s.invitedIds.map((user_id) => ({ space_id: s.id, user_id, status: 'invited' })),
      ...s.requestedIds.map((user_id) => ({ space_id: s.id, user_id, status: 'requested' })),
    ]),
    connections: db.connections.map((c) => ({
      id: c.id, from_user: c.fromUserId, to_user: c.toUserId, from_moment: c.fromMomentId, to_moment: c.toMomentId,
      shared_interest_ids: c.sharedInterestIds, note: c.note, status: c.status, space_id: c.spaceId,
      created_at: iso(c.createdAt), responded_at: c.respondedAt === null ? null : iso(c.respondedAt),
    })),
    space_nodes: db.spaceNodes.map((n) => ({ space_id: n.spaceId, moment_id: n.momentId, x: n.x, y: n.y, added_by: n.addedBy })),
    space_links: db.spaceLinks.map((l) => ({ id: l.id, space_id: l.spaceId, a: l.a, b: l.b, created_by: l.createdBy, reason_ids: l.reasonIds })),
    messages: db.messages.map((m) => ({ id: m.id, space_id: m.spaceId, author_id: m.authorId, body: m.body, moment_id: m.momentId, system: m.system, created_at: iso(m.createdAt) })),
    plans: db.plans.map((p) => ({ id: p.id, space_id: p.spaceId, title: p.title, date: p.date, status: p.status, proposed_by: p.proposedBy, ...(p.revision === undefined ? {} : { revision: p.revision }) })),
    plan_rsvps: db.plans.flatMap((p) => Object.entries(p.rsvps).map(([user_id, rsvp]) => ({ plan_id: p.id, user_id, rsvp }))),
    plan_stops: db.planStops.map((s) => ({ id: s.id, plan_id: s.planId, moment_id: s.momentId, title: s.title, place: s.place, time: s.time, duration_min: s.durationMin })),
    space_reads: db.readMarkers.map((r) => ({ space_id: r.spaceId, user_id: r.userId, last_read_at: iso(r.lastReadAt) })),
    blocks: db.blocks.map((b) => ({ blocker_id: b.blockerId, blocked_id: b.blockedId })),
    reports: db.reports.map((r) => ({ id: r.id, reporter_id: r.reporterId, subject_id: r.subjectId, reason: r.reason, created_at: iso(r.createdAt) })),
  }
}

/** Rows as the database returns them (already in display order) back into the app's shape. */
export function rowsToDb(rows: Rows): Db {
  const membersOf = (spaceId: string, status: string) =>
    rows.space_members.filter((m) => m.space_id === spaceId && m.status === status).map((m) => str(m.user_id))
  // Bios of people you are not connected with are not sent by the server; they read as empty.
  const bios = new Map(rows.profile_bios.map((b) => [str(b.id), str(b.bio)]))
  const rsvpsOf = (planId: string): Plan['rsvps'] =>
    Object.fromEntries(rows.plan_rsvps.filter((r) => r.plan_id === planId).map((r) => [str(r.user_id), str(r.rsvp) as Rsvp]))

  return {
    version: SEED_VERSION,
    profiles: rows.profiles.map((p) => ({ id: str(p.id), name: str(p.name), avatar: str(p.avatar), neighborhood: str(p.neighborhood), bio: bios.get(str(p.id)) ?? '', interestIds: strs(p.interest_ids) })),
    interests: rows.interests.map((i) => ({ id: str(i.id), name: str(i.name), parentId: nullable(i.parent_id), createdBy: nullable(i.created_by) })),
    moments: rows.moments.map((m) => ({
      id: str(m.id), ownerId: str(m.owner_id), photo: str(m.photo), caption: str(m.caption), place: str(m.place), neighborhood: str(m.neighborhood),
      ...(strs(m.tagged_friend_ids).length ? { taggedFriendIds: strs(m.tagged_friend_ids) } : {}),
      date: str(m.date), interestIds: strs(m.interest_ids), activity: str(m.activity), createdAt: ms(m.created_at),
    })),
    reactions: rows.reactions.map(r => ({ momentId: str(r.moment_id), userId: str(r.user_id), kind: r.kind as Db['reactions'][number]['kind'] })),
    comments: rows.comments.map(c => ({ id: str(c.id), momentId: str(c.moment_id), userId: str(c.user_id), body: str(c.body), createdAt: ms(c.created_at) })),
    saves: rows.saves.map((s) => ({ userId: str(s.user_id), momentId: str(s.moment_id) })),
    spaces: rows.spaces.map((s): Space => ({
      id: str(s.id), kind: s.kind === 'group' ? 'group' : 'pair', name: str(s.name), ownerId: str(s.owner_id),
      memberIds: membersOf(str(s.id), 'member'), invitedIds: membersOf(str(s.id), 'invited'), requestedIds: membersOf(str(s.id), 'requested'),
      interestIds: strs(s.interest_ids), isPublic: Boolean(s.is_public), createdAt: ms(s.created_at),
    })),
    connections: rows.connections.map((c) => ({
      id: str(c.id), fromUserId: str(c.from_user), toUserId: str(c.to_user), fromMomentId: str(c.from_moment), toMomentId: str(c.to_moment),
      sharedInterestIds: strs(c.shared_interest_ids), note: str(c.note), status: c.status as Db['connections'][number]['status'],
      spaceId: nullable(c.space_id), createdAt: ms(c.created_at), respondedAt: c.responded_at === null || c.responded_at === undefined ? null : ms(c.responded_at),
    })),
    spaceNodes: rows.space_nodes.map((n) => ({ spaceId: str(n.space_id), momentId: str(n.moment_id), x: Number(n.x), y: Number(n.y), addedBy: str(n.added_by) })),
    spaceLinks: rows.space_links.map((l) => ({ id: str(l.id), spaceId: str(l.space_id), a: str(l.a), b: str(l.b), createdBy: str(l.created_by), reasonIds: strs(l.reason_ids) })),
    messages: rows.messages.map((m) => ({ id: str(m.id), spaceId: str(m.space_id), authorId: str(m.author_id), body: str(m.body), momentId: nullable(m.moment_id), system: Boolean(m.system), createdAt: ms(m.created_at) })),
    plans: rows.plans.map((p) => ({
      id: str(p.id), spaceId: str(p.space_id), title: str(p.title), date: str(p.date), status: str(p.status) as Plan['status'],
      proposedBy: nullable(p.proposed_by), rsvps: rsvpsOf(str(p.id)), ...(p.revision === undefined ? {} : { revision: Number(p.revision) }),
    })),
    planStops: rows.plan_stops.map((s) => ({ id: str(s.id), planId: str(s.plan_id), momentId: nullable(s.moment_id), title: str(s.title), place: str(s.place), time: str(s.time), durationMin: Number(s.duration_min) })),
    readMarkers: rows.space_reads.map((r) => ({ spaceId: str(r.space_id), userId: str(r.user_id), lastReadAt: ms(r.last_read_at) })),
    blocks: rows.blocks.map((b) => ({ blockerId: str(b.blocker_id), blockedId: str(b.blocked_id) })),
    reports: rows.reports.map((r) => ({ id: str(r.id), reporterId: str(r.reporter_id), subjectId: str(r.subject_id), reason: str(r.reason), createdAt: ms(r.created_at) })),
  }
}

export type Op =
  | { kind: 'insert'; table: Table; row: Row }
  | { kind: 'update'; table: Table; key: Row; changes: Row; expected?: Row }
  | { kind: 'delete'; table: Table; key: Row }

const keyOf = (table: Table, row: Row): Row => Object.fromEntries(KEYS[table].map((column) => [column, row[column]]))
const keyString = (table: Table, row: Row): string => KEYS[table].map((column) => str(row[column])).join('\u0000')
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Changes the database applies by itself (a deleted moment is unlinked from messages and plan stops by
 * its foreign keys), so the client must not try to write them: it is not allowed to edit those rows.
 */
function isDatabaseCascade(table: Table, changes: Row): boolean {
  if (table === 'messages') return true
  const columns = Object.keys(changes)
  return columns.length === 1 && columns[0] === 'moment_id' && changes.moment_id === null
}

/**
 * What to send so the database goes from `prev` to `next`. Parents are written before children
 * (and inside each table updates before inserts, so a new member exists before their first message);
 * deletes run last, children first.
 */
export function diffRows(prev: Rows, next: Rows): Op[] {
  const writes: Op[] = []
  const deletes: Op[] = []
  for (const table of TABLES) {
    const before = new Map(prev[table].map((row) => [keyString(table, row), row]))
    const after = new Map(next[table].map((row) => [keyString(table, row), row]))
    const updates: Op[] = []
    const inserts: Op[] = []
    for (const [key, row] of after) {
      const old = before.get(key)
      if (!old) {
        inserts.push({ kind: 'insert', table, row })
        continue
      }
      const changes = Object.fromEntries(Object.entries(row).filter(([column, value]) => !(table === 'plans' && column === 'revision') && !same(old[column], value)))
      if (Object.keys(changes).length > 0 && !isDatabaseCascade(table, changes)) updates.push({ kind: 'update', table, key: keyOf(table, row), changes,
        expected: Object.fromEntries(Object.keys(changes).map((column) => [column, old[column]])),
      })
    }
    for (const [key, row] of before) if (!after.has(key)) deletes.unshift({ kind: 'delete', table, key: keyOf(table, row) })
    writes.push(...updates, ...inserts)
  }
  return [...writes, ...deletes]
}
