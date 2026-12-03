import { describe, expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import { PLAN_TEMPLATES } from '../../data/templates'
import { dbSchema, type Moment } from '../../data/types'
import { getInterest } from '../interests'
import { connectVerdict } from '../rules'
import { discoverMoments, feedMoments, friendIds, getProfile, groupInvites, inboxCount, incomingRequests, overlapCount, pairSpace, planFor, planIsSet, relationship, spaceTitle, stopsFor } from '../selectors'
import { overlapScore, rankMoments } from '../score'

const NOW = new Date(2026, 10, 18, 12).getTime()
const db = buildSeed(NOW)
const maya = getProfile(db, 'maya')!

describe('seed data', () => {
  it('is valid against the schema', () => {
    expect(dbSchema.safeParse(db).success).toBe(true)
  })

  it('has enough realistic content to explore', () => {
    expect(db.profiles.length).toBeGreaterThanOrEqual(18)
    expect(db.moments.length).toBeGreaterThanOrEqual(60)
    expect(new Set(db.moments.map((moment) => moment.photo)).size).toBe(db.moments.length)
  })

  it('only uses interests and people that exist', () => {
    const tagIds = [...db.moments.flatMap((m) => m.interestIds), ...db.profiles.flatMap((p) => p.interestIds), ...PLAN_TEMPLATES.flatMap((t) => t.interestIds)]
    expect(tagIds.filter((id) => !getInterest(id))).toEqual([])
    expect(db.moments.filter((moment) => !getProfile(db, moment.ownerId))).toEqual([])
  })

  it('gives every seeded connection a real shared interest', () => {
    expect(db.connections.filter((connection) => connection.sharedInterestIds.length === 0)).toEqual([])
  })

  it('starts Maya with one friend, one request and one group invite', () => {
    expect(friendIds(db, 'maya')).toEqual(['nia'])
    expect(pairSpace(db, 'maya', 'maya')).toBeUndefined()
    expect(incomingRequests(db, 'maya').map((request) => request.fromUserId)).toEqual(['hana'])
    expect(groupInvites(db, 'maya').map((space) => space.id)).toEqual(['g-bookcircle'])
    expect(inboxCount(db, 'maya')).toBe(2)
    expect(relationship(db, 'maya', 'alex').kind).toBe('none')
    expect(relationship(db, 'maya', 'hana').kind).toBe('pending-in')
    expect(relationship(db, 'maya', 'nia').kind).toBe('friends')
  })

  it('names spaces from the viewer’s side', () => {
    expect(spaceTitle(db, pairSpace(db, 'maya', 'nia')!, 'maya')).toBe('You + Nia')
    expect(spaceTitle(db, db.spaces.find((space) => space.id === 'g-crates')!, 'maya')).toBe('Fishtown Crate Diggers')
  })

  it('seeds a proposed group plan that is not yet set', () => {
    const space = db.spaces.find((item) => item.id === 'g-bookcircle')!
    const plan = planFor(db, space.id)!
    expect(plan.status).toBe('proposed')
    expect(stopsFor(db, plan.id).map((stop) => stop.time)).toEqual(['18:00', '19:30'])
    expect(planIsSet(plan, space)).toBe(false)
  })
})

describe('discovery', () => {
  it('never shows the viewer their own moments', () => {
    expect(discoverMoments(db, maya, []).some((moment) => moment.ownerId === 'maya')).toBe(false)
  })

  it('filters by the intersection of two interests', () => {
    const both = discoverMoments(db, maya, ['books', 'coffee'])
    expect(both.length).toBe(overlapCount(db, 'maya', ['books', 'coffee']))
    expect(both.length).toBeGreaterThanOrEqual(5)
    expect(overlapCount(db, 'maya', ['food', 'art'])).toBe(0)
  })

  it('shows new people first, among posts that share an interest and among posts that share nothing', () => {
    const group = (moment: Moment) =>
      (overlapScore(maya.interestIds, moment.interestIds) === 0 ? 2 : 0) + (relationship(db, 'maya', moment.ownerId).kind === 'none' ? 0 : 1)
    // The seed has no friend's post that shares nothing with Maya: add one, newer than everything.
    const unshared = db.moments.find((moment) => moment.ownerId !== 'maya' && group(moment) === 2)!
    const withFriendPost = { ...db, moments: [...db.moments, { ...unshared, id: 'nia-unshared', ownerId: 'nia', createdAt: NOW + 1 }] }
    const feed = feedMoments(withFriendPost, maya, [])
    const groups = feed.map(group)
    expect(new Set(groups)).toEqual(new Set([0, 1, 2, 3]))
    expect(groups).toEqual([...groups].sort((a, b) => a - b))
    // Within each group, the most relevant still come first.
    for (const g of [0, 1, 2, 3]) {
      const inGroup = feed.filter((moment) => group(moment) === g)
      expect(inGroup).toEqual(rankMoments(maya, inGroup))
    }
  })

  it('keeps plain relevance order for the map, so posts linked with friends stay on it', () => {
    expect(discoverMoments(db, maya, [])).toEqual(rankMoments(maya, db.moments.filter((moment) => moment.ownerId !== 'maya')))
  })

  it('ranks the most relevant moments first', () => {
    const ranked = rankMoments(maya, db.moments.filter((moment) => moment.ownerId !== 'maya'))
    expect(ranked[0].interestIds.some((id) => ['indie-bookstores', 'used-rare', 'pour-over', 'work-cafes', 'book-clubs', 'galleries', 'first-fridays'].includes(id))).toBe(true)
  })
})

describe('connect rules', () => {
  it('allows the demo connection and names what is shared', () => {
    expect(connectVerdict(db, 'maya', 'maya-reading', 'alex-corner')).toEqual({ ok: true, shared: ['indie-bookstores'], mode: 'request', spaceId: null })
  })

  it('adds directly to the shared space when already friends', () => {
    expect(connectVerdict(db, 'maya', 'maya-ceramics', 'nia-studio')).toMatchObject({ ok: true, mode: 'direct', spaceId: 's-maya-nia' })
  })

  it('explains every invalid drop', () => {
    expect(connectVerdict(db, 'maya', 'maya-reading', 'maya-pour')).toMatchObject({ ok: false, reason: expect.stringContaining('someone else') })
    expect(connectVerdict(db, 'maya', 'alex-corner', 'taylor-crates')).toMatchObject({ ok: false, reason: expect.stringContaining('your own') })
    expect(connectVerdict(db, 'maya', 'maya-reading', 'taylor-crates')).toMatchObject({ ok: false, reason: expect.stringContaining('do not share') })
    expect(connectVerdict(db, 'maya', 'maya-reading', 'hana-mood')).toMatchObject({ ok: false, reason: expect.stringContaining('request waiting') })
    expect(connectVerdict(db, 'maya', 'maya-gallery', 'nia-firstfriday')).toMatchObject({ ok: false, reason: expect.stringContaining('already connected') })
    expect(connectVerdict(db, 'maya', 'maya-reading', 'missing')).toMatchObject({ ok: false })
    expect(connectVerdict(db, 'maya', 'maya-reading', 'maya-reading')).toMatchObject({ ok: false })
  })
})
