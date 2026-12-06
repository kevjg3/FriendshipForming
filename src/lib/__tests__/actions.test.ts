import { describe, expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import { PLAN_TEMPLATES } from '../../data/templates'
import type { Connection, Db, PlanStop } from '../../data/types'
import { nextNodePosition, nextStopTime, reduce, type Action } from '../actions'
import { mergeVerdict } from '../rules'
import { addableMoments, getProfile, momentDeleteEffects, groupInvites, isSaved, joinRequests, pairSpace, planFor, planIsSet, relationship, spaceMessages, spaceMoments, stopsFor } from '../selectors'
import { fallbackActivity, suggestStops } from '../suggest'

const NOW = new Date(2026, 10, 18, 12).getTime()
const seed = buildSeed(NOW)
const run = (db: Db, ...actions: Action[]): Db => actions.reduce(reduce, db)

const request: Connection = {
  id: 'c-test', fromUserId: 'maya', toUserId: 'alex', fromMomentId: 'maya-reading', toMomentId: 'alex-corner',
  sharedInterestIds: ['indie-bookstores'], note: 'Is that Corner Books?', status: 'pending', spaceId: null, createdAt: NOW, respondedAt: null,
}
const accept: Action = { type: 'respondConnection', connectionId: 'c-test', accept: true, spaceId: 's-test', at: NOW + 1000 }
const stop = (id: string, time: string, title = id): PlanStop => ({ id, planId: 'p-test', momentId: null, title, place: 'Somewhere', time, durationMin: 60 })
const withPlan = run(seed, { type: 'sendConnection', connection: request }, accept, {
  type: 'createPlan', plan: { id: 'p-test', spaceId: 's-test', title: 'A Bookish Afternoon', date: '2026-11-21', status: 'draft', proposedBy: null, rsvps: {} },
})

describe('connections', () => {
  it('does not mutate the previous state', () => {
    const before = JSON.stringify(seed)
    run(seed, { type: 'sendConnection', connection: request }, accept)
    expect(JSON.stringify(seed)).toBe(before)
  })

  it('goes pending, then accepted, and opens a shared space with both moments linked', () => {
    const pending = run(seed, { type: 'sendConnection', connection: request })
    expect(relationship(pending, 'maya', 'alex').kind).toBe('pending-out')
    expect(relationship(pending, 'alex', 'maya').kind).toBe('pending-in')

    const accepted = run(pending, accept)
    const space = pairSpace(accepted, 'maya', 'alex')!
    expect(space.id).toBe('s-test')
    expect(space.interestIds).toContain('indie-bookstores')
    expect(space.interestIds).toContain('light-roasts')
    expect(spaceMoments(accepted, space.id).map((moment) => moment.id)).toEqual(['maya-reading', 'alex-corner'])
    expect(accepted.spaceLinks.find((link) => link.spaceId === space.id)?.reasonIds).toEqual(['indie-bookstores'])
    const messages = spaceMessages(accepted, space.id)
    expect(messages[0]).toMatchObject({ system: true, body: 'Maya and Alex connected over Indie bookstores' })
    expect(messages[1]).toMatchObject({ system: false, authorId: 'maya', body: 'Is that Corner Books?' })
  })

  it('ignores a second request while one is pending, and responses to settled requests', () => {
    const pending = run(seed, { type: 'sendConnection', connection: request })
    expect(run(pending, { type: 'sendConnection', connection: { ...request, id: 'c-again' } })).toBe(pending)
    const accepted = run(pending, accept)
    expect(run(accepted, accept)).toBe(accepted)
  })

  it('can be declined or cancelled without creating a space', () => {
    const pending = run(seed, { type: 'sendConnection', connection: request })
    const declined = run(pending, { ...accept, accept: false } as Action)
    expect(relationship(declined, 'maya', 'alex').kind).toBe('none')
    expect(pairSpace(declined, 'maya', 'alex')).toBeUndefined()
    const cancelled = run(pending, { type: 'cancelConnection', connectionId: 'c-test' })
    expect(cancelled.connections.find((item) => item.id === 'c-test')?.status).toBe('cancelled')
  })
})

describe('shared space', () => {
  it('adds, links, moves and removes moments', () => {
    const linked = run(withPlan, { type: 'linkMoments', linkId: 'l1', spaceId: 's-test', a: 'alex-corner', b: 'alex-juniper', createdBy: 'alex', reasonIds: ['books'] })
    expect(spaceMoments(linked, 's-test').map((moment) => moment.id)).toContain('alex-juniper')
    expect(run(linked, { type: 'linkMoments', linkId: 'l2', spaceId: 's-test', a: 'alex-juniper', b: 'alex-corner', createdBy: 'maya', reasonIds: [] })).toBe(linked)

    const moved = run(linked, { type: 'moveSpaceNode', spaceId: 's-test', momentId: 'alex-juniper', x: 40, y: 50 })
    expect(moved.spaceNodes.find((node) => node.spaceId === 's-test' && node.momentId === 'alex-juniper')).toMatchObject({ x: 40, y: 50 })

    const removed = run(moved, { type: 'removeSpaceNode', spaceId: 's-test', momentId: 'alex-juniper' })
    expect(removed.spaceLinks.some((link) => link.id === 'l1')).toBe(false)
    expect(run(linked, { type: 'removeLink', linkId: 'l1' }).spaceLinks.some((link) => link.id === 'l1')).toBe(false)
  })

  it('places new nodes without stacking them', () => {
    const positions = Array.from({ length: 8 }, (_, index) => nextNodePosition(index))
    const keys = new Set(positions.map((position) => `${position.x},${position.y}`))
    expect(keys.size).toBe(8)
  })

  it('offers only moments that are not already in the space', () => {
    const offered = addableMoments(withPlan, pairSpace(withPlan, 'maya', 'alex')!, 'maya').map((moment) => moment.id)
    expect(offered).not.toContain('maya-reading')
    expect(offered).toContain('maya-pour')
    expect(offered).toContain('zoe-room')
  })

  it('drops empty messages', () => {
    const empty = { id: 'm1', spaceId: 's-test', authorId: 'maya', body: '   ', momentId: null, system: false, createdAt: NOW }
    expect(run(withPlan, { type: 'sendMessage', message: empty })).toBe(withPlan)
    expect(run(withPlan, { type: 'sendMessage', message: { ...empty, momentId: 'maya-pour' } }).messages.length).toBe(withPlan.messages.length + 1)
  })
})

describe('plans', () => {
  const planned = run(withPlan, { type: 'addStop', stop: stop('b', '15:00') }, { type: 'addStop', stop: stop('a', '14:00') })

  it('keeps stops in chronological order', () => {
    expect(stopsFor(planned, 'p-test').map((item) => item.id)).toEqual(['a', 'b'])
    const later = run(planned, { type: 'updateStop', stopId: 'a', patch: { time: '16:30' } })
    expect(stopsFor(later, 'p-test').map((item) => item.id)).toEqual(['b', 'a'])
  })

  it('reorders by moving activities between the existing time slots', () => {
    const swapped = run(planned, { type: 'reorderStops', planId: 'p-test', orderedIds: ['b', 'a'] })
    expect(stopsFor(swapped, 'p-test').map((item) => [item.id, item.time])).toEqual([['b', '14:00'], ['a', '15:00']])
    expect(run(planned, { type: 'reorderStops', planId: 'p-test', orderedIds: ['a'] })).toBe(planned)
  })

  it('suggests when the next stop should start', () => {
    expect(nextStopTime([])).toBe('14:00')
    expect(nextStopTime(stopsFor(planned, 'p-test'))).toBe('16:00')
  })

  it('needs a stop before it can be proposed', () => {
    expect(run(withPlan, { type: 'proposePlan', planId: 'p-test', userId: 'maya' })).toBe(withPlan)
  })

  it('is set once everyone is going, and any edit sends it back to draft', () => {
    const space = pairSpace(planned, 'maya', 'alex')!
    const proposed = run(planned, { type: 'proposePlan', planId: 'p-test', userId: 'maya' })
    expect(planFor(proposed, 's-test')).toMatchObject({ status: 'proposed', proposedBy: 'maya', rsvps: { maya: 'going' } })
    expect(planIsSet(planFor(proposed, 's-test')!, space)).toBe(false)

    const going = run(proposed, { type: 'setRsvp', planId: 'p-test', userId: 'alex', rsvp: 'going' })
    expect(planIsSet(planFor(going, 's-test')!, space)).toBe(true)

    for (const edit of [
      { type: 'updatePlan', planId: 'p-test', patch: { title: 'New title' } },
      { type: 'removeStop', stopId: 'a' },
      { type: 'updateStop', stopId: 'a', patch: { durationMin: 90 } },
      { type: 'reopenPlan', planId: 'p-test' },
    ] satisfies Action[]) {
      expect(planFor(run(going, edit), 's-test')).toMatchObject({ status: 'draft', proposedBy: null, rsvps: {} })
    }
  })

  it('ignores RSVPs on a draft and a second plan for the same space', () => {
    expect(planFor(run(planned, { type: 'setRsvp', planId: 'p-test', userId: 'alex', rsvp: 'going' }), 's-test')?.rsvps).toEqual({})
    const second = { id: 'p-two', spaceId: 's-test', title: 'x', date: '2026-11-22', status: 'draft' as const, proposedBy: null, rsvps: {} }
    expect(run(planned, { type: 'createPlan', plan: second })).toBe(planned)
  })
})

describe('plan suggestions', () => {
  const space = pairSpace(withPlan, 'maya', 'alex')!
  const members = [getProfile(withPlan, 'maya')!, getProfile(withPlan, 'alex')!]

  it('suggests ideas that match what the members share, with the reason', () => {
    const ideas = suggestStops(space, members, [], PLAN_TEMPLATES)
    expect(ideas).toHaveLength(3)
    expect(ideas.every((idea) => idea.because.length > 0)).toBe(true)
    expect(ideas.map((idea) => idea.template.title)).toContain('Browse the shelves')
    expect(ideas.some((idea) => idea.template.interestIds.includes('vinyl'))).toBe(false)
  })

  it('does not repeat an idea that is already a stop', () => {
    const taken = stop('x', '14:00', 'Browse the shelves')
    const ideas = suggestStops(space, members, [{ ...taken, place: 'Corner Books' }], PLAN_TEMPLATES)
    expect(ideas.map((idea) => idea.template.title)).not.toContain('Browse the shelves')
  })

  it('does not repeat a place already offered as one of the shared moments', () => {
    const ideas = suggestStops(space, members, [], PLAN_TEMPLATES, ['Corner Books'])
    expect(ideas.map((idea) => idea.template.place)).not.toContain('Corner Books')
    expect(ideas).toHaveLength(3)
  })

  it('names a stop from the moment’s interest when it has no activity', () => {
    expect(fallbackActivity(['used-rare'])).toBe('Browse the shelves')
    expect(fallbackActivity([])).toBe('Meet up')
  })
})

describe('groups', () => {
  it('lets an invited person join or decline', () => {
    const joined = run(seed, { type: 'respondInvite', spaceId: 'g-bookcircle', userId: 'maya', accept: true, at: NOW })
    expect(joined.spaces.find((space) => space.id === 'g-bookcircle')?.memberIds).toContain('maya')
    expect(groupInvites(joined, 'maya')).toEqual([])
    expect(spaceMessages(joined, 'g-bookcircle').at(-1)?.body).toBe('Maya joined')
    const declined = run(seed, { type: 'respondInvite', spaceId: 'g-bookcircle', userId: 'maya', accept: false, at: NOW })
    expect(declined.spaces.find((space) => space.id === 'g-bookcircle')?.memberIds).not.toContain('maya')
  })

  it('routes join requests to the group owner', () => {
    const asked = run(seed, { type: 'requestJoin', spaceId: 'g-crates', userId: 'maya' })
    expect(joinRequests(asked, 'taylor')).toEqual([{ space: expect.objectContaining({ id: 'g-crates' }), userId: 'maya' }])
    expect(run(asked, { type: 'requestJoin', spaceId: 'g-crates', userId: 'maya' })).toBe(asked)
    const approved = run(asked, { type: 'respondJoin', spaceId: 'g-crates', userId: 'maya', accept: true, at: NOW })
    expect(approved.spaces.find((space) => space.id === 'g-crates')?.memberIds).toContain('maya')
  })

  it('answers a join request either way, and ignores anyone who did not ask', () => {
    const asked = run(seed, { type: 'requestJoin', spaceId: 'g-crates', userId: 'maya' })
    const approved = run(asked, { type: 'respondJoin', spaceId: 'g-crates', userId: 'maya', accept: true, at: NOW })
    expect(approved.spaces.find((space) => space.id === 'g-crates')?.requestedIds).not.toContain('maya')
    expect(spaceMessages(approved, 'g-crates').at(-1)).toMatchObject({ id: 'g-crates-join-maya', body: 'Maya joined', system: true })
    const turnedDown = run(asked, { type: 'respondJoin', spaceId: 'g-crates', userId: 'maya', accept: false, at: NOW })
    const group = turnedDown.spaces.find((space) => space.id === 'g-crates')
    expect(group?.requestedIds).not.toContain('maya')
    expect(group?.memberIds).not.toContain('maya')
    expect(turnedDown.messages).toBe(asked.messages)
    expect(run(seed, { type: 'respondJoin', spaceId: 'g-crates', userId: 'maya', accept: true, at: NOW })).toBe(seed)
    expect(run(seed, { type: 'respondInvite', spaceId: 'g-crates', userId: 'maya', accept: true, at: NOW })).toBe(seed)
  })

  it('creates a group with invitations', () => {
    const created = run(seed, {
      type: 'createGroup', openerMomentId: 'maya-pour', at: NOW,
      space: { id: 'g-new', kind: 'group', name: 'Pour-over people', ownerId: 'maya', memberIds: ['maya'], invitedIds: ['alex', 'sam'], requestedIds: [], interestIds: ['pour-over'], isPublic: false, createdAt: NOW },
    })
    expect(groupInvites(created, 'sam').map((space) => space.id)).toEqual(['g-new'])
    expect(spaceMoments(created, 'g-new').map((moment) => moment.id)).toEqual(['maya-pour'])
  })
})

describe('moments and profile', () => {
  it('toggles saves', () => {
    const saved = run(seed, { type: 'toggleSave', userId: 'maya', momentId: 'alex-corner' })
    expect(isSaved(saved, 'maya', 'alex-corner')).toBe(true)
    expect(isSaved(run(saved, { type: 'toggleSave', userId: 'maya', momentId: 'alex-corner' }), 'maya', 'alex-corner')).toBe(false)
  })

  it('posts new moments first and deletes them', () => {
    const moment = { ...seed.moments[0], id: 'new', ownerId: 'maya', createdAt: NOW }
    const posted = run(seed, { type: 'postMoment', moment })
    expect(posted.moments[0].id).toBe('new')
    expect(run(posted, { type: 'deleteMoment', momentId: 'new' }).moments.some((item) => item.id === 'new')).toBe(false)
  })

  it('updates profile interests', () => {
    const updated = run(seed, { type: 'updateProfile', userId: 'maya', patch: { interestIds: ['vinyl'] } })
    expect(getProfile(updated, 'maya')?.interestIds).toEqual(['vinyl'])
  })
})

describe('merging interests', () => {
  it('adds up to three distinct interests without replacing a criterion', () => {
    expect(mergeVerdict(['books'], 'coffee')).toEqual({ ok: true, interests: ['books', 'coffee'] })
    expect(mergeVerdict(['books', 'coffee'], 'art')).toEqual({ ok: true, interests: ['books', 'coffee', 'art'] })
    expect(mergeVerdict(['books'], 'books')).toMatchObject({ ok: false })
    expect(mergeVerdict(['books', 'coffee', 'art'], 'music')).toMatchObject({ ok: false, reason: expect.stringContaining('Remove') })
  })
})

describe('removing things', () => {
  it('deletes a linked moment the way the database does, keeping the space and its chat', () => {
    const before = spaceMessages(seed, 's-maya-nia').length
    const after = run(seed, { type: 'deleteMoment', momentId: 'maya-gallery' })
    expect(after.moments.some((moment) => moment.id === 'maya-gallery')).toBe(false)
    expect(after.spaceNodes.some((node) => node.momentId === 'maya-gallery')).toBe(false)
    expect(after.spaceLinks.some((link) => link.a === 'maya-gallery' || link.b === 'maya-gallery')).toBe(false)
    expect(after.connections.some((item) => item.fromMomentId === 'maya-gallery' || item.toMomentId === 'maya-gallery')).toBe(false)
    expect(pairSpace(after, 'maya', 'nia')).toBeDefined()
    expect(spaceMessages(after, 's-maya-nia')).toHaveLength(before)
  })

  it('lists what deleting a moment will change, so the confirm can say so', () => {
    expect(momentDeleteEffects(seed, 'maya', 'maya-gallery')).toMatchObject({ spaces: [{ spaceId: 's-maya-nia', kind: 'pair', name: 'Nia' }], pending: [] })
    const sent = run(seed, { type: 'sendConnection', connection: request })
    expect(momentDeleteEffects(sent, 'maya', 'maya-reading').pending).toEqual(['Hana', 'Alex'])
    expect(momentDeleteEffects(seed, 'maya', 'maya-sunday')).toMatchObject({ spaces: [], pending: [] })
  })

  it('ends a one-to-one connection for both people, so they can connect again later', () => {
    const ended = run(seed, { type: 'endConnection', spaceId: 's-maya-nia', userId: 'maya' })
    expect(ended.spaces.some((space) => space.id === 's-maya-nia')).toBe(false)
    expect(spaceMessages(ended, 's-maya-nia')).toHaveLength(0)
    expect(ended.spaceNodes.some((node) => node.spaceId === 's-maya-nia')).toBe(false)
    expect(ended.plans.some((plan) => plan.spaceId === 's-maya-nia')).toBe(false)
    expect(relationship(ended, 'maya', 'nia').kind).toBe('none')
    expect(ended.connections.every((item) => item.spaceId !== 's-maya-nia')).toBe(true)
    // Only members can end it, and only one-to-one spaces: groups have Leave group.
    expect(run(seed, { type: 'endConnection', spaceId: 's-maya-nia', userId: 'alex' })).toBe(seed)
    expect(run(seed, { type: 'endConnection', spaceId: 'g-bookcircle', userId: 'priya' })).toBe(seed)
  })

  it('deletes only your own, non-system messages', () => {
    const mine = spaceMessages(seed, 's-maya-nia').find((message) => message.authorId === 'maya' && !message.system)!
    const theirs = spaceMessages(seed, 's-maya-nia').find((message) => message.authorId === 'nia' && !message.system)!
    const system = spaceMessages(seed, 's-maya-nia').find((message) => message.system)!
    expect(run(seed, { type: 'deleteMessage', messageId: mine.id, userId: 'maya' }).messages.some((message) => message.id === mine.id)).toBe(false)
    expect(run(seed, { type: 'deleteMessage', messageId: theirs.id, userId: 'maya' })).toBe(seed)
    expect(run(seed, { type: 'deleteMessage', messageId: system.id, userId: system.authorId })).toBe(seed)
  })
})
