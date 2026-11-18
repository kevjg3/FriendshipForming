import { describe, expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import type { Db } from '../../data/types'
import { reduce } from '../actions'
import { journey } from '../journey'

const seed = buildSeed(Date.now())
const empty: Db = { ...seed, connections: [], spaces: [], messages: [], plans: [], planStops: [] }

describe('journey', () => {
  it('starts a brand-new person at picking an interest', () => {
    expect(journey(empty, 'maya', { pickedInterest: false })).toMatchObject({ next: 'interest', step: 1, total: 4 })
  })

  it('moves to connecting once an interest has been picked', () => {
    expect(journey(empty, 'maya', { pickedInterest: true }).next).toBe('connect')
  })

  it('counts a sent request as connecting, so the step never waits on someone else', () => {
    const sent = reduce(empty, {
      type: 'sendConnection',
      connection: {
        id: 'c-test', fromUserId: 'maya', toUserId: 'priya', fromMomentId: 'maya-sunday', toMomentId: 'priya-stack',
        sharedInterestIds: ['book-clubs'], note: '', status: 'pending', spaceId: null, createdAt: 1, respondedAt: null,
      },
    })
    const result = journey(sent, 'maya', { pickedInterest: false })
    expect(result.done).toMatchObject({ interest: true, connect: true, hello: false })
    expect(result.next).toBe('hello')
    expect(result.spaceId).toBeNull()
  })

  it('asks the demo person, who has already said hi, to propose a plan in that space', () => {
    expect(journey(seed, 'maya', { pickedInterest: false })).toMatchObject({ next: 'plan', spaceId: 's-maya-nia' })
  })

  it('is finished once a plan has been proposed', () => {
    const proposed: Db = { ...seed, plans: seed.plans.map((plan) => (plan.id === 'p-maya-nia' ? { ...plan, status: 'proposed' as const } : plan)) }
    expect(journey(proposed, 'maya', { pickedInterest: false }).next).toBeNull()
  })
})
