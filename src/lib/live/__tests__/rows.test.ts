import { describe, expect, it } from 'vitest'
import { buildSeed } from '../../../data/seed'
import type { Db } from '../../../data/types'
import { reduce, type Action } from '../../actions'
import { dbToRows, diffRows, rowsToDb, type Op } from '../rows'

const NOW = new Date(2026, 10, 18, 12).getTime()
const seed = buildSeed(NOW)
const ops = (before: Db, action: Action): Op[] => diffRows(dbToRows(before), dbToRows(reduce(before, action)))
const summary = (list: Op[]) => list.map((op) => `${op.kind} ${op.table}`)

describe('rows', () => {
  it('round-trips the whole app state', () => {
    expect(rowsToDb(dbToRows(seed))).toEqual(seed)
  })

  it('sends nothing when nothing changed', () => {
    expect(diffRows(dbToRows(seed), dbToRows(seed))).toEqual([])
  })

  it('sends a chat message as one insert', () => {
    const message = { id: 'msg1', spaceId: 's-maya-nia', authorId: 'maya', body: 'Hi', momentId: null, system: false, createdAt: NOW }
    expect(ops(seed, { type: 'sendMessage', message })).toEqual([{ kind: 'insert', table: 'messages', row: expect.objectContaining({ id: 'msg1', body: 'Hi' }) }])
  })

  it('sends only the columns that changed', () => {
    expect(ops(seed, { type: 'moveSpaceNode', spaceId: 's-maya-nia', momentId: 'nia-studio', x: 5, y: 7 })).toEqual([
      expect.objectContaining({ kind: 'update', table: 'space_nodes', key: { space_id: 's-maya-nia', moment_id: 'nia-studio' }, changes: { x: 5, y: 7 }, expected: expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }) }),
    ])
  })

  it('creates a group parent-first: space, then members, then its first moment and message', () => {
    const space = { id: 'g-new', kind: 'group' as const, name: 'Pour-over people', ownerId: 'maya', memberIds: ['maya'], invitedIds: ['sam'], requestedIds: [], interestIds: ['pour-over'], isPublic: false, createdAt: NOW }
    expect(summary(ops(seed, { type: 'createGroup', space, openerMomentId: 'maya-pour', at: NOW }))).toEqual([
      'insert spaces', 'insert space_members', 'insert space_members', 'insert space_nodes', 'insert messages',
    ])
  })

  it('makes someone a member before their join message is written', () => {
    expect(summary(ops(seed, { type: 'respondInvite', spaceId: 'g-bookcircle', userId: 'maya', accept: true, at: NOW }))).toEqual(['update space_members', 'insert messages'])
  })

  it('removes a moment from a space by deleting its links before the node', () => {
    expect(summary(ops(seed, { type: 'removeSpaceNode', spaceId: 's-maya-nia', momentId: 'nia-studio' }))).toEqual(['delete space_links', 'delete space_nodes'])
  })

  it('takes a deleted interest off your profile before deleting it, in the same save', () => {
    const started = reduce(seed, { type: 'createInterest', interest: { id: 'chess', name: 'Chess', parentId: null, createdBy: 'maya' } })
    const before = seed.profiles.find((profile) => profile.id === 'maya')?.interestIds ?? []
    const ticked = reduce(started, { type: 'updateProfile', userId: 'maya', patch: { interestIds: [...before, 'chess'] } })
    expect(ops(ticked, { type: 'deleteInterest', interestId: 'chess', userId: 'maya' })).toEqual([
      { kind: 'update', table: 'profiles', key: { id: 'maya' }, changes: { interest_ids: before }, expected: { interest_ids: [...before, 'chess'] } },
      { kind: 'delete', table: 'interests', key: { id: 'chess' } },
    ])
  })

  it('leaves unlinking a deleted moment to the database', () => {
    const posted = reduce(seed, { type: 'postMoment', moment: { ...seed.moments[0], id: 'mine', ownerId: 'maya' } })
    const withMessage = reduce(posted, { type: 'sendMessage', message: { id: 'att', spaceId: 's-maya-nia', authorId: 'maya', body: '', momentId: 'mine', system: false, createdAt: NOW } })
    expect(summary(ops(withMessage, { type: 'deleteMoment', momentId: 'mine' }))).toEqual(['delete moments'])
  })

  it('clears everyone’s answers when a proposed plan is changed', () => {
    const answered = reduce(seed, { type: 'setRsvp', planId: 'p-bookcircle', userId: 'ruth', rsvp: 'going' })
    expect(summary(ops(answered, { type: 'reopenPlan', planId: 'p-bookcircle' }))).toEqual(['update plans', 'delete plan_rsvps', 'delete plan_rsvps', 'delete plan_rsvps'])
  })
})
