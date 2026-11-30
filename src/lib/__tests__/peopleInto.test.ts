import { expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import type { Connection, Db, Moment, Profile } from '../../data/types'
import { reduce, type Action } from '../actions'
import { peopleInto } from '../selectors'

const NOW = new Date(2026, 10, 18, 12).getTime()
const seed = buildSeed(NOW)
const run = (db: Db, ...actions: Action[]): Db => actions.reduce(reduce, db)
const person = (id: string, interestIds: string[]): Profile => ({ ...seed.profiles[0], id, name: id, interestIds })
const post = (id: string, ownerId: string, interestIds: string[]): Moment => ({ ...seed.moments[0], id, ownerId, interestIds })

/** Jean picked Food at sign-up but posted about indie bookstores. Sam picked Books and never posted. */
const strangers: Db = {
  ...seed, spaces: [], spaceNodes: [], spaceLinks: [], connections: [],
  profiles: [person('me', ['books']), person('jean', ['food']), person('sam', ['indie-bookstores']), person('lee', ['art'])],
  moments: [post('mine', 'me', ['indie-bookstores']), post('theirs', 'jean', ['indie-bookstores']), post('lee-coffee', 'lee', ['coffee']), post('lee-music', 'lee', ['music'])],
}
const request: Connection = {
  id: 'c1', fromUserId: 'me', toUserId: 'jean', fromMomentId: 'mine', toMomentId: 'theirs',
  sharedInterestIds: ['indie-bookstores'], note: '', status: 'pending', spaceId: null, createdAt: NOW, respondedAt: null,
}
const pending = run(strangers, { type: 'sendConnection', connection: request })
const connected = run(pending, { type: 'respondConnection', connectionId: 'c1', accept: true, spaceId: 's1', at: NOW })
const ids = (db: Db, ...selected: string[]) => peopleInto(db, 'me', selected).map((profile) => profile.id)

it.each([['before a request', strangers], ['while it is waiting', pending], ['once connected, with no pair left to link', connected]])(
  'keeps someone who only posted about an interest under it %s',
  (_, db) => {
    expect(ids(db, 'indie-bookstores')).toEqual(['jean', 'sam'])
    // A parent interest includes everyone under its topics.
    expect(ids(db, 'books')).toEqual(['jean', 'sam'])
  },
)

it('joins what someone picked and what they posted about when two interests are selected', () => {
  expect(ids(strangers, 'food', 'books')).toEqual(['jean'])
  expect(ids(strangers, 'coffee', 'music')).toEqual(['lee'])
  expect(ids(strangers, 'art', 'books')).toEqual([])
})

it('shows everyone else with no interest selected, and keeps a filter for connected people too', () => {
  expect(ids(connected)).toEqual(['jean', 'sam', 'lee'])
  expect(ids(connected, 'music')).toEqual(['lee'])
})

it('leaves out anyone blocked in either direction', () => {
  for (const [blockerId, blockedId] of [['me', 'jean'], ['jean', 'me']]) {
    expect(ids({ ...connected, blocks: [{ blockerId, blockedId }] } as Db, 'books')).toEqual(['sam'])
  }
})
