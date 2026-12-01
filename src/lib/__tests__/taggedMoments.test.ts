import { expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import type { Db, Moment } from '../../data/types'
import { taggedMoments } from '../selectors'

const seed = buildSeed(new Date(2026, 10, 18, 12).getTime())
const post = (id: string, ownerId: string, createdAt: number, taggedFriendIds?: string[]): Moment =>
  ({ ...seed.moments[0], id, ownerId, createdAt, taggedFriendIds })

const db: Db = {
  ...seed,
  moments: [post('older', 'nia', 1, ['maya']), post('newer', 'alex', 2, ['zoe', 'maya']), post('someone-else', 'nia', 3, ['zoe']), post('no-tags', 'nia', 4), post('own', 'maya', 5, ['maya'])],
}
const ids = (data: Db) => taggedMoments(data, 'maya').map((moment) => moment.id)

it('lists only other people’s posts you are tagged in, newest first', () => {
  expect(ids(db)).toEqual(['newer', 'older'])
})

it('leaves out posts by anyone blocked in either direction', () => {
  expect(ids({ ...db, blocks: [{ blockerId: 'maya', blockedId: 'nia' }] })).toEqual(['newer'])
  expect(ids({ ...db, blocks: [{ blockerId: 'nia', blockedId: 'maya' }] })).toEqual(['newer'])
})
