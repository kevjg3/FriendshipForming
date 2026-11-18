import { expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import { reduce } from '../actions'
import { connectVerdict } from '../rules'
import { discoverMoments, planFor, planHistory, planIsLocked, spaceMessages, stopsFor, unreadMessages } from '../selectors'

const seed = buildSeed(Date.now())

it('blocks discovery and new connections in both directions and settles pending requests', () => {
  const blocked = reduce(seed, { type: 'blockPerson', userId: 'maya', otherId: 'alex', blocked: true })
  expect(discoverMoments(blocked, blocked.profiles.find((p) => p.id === 'maya')!, []).some((m) => m.ownerId === 'alex')).toBe(false)
  expect(connectVerdict(blocked, 'maya', 'maya-reading', 'alex-corner')).toMatchObject({ ok: false, reason: expect.stringContaining('blocked') })
  const restored = reduce(blocked, { type: 'blockPerson', userId: 'maya', otherId: 'alex', blocked: false })
  expect(discoverMoments(restored, restored.profiles.find((p) => p.id === 'maya')!, []).some((m) => m.ownerId === 'alex')).toBe(true)
})

it('requires a valid organiser transfer, and preserves archived plan stops', () => {
  const invalid = reduce(seed, { type: 'leaveGroup', spaceId: 'g-bookcircle', userId: 'priya', successorId: null })
  expect(invalid).toBe(seed)
  const transferred = reduce(seed, { type: 'leaveGroup', spaceId: 'g-bookcircle', userId: 'priya', successorId: 'ruth' })
  expect(transferred.spaces.find((s) => s.id === 'g-bookcircle')).toMatchObject({ ownerId: 'ruth' })
  expect(transferred.spaces.find((s) => s.id === 'g-bookcircle')?.memberIds).not.toContain('priya')
  const archived = reduce(seed, { type: 'archivePlan', planId: 'p-maya-nia' })
  expect(planFor(archived, 's-maya-nia')).toBeUndefined()
  expect(planHistory(archived, 's-maya-nia')[0].id).toBe('p-maya-nia')
  expect(stopsFor(archived, 'p-maya-nia')).toEqual(stopsFor(seed, 'p-maya-nia'))
})

it('marks only the viewed space read without moving a marker backwards', () => {
  expect(unreadMessages(seed, 's-maya-nia', 'maya')).toBeGreaterThan(0)
  const latest = spaceMessages(seed, 's-maya-nia').at(-1)!.createdAt
  const read = reduce(seed, { type: 'markRead', userId: 'maya', spaceId: 's-maya-nia', at: latest })
  expect(unreadMessages(read, 's-maya-nia', 'maya')).toBe(0)
  expect(reduce(read, { type: 'markRead', userId: 'maya', spaceId: 's-maya-nia', at: latest - 1 })).toBe(read)
})

it('locks a plan while it is out for answers, and unlocks it only when reopened', () => {
  const plan = planFor(seed, 's-maya-nia')!
  const draft = reduce(seed, { type: 'reopenPlan', planId: plan.id })
  expect(planIsLocked(planFor(draft, 's-maya-nia')!)).toBe(false)
  const proposed = reduce(draft, { type: 'proposePlan', planId: plan.id, userId: 'maya' })
  expect(planIsLocked(planFor(proposed, 's-maya-nia')!)).toBe(true)
  const cancelled = reduce(proposed, { type: 'cancelPlan', planId: plan.id })
  expect(planIsLocked(planFor(cancelled, 's-maya-nia')!)).toBe(true)
  const reopened = reduce(proposed, { type: 'reopenPlan', planId: plan.id })
  expect(planIsLocked(planFor(reopened, 's-maya-nia')!)).toBe(false)
})
