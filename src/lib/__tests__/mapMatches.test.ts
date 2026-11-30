import { expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import type { Connection, Db, Moment } from '../../data/types'
import { mapMatches } from '../../features/explore/useMapMatches'
import { reduce, type Action } from '../actions'

const NOW = new Date(2026, 10, 18, 12).getTime()
const seed = buildSeed(NOW)
const run = (db: Db, ...actions: Action[]): Db => actions.reduce(reduce, db)
const post = (id: string, ownerId: string, interestIds: string[]): Moment => ({ ...seed.moments[0], id, ownerId, interestIds })

/** Maya has two posts that fit Alex's one post: a broad fit, then a closer one. */
const strangers: Db = {
  ...seed, spaces: [], spaceNodes: [], spaceLinks: [], connections: [],
  moments: [
    post('my-books', 'maya', ['books']),
    post('my-shop', 'maya', ['indie-bookstores']),
    post('my-music', 'maya', ['music']),
    post('their-shop', 'alex', ['indie-bookstores']),
    post('their-food', 'alex', ['food']),
  ],
}
const request: Connection = {
  id: 'c1', fromUserId: 'maya', toUserId: 'alex', fromMomentId: 'my-shop', toMomentId: 'their-shop',
  sharedInterestIds: ['indie-bookstores'], note: '', status: 'pending', spaceId: null, createdAt: NOW, respondedAt: null,
}
const pending = run(strangers, { type: 'sendConnection', connection: request })
const connected = run(pending, { type: 'respondConnection', connectionId: 'c1', accept: true, spaceId: 's1', at: NOW })
const ownIds = (db: Db, target = 'their-shop') => mapMatches(db, 'maya').get(target)?.pairs.map((pair) => pair.ownId)

it('lists every one of your posts that could connect, the closest fit first', () => {
  expect(ownIds(strangers)).toEqual(['my-shop', 'my-books'])
  const match = mapMatches(strangers, 'maya').get('their-shop')
  expect(match).toMatchObject({ ownId: 'my-shop', shared: ['indie-bookstores'] })
  expect(match?.pairs[1].shared).toEqual(['books'])
  expect(ownIds(strangers, 'their-food')).toBeUndefined()
})

it('keeps the other pairs available after one is linked, and offers it again once unlinked', () => {
  expect(ownIds(connected)).toEqual(['my-books'])
  expect(mapMatches(connected, 'maya').get('their-shop')).toMatchObject({ ownId: 'my-books', shared: ['books'] })
  const unlinked = run(connected, { type: 'removeLink', linkId: connected.spaceLinks[0].id })
  expect(ownIds(unlinked)).toEqual(['my-shop', 'my-books'])
  expect(unlinked.spaces.some((space) => space.id === 's1')).toBe(true)
})

it('offers nothing while a first request is waiting, or when either person blocked the other', () => {
  expect(mapMatches(pending, 'maya').size).toBe(0)
  for (const [blockerId, blockedId] of [['maya', 'alex'], ['alex', 'maya']]) {
    expect(mapMatches({ ...strangers, blocks: [{ blockerId, blockedId }] } as Db, 'maya').size).toBe(0)
  }
})
