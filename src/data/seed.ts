import { reduce, type Action } from '../lib/actions'
import { sharedInterests } from '../lib/interests'
import { nextSaturday, toIsoDate } from '../lib/time'
import { SEED_MOMENTS } from './moments'
import { PEOPLE } from './people'
import { INTERESTS } from './taxonomy'
import type { Db, Id, Message, Moment, Space } from './types'

/** Bump when seed content or the data shape changes, so stored demo data is rebuilt. */
export const SEED_VERSION = 2

const HOUR = 3_600_000

/**
 * The demo world is built by replaying real actions through the reducer, so seeded friendships,
 * spaces and plans have exactly the shape the app itself produces.
 */
export function buildSeed(now: number): Db {
  const moments: Moment[] = SEED_MOMENTS.map(
    ([id, ownerId, photo, caption, place, neighborhood, interestIds, activity, hoursAgo]) => ({
      id, ownerId, photo, caption, place, neighborhood, interestIds, activity,
      createdAt: now - hoursAgo * HOUR,
      date: toIsoDate(new Date(now - hoursAgo * HOUR)),
    }),
  )
  const momentById = new Map(moments.map((moment) => [moment.id, moment]))
  const base: Db = {
    version: SEED_VERSION,
    readMarkers: [],
    blocks: [], reports: [],
    profiles: PEOPLE,
    interests: INTERESTS.map(({ id, name, parentId }) => ({ id, name, parentId, createdBy: null })),
    moments,
    reactions: [], comments: [], saves: [],
    connections: [],
    spaces: [],
    spaceNodes: [],
    spaceLinks: [],
    messages: [],
    plans: [],
    planStops: [],
  }

  const shared = (a: Id, b: Id): Id[] => sharedInterests(momentById.get(a)?.interestIds ?? [], momentById.get(b)?.interestIds ?? [])
  const ownerOf = (momentId: Id): Id => momentById.get(momentId)?.ownerId ?? ''

  function request(fromMomentId: Id, toMomentId: Id, hoursAgo: number, note = ''): Action {
    const from = ownerOf(fromMomentId)
    const to = ownerOf(toMomentId)
    return {
      type: 'sendConnection',
      connection: {
        id: `c-${from}-${to}`, fromUserId: from, toUserId: to, fromMomentId, toMomentId,
        sharedInterestIds: shared(fromMomentId, toMomentId), note, status: 'pending', spaceId: null,
        createdAt: now - hoursAgo * HOUR, respondedAt: null,
      },
    }
  }

  function befriend(fromMomentId: Id, toMomentId: Id, hoursAgo: number, note = ''): Action[] {
    const from = ownerOf(fromMomentId)
    const to = ownerOf(toMomentId)
    return [
      request(fromMomentId, toMomentId, hoursAgo + 3, note),
      { type: 'respondConnection', connectionId: `c-${from}-${to}`, accept: true, spaceId: `s-${from}-${to}`, at: now - hoursAgo * HOUR },
    ]
  }

  function say(spaceId: Id, authorId: Id, body: string, hoursAgo: number, momentId: Id | null = null): Action {
    const message: Message = {
      id: `${spaceId}-m-${hoursAgo}-${authorId}`, spaceId, authorId, body, momentId, system: false, createdAt: now - hoursAgo * HOUR,
    }
    return { type: 'sendMessage', message }
  }

  function group(id: Id, name: string, ownerId: Id, memberIds: Id[], interestIds: Id[], openerMomentId: Id, hoursAgo: number, invitedIds: Id[] = []): Action {
    const space: Space = {
      id, kind: 'group', name, ownerId, memberIds: [ownerId, ...memberIds], invitedIds, requestedIds: [],
      interestIds, isPublic: true, createdAt: now - hoursAgo * HOUR,
    }
    return { type: 'createGroup', space, openerMomentId, at: now - hoursAgo * HOUR }
  }

  const link = (spaceId: Id, a: Id, b: Id, createdBy: Id): Action => ({
    type: 'linkMoments', linkId: `${spaceId}-${a}-${b}`, spaceId, a, b, createdBy, reasonIds: shared(a, b),
  })

  const saturday = nextSaturday(now)
  const script: Action[] = [
    // Friendships that already exist around town, so the people graph has real structure.
    ...befriend('alex-vinyl', 'taylor-crates', 200),
    say('s-alex-taylor', 'taylor', 'Dollar bin haul this weekend?', 190),
    say('s-alex-taylor', 'alex', 'Always. I still owe you that soul compilation.', 189),
    ...befriend('zoe-room', 'nia-firstfriday', 170),
    ...befriend('jordan-ramen', 'leo-noodles', 160),
    ...befriend('ruth-planning', 'priya-bookclub', 220),
    ...befriend('sam-cortado', 'tess-iced', 150),
    ...befriend('kai-trio', 'leo-jam', 140),
    ...befriend('hana-wheel', 'mei-studio', 180),
    ...befriend('diego-wall', 'zoe-stickers', 130),
    ...befriend('omar-skewers', 'jordan-tacos', 120),
    ...befriend('ines-portrait', 'nia-firstfriday', 110),

    // Maya already made one friend, so shared spaces, chat and plans have something in them.
    ...befriend('maya-gallery', 'nia-firstfriday', 7 * 24, 'I think we were in the same room on First Friday!'),
    say('s-maya-nia', 'nia', 'We were! That back room at Half Light is my favorite.', 7 * 24 - 1),
    say('s-maya-nia', 'maya', 'I only moved here in September. Any other galleries I should know?', 7 * 24 - 2),
    say('s-maya-nia', 'nia', 'So many. My studio is open this week too, come see the mess.', 30, 'nia-studio'),
    say('s-maya-nia', 'maya', 'Yes please. Want to make an evening of it?', 29),
    { type: 'addSpaceNode', spaceId: 's-maya-nia', momentId: 'nia-studio', addedBy: 'nia' },
    link('s-maya-nia', 'nia-firstfriday', 'nia-studio', 'nia'),
    { type: 'createPlan', plan: { id: 'p-maya-nia', spaceId: 's-maya-nia', title: 'First Friday loop', date: saturday, status: 'draft', proposedBy: null, rsvps: {} } },
    { type: 'addStop', stop: { id: 'p-maya-nia-1', planId: 'p-maya-nia', momentId: 'nia-studio', title: 'Tour the open studios', place: 'Third Floor Studios', time: '17:30', durationMin: 60 } },

    // Waiting on Maya: a request from Hana, and an invitation to Priya's book circle.
    request('hana-mood', 'maya-reading', 3, 'Your used-shop find made me smile. I shelve the staff picks at Headhouse!'),

    group('g-crates', 'Fishtown Crate Diggers', 'taylor', ['diego', 'tess', 'alex'], ['vinyl', 'dollar-bins', 'soul-70s'], 'taylor-crates', 400),
    { type: 'addSpaceNode', spaceId: 'g-crates', momentId: 'diego-bins', addedBy: 'diego' },
    { type: 'addSpaceNode', spaceId: 'g-crates', momentId: 'tess-shelf', addedBy: 'tess' },
    link('g-crates', 'taylor-crates', 'diego-bins', 'diego'),
    link('g-crates', 'taylor-crates', 'tess-shelf', 'tess'),
    say('g-crates', 'diego', 'Groove Supply restocked the dollar bins. Saturday?', 26),
    say('g-crates', 'tess', 'In. I am bringing the portable player.', 25),

    group('g-bookcircle', 'Baltimore Ave Book Circle', 'priya', ['ruth', 'hana', 'ben'], ['book-clubs', 'indie-bookstores', 'work-cafes'], 'priya-bookclub', 500, ['maya']),
    { type: 'addSpaceNode', spaceId: 'g-bookcircle', momentId: 'ruth-planning', addedBy: 'ruth' },
    { type: 'addSpaceNode', spaceId: 'g-bookcircle', momentId: 'hana-tea', addedBy: 'hana' },
    link('g-bookcircle', 'priya-bookclub', 'ruth-planning', 'ruth'),
    link('g-bookcircle', 'priya-bookclub', 'hana-tea', 'hana'),
    say('g-bookcircle', 'priya', 'Next pick is locked. Discussion night is on the plan tab.', 20),
    say('g-bookcircle', 'ben', 'I will bring the snacks if someone brings opinions.', 19),
    { type: 'createPlan', plan: { id: 'p-bookcircle', spaceId: 'g-bookcircle', title: 'Discussion night', date: saturday, status: 'draft', proposedBy: null, rsvps: {} } },
    { type: 'addStop', stop: { id: 'p-bookcircle-1', planId: 'p-bookcircle', momentId: 'priya-bookclub', title: 'Sit in on book club', place: 'Reading Room on Baltimore', time: '18:00', durationMin: 90 } },
    { type: 'addStop', stop: { id: 'p-bookcircle-2', planId: 'p-bookcircle', momentId: null, title: 'Long-table BYOB dinner', place: 'Terrace on Baltimore', time: '19:30', durationMin: 120 } },
    { type: 'proposePlan', planId: 'p-bookcircle', userId: 'priya' },
    { type: 'setRsvp', planId: 'p-bookcircle', userId: 'ruth', rsvp: 'going' },
    { type: 'setRsvp', planId: 'p-bookcircle', userId: 'hana', rsvp: 'maybe' },

    group('g-sketch', 'Old City Sketch & Sip', 'nia', ['sam', 'mei', 'ines'], ['open-studios', 'galleries', 'espresso-bars'], 'nia-studio', 450),
    { type: 'addSpaceNode', spaceId: 'g-sketch', momentId: 'ines-flatwhite', addedBy: 'ines' },
    link('g-sketch', 'nia-studio', 'ines-flatwhite', 'ines'),
    say('g-sketch', 'sam', 'Print studio has room for four on Sunday.', 50),

    group('g-market', 'Night Market Crew', 'omar', ['jordan', 'leo', 'tess'], ['night-markets', 'street-tacos', 'dessert-stalls'], 'omar-skewers', 350),
    { type: 'addSpaceNode', spaceId: 'g-market', momentId: 'jordan-tacos', addedBy: 'jordan' },
    link('g-market', 'omar-skewers', 'jordan-tacos', 'jordan'),
    say('g-market', 'omar', 'New dumpling stall by the south gate. Reporting back.', 17),

    { type: 'toggleSave', userId: 'maya', momentId: 'zoe-room' },
    { type: 'toggleSave', userId: 'maya', momentId: 'jordan-ramen' },
    { type: 'toggleSave', userId: 'maya', momentId: 'taylor-crates' },
  ]

  return script.reduce(reduce, base)
}
