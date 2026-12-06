import type { Connection, Db, Id, InterestRecord, Message, Moment, Plan, PlanStop, Profile, Rsvp, Space, SpaceLink, SpaceNode } from '../data/types'
import { formatInterests, sharedInterests } from './interests'
import { fromMinutes, LAST_SLOT, toMinutes } from './time'

/**
 * Every change to app data is one of these actions. The reducer is pure: callers supply ids and
 * timestamps, so the same action always produces the same state (and can be replayed by a backend).
 */
export type Action =
  | { type: 'reset'; db: Db }
  | { type: 'react'; reaction: Db['reactions'][number]; remove: boolean }
  | { type: 'deleteComment'; commentId: Id; userId: Id }
  | { type: 'comment'; comment: Db['comments'][number] }
  | { type: 'toggleSave'; userId: Id; momentId: Id }
  | { type: 'postMoment'; moment: Moment }
  | { type: 'deleteMoment'; momentId: Id }
  | { type: 'endConnection'; spaceId: Id; userId: Id }
  | { type: 'deleteMessage'; messageId: Id; userId: Id }
  | { type: 'deleteInterest'; interestId: Id; userId: Id }
  | { type: 'createInterest'; interest: InterestRecord }
  | { type: 'createProfile'; profile: Profile }
  | { type: 'updateProfile'; userId: Id; patch: Partial<Pick<Profile, 'name' | 'avatar' | 'bio' | 'neighborhood' | 'interestIds'>> }
  | { type: 'sendConnection'; connection: Connection }
  | { type: 'respondConnection'; connectionId: Id; accept: boolean; spaceId: Id; at: number }
  | { type: 'cancelConnection'; connectionId: Id }
  | { type: 'createGroup'; space: Space; openerMomentId: Id | null; at: number }
  | { type: 'respondInvite'; spaceId: Id; userId: Id; accept: boolean; at: number }
  | { type: 'requestJoin'; spaceId: Id; userId: Id }
  | { type: 'respondJoin'; spaceId: Id; userId: Id; accept: boolean; at: number }
  | { type: 'addSpaceNode'; spaceId: Id; momentId: Id; addedBy: Id }
  | { type: 'moveSpaceNode'; spaceId: Id; momentId: Id; x: number; y: number }
  | { type: 'removeSpaceNode'; spaceId: Id; momentId: Id }
  | { type: 'restoreSpaceNode'; node: SpaceNode; links: SpaceLink[] }
  | { type: 'linkMoments'; linkId: Id; spaceId: Id; a: Id; b: Id; createdBy: Id; reasonIds: Id[] }
  | { type: 'removeLink'; linkId: Id }
  | { type: 'sendMessage'; message: Message }
  | { type: 'createPlan'; plan: Plan }
  | { type: 'updatePlan'; planId: Id; patch: Partial<Pick<Plan, 'title' | 'date'>> }
  | { type: 'addStop'; stop: PlanStop }
  | { type: 'updateStop'; stopId: Id; patch: Partial<Pick<PlanStop, 'title' | 'place' | 'time' | 'durationMin'>> }
  | { type: 'removeStop'; stopId: Id }
  | { type: 'reorderStops'; planId: Id; orderedIds: Id[] }
  | { type: 'proposePlan'; planId: Id; userId: Id }
  | { type: 'setRsvp'; planId: Id; userId: Id; rsvp: Rsvp | null }
  | { type: 'reopenPlan'; planId: Id }
  | { type: 'archivePlan'; planId: Id }
  | { type: 'cancelPlan'; planId: Id }
  | { type: 'markRead'; spaceId: Id; userId: Id; at: number }
  | { type: 'leaveGroup'; spaceId: Id; userId: Id; successorId: Id | null }
  | { type: 'removeMember'; spaceId: Id; userId: Id }
  | { type: 'blockPerson'; userId: Id; otherId: Id; blocked: boolean }
  | { type: 'reportPerson'; report: Db['reports'][number] }

const MAX_SPACE_INTERESTS = 5
const DEFAULT_FIRST_STOP = '14:00'
const GOLDEN_ANGLE = 2.39996
const SPIRAL_RADIUS = 150
const SPIRAL_STEP = 34

const unique = <T,>(items: readonly T[]): T[] => [...new Set(items)]

/** Where the nth moment lands in a shared space: first two side by side, the rest on a spiral. */
function spiralSlot(index: number): { x: number; y: number } {
  if (index === 0) return { x: -110, y: 0 }
  if (index === 1) return { x: 110, y: 0 }
  const radius = SPIRAL_RADIUS + SPIRAL_STEP * (index - 1)
  return { x: Math.round(Math.cos(index * GOLDEN_ANGLE) * radius), y: Math.round(Math.sin(index * GOLDEN_ANGLE) * radius) }
}

/** Closer than this, two nodes would overlap. */
const MIN_NODE_GAP = 90

/** Where the next moment lands in a shared space: the first free spot on a spiral, never on top of another. */
export function nextNodePosition(count: number, taken: ReadonlyArray<{ x: number; y: number }> = []): { x: number; y: number } {
  for (let index = count; ; index += 1) {
    const slot = spiralSlot(index)
    if (taken.every((point) => Math.hypot(point.x - slot.x, point.y - slot.y) >= MIN_NODE_GAP)) return slot
  }
}

/** Existing rooms store these initial coordinates alongside manually arranged positions. */
export function isDefaultSpacePosition({ x, y }: { x: number; y: number }): boolean {
  if (y === 0 && Math.abs(x) === 110) return true
  const index = 1 + Math.round((Math.hypot(x, y) - SPIRAL_RADIUS) / SPIRAL_STEP)
  if (index < 2) return false
  const slot = spiralSlot(index)
  return slot.x === x && slot.y === y
}

/** Time a newly added stop should start: right after the last one ends. */
export function nextStopTime(stops: readonly PlanStop[]): string {
  const last = stops[stops.length - 1]
  // Never past the last start time, and never wrapping past midnight to the top of the plan.
  return last ? fromMinutes(Math.min(toMinutes(last.time) + last.durationMin, LAST_SLOT)) : DEFAULT_FIRST_STOP
}

function systemMessage(id: Id, spaceId: Id, authorId: Id, body: string, at: number): Message {
  return { id, spaceId, authorId, body, momentId: null, system: true, createdAt: at }
}

function withNode(db: Db, spaceId: Id, momentId: Id, addedBy: Id): Db {
  if (db.spaceNodes.some((node) => node.spaceId === spaceId && node.momentId === momentId)) return db
  const placed = db.spaceNodes.filter((node) => node.spaceId === spaceId)
  return { ...db, spaceNodes: [...db.spaceNodes, { spaceId, momentId, addedBy, ...nextNodePosition(placed.length, placed) }] }
}

function mapSpace(db: Db, spaceId: Id, update: (space: Space) => Space): Db {
  return { ...db, spaces: db.spaces.map((space) => (space.id === spaceId ? update(space) : space)) }
}

/** Settle an invitation or a join request: the person leaves the waiting list and, if accepted, joins with a note in the chat. */
function answerToJoin(db: Db, waitingList: 'invitedIds' | 'requestedIds', { spaceId, userId, accept, at }: Extract<Action, { type: 'respondInvite' | 'respondJoin' }>): Db {
  const space = db.spaces.find((item) => item.id === spaceId)
  if (!space || !space[waitingList].includes(userId)) return db
  const next = mapSpace(db, space.id, (item) => ({
    ...item,
    [waitingList]: item[waitingList].filter((id) => id !== userId),
    memberIds: accept ? [...item.memberIds, userId] : item.memberIds,
  }))
  if (!accept) return next
  const name = db.profiles.find((profile) => profile.id === userId)?.name ?? 'Someone'
  return {
    ...next,
    messages: [...next.messages, systemMessage(`${space.id}-join-${userId}`, space.id, userId, `${name} joined`, at)],
  }
}

/** Any edit to a proposed plan sends it back to draft so nobody is held to something they did not see. */
function touchPlan(db: Db, planId: Id, update: (plan: Plan) => Plan = (plan) => plan): Db {
  return {
    ...db,
    plans: db.plans.map((plan) =>
      plan.id === planId ? { ...update(plan), revision: (plan.revision ?? 0) + 1, status: 'draft' as const, proposedBy: null, rsvps: {} } : plan,
    ),
  }
}

/** Replace one plan's stops, keeping them in chronological order (stable for equal times). */
function withPlanStops(db: Db, planId: Id, stops: PlanStop[]): Db {
  const ordered = stops
    .map((stop, index) => ({ stop, index }))
    .sort((x, y) => x.stop.time.localeCompare(y.stop.time) || x.index - y.index)
    .map(({ stop }) => stop)
  return { ...db, planStops: [...db.planStops.filter((stop) => stop.planId !== planId), ...ordered] }
}

function acceptConnection(db: Db, connection: Connection, spaceId: Id, at: number): Db {
  const from = db.profiles.find((profile) => profile.id === connection.fromUserId)
  const to = db.profiles.find((profile) => profile.id === connection.toUserId)
  if (!from || !to) return db
  const interestIds = unique([
    ...connection.sharedInterestIds,
    ...sharedInterests(from.interestIds, to.interestIds),
  ]).slice(0, MAX_SPACE_INTERESTS)
  const space: Space = {
    id: spaceId,
    kind: 'pair',
    name: '',
    ownerId: from.id,
    memberIds: [from.id, to.id],
    invitedIds: [],
    requestedIds: [],
    interestIds,
    isPublic: false,
    createdAt: at,
  }
  const reason = connection.sharedInterestIds.length > 0 ? ` over ${formatInterests(connection.sharedInterestIds)}` : ''
  const opening: Message[] = [
    systemMessage(`${spaceId}-sys0`, spaceId, to.id, `${from.name} and ${to.name} connected${reason}`, at),
  ]
  if (connection.note.trim()) {
    opening.push({
      id: `${spaceId}-note`,
      spaceId,
      authorId: from.id,
      body: connection.note.trim(),
      momentId: null,
      system: false,
      createdAt: at + 1,
    })
  }
  const base: Db = {
    ...db,
    connections: db.connections.map((item) =>
      item.id === connection.id ? { ...item, status: 'accepted' as const, spaceId, respondedAt: at } : item,
    ),
    spaces: [...db.spaces, space],
    messages: [...db.messages, ...opening],
  }
  const withBoth = withNode(withNode(base, spaceId, connection.fromMomentId, from.id), spaceId, connection.toMomentId, to.id)
  return {
    ...withBoth,
    spaceLinks: [
      ...withBoth.spaceLinks,
      {
        id: `${spaceId}-link0`,
        spaceId,
        a: connection.fromMomentId,
        b: connection.toMomentId,
        createdBy: from.id,
        reasonIds: connection.sharedInterestIds,
      },
    ],
  }
}

/**
 * Deleting a moment always works. Like the database, it takes the moment out of every space and
 * drops requests made with it; messages and plan stops that showed it keep their text.
 */
function deleteMoment(db: Db, momentId: Id): Db {
  if (!db.moments.some((moment) => moment.id === momentId)) return db
  return {
    ...db,
    moments: db.moments.filter((moment) => moment.id !== momentId),
    reactions: db.reactions.filter(r => r.momentId !== momentId),
    comments: db.comments.filter(c => c.momentId !== momentId),
    saves: db.saves.filter((save) => save.momentId !== momentId),
    spaceNodes: db.spaceNodes.filter((node) => node.momentId !== momentId),
    spaceLinks: db.spaceLinks.filter((link) => link.a !== momentId && link.b !== momentId),
    connections: db.connections.filter((item) => item.fromMomentId !== momentId && item.toMomentId !== momentId),
    messages: db.messages.map((message) => (message.momentId === momentId ? { ...message, momentId: null } : message)),
    planStops: db.planStops.map((stop) => (stop.momentId === momentId ? { ...stop, momentId: null } : stop)),
  }
}

/** Ending a one-to-one connection closes its space for both people, with everything in it. */
function endConnection(db: Db, spaceId: Id, userId: Id): Db {
  const space = db.spaces.find((item) => item.id === spaceId)
  if (!space || space.kind !== 'pair' || !space.memberIds.includes(userId)) return db
  const planIds = new Set(db.plans.filter((plan) => plan.spaceId === spaceId).map((plan) => plan.id))
  return {
    ...db,
    spaces: db.spaces.filter((item) => item.id !== spaceId),
    spaceNodes: db.spaceNodes.filter((node) => node.spaceId !== spaceId),
    spaceLinks: db.spaceLinks.filter((link) => link.spaceId !== spaceId),
    messages: db.messages.filter((message) => message.spaceId !== spaceId),
    plans: db.plans.filter((plan) => plan.spaceId !== spaceId),
    planStops: db.planStops.filter((stop) => !planIds.has(stop.planId)),
    readMarkers: db.readMarkers.filter((marker) => marker.spaceId !== spaceId),
    connections: db.connections.map((item) => (item.spaceId === spaceId ? { ...item, spaceId: null } : item)),
  }
}

/** Whether anything uses this interest, apart from its owner's own profile: deleting it takes it off there too. */
export function interestInUse(db: Db, id: Id, ownerId: Id): boolean {
  return db.interests.some(item => item.parentId === id)
    || db.profiles.some(item => item.id !== ownerId && item.interestIds.includes(id))
    || db.moments.some(item => item.interestIds.includes(id))
    || db.spaces.some(item => item.interestIds.includes(id))
    || db.connections.some(item => item.sharedInterestIds.includes(id))
    || db.spaceLinks.some(item => item.reasonIds.includes(id))
}

export function reduce(db: Db, action: Action): Db {
  switch (action.type) {
    case 'reset':
      return action.db

    case 'react': {
      const { reaction } = action
      if (!db.moments.some(m => m.id === reaction.momentId)) return db
      const others = db.reactions.filter(r => r.userId !== reaction.userId || r.momentId !== reaction.momentId)
      return { ...db, reactions: action.remove ? others : [...others, reaction] }
    }
    case 'deleteComment': {
      const comment = db.comments.find(c => c.id === action.commentId)
      if (!comment) return db
      const owner = db.moments.find(m => m.id === comment.momentId)?.ownerId
      if (comment.userId !== action.userId && owner !== action.userId) return db
      return { ...db, comments: db.comments.filter(c => c.id !== comment.id) }
    }
    case 'comment': {
      const { comment } = action
      const body = comment.body.trim()
      if (!body || body.length > 500 || !db.moments.some(m => m.id === comment.momentId) || db.comments.some(c => c.id === comment.id)) return db
      return { ...db, comments: [...db.comments, { ...comment, body }] }
    }
    case 'toggleSave': {
      const exists = db.saves.some((save) => save.userId === action.userId && save.momentId === action.momentId)
      const saves = exists
        ? db.saves.filter((save) => !(save.userId === action.userId && save.momentId === action.momentId))
        : [...db.saves, { userId: action.userId, momentId: action.momentId }]
      return { ...db, saves }
    }

    case 'postMoment':
      return { ...db, moments: [action.moment, ...db.moments] }

    case 'deleteMoment':
      return deleteMoment(db, action.momentId)

    case 'endConnection':
      return endConnection(db, action.spaceId, action.userId)

    case 'deleteMessage': {
      const message = db.messages.find((item) => item.id === action.messageId)
      if (!message || message.system || message.authorId !== action.userId) return db
      return { ...db, messages: db.messages.filter((item) => item.id !== message.id) }
    }

    case 'deleteInterest': {
      const { interestId, userId } = action
      if (!userId || !db.interests.some(item => item.id === interestId && item.createdBy === userId) || interestInUse(db, interestId, userId)) return db
      // One action, so the live app saves both together: if the delete is refused, the profile keeps it.
      return {
        ...db,
        interests: db.interests.filter(item => item.id !== interestId),
        profiles: db.profiles.map(item => item.id === userId && item.interestIds.includes(interestId)
          ? { ...item, interestIds: item.interestIds.filter(id => id !== interestId) }
          : item),
      }
    }

    case 'createInterest': {
      // Same name, same id: if someone already started it, it is simply used.
      const { interest } = action
      if (db.interests.some((item) => item.id === interest.id)) return db
      if (interest.parentId && !db.interests.some((item) => item.id === interest.parentId)) return db
      return { ...db, interests: [...db.interests, interest] }
    }

    case 'createProfile':
      return db.profiles.some((profile) => profile.id === action.profile.id) ? db : { ...db, profiles: [...db.profiles, action.profile] }

    case 'updateProfile':
      return {
        ...db,
        profiles: db.profiles.map((profile) => (profile.id === action.userId ? { ...profile, ...action.patch } : profile)),
      }

    case 'sendConnection': {
      const duplicate = db.connections.some(
        (item) =>
          item.status === 'pending' &&
          [item.fromUserId, item.toUserId].includes(action.connection.fromUserId) &&
          [item.fromUserId, item.toUserId].includes(action.connection.toUserId),
      )
      return duplicate ? db : { ...db, connections: [...db.connections, action.connection] }
    }

    case 'respondConnection': {
      const connection = db.connections.find((item) => item.id === action.connectionId)
      if (!connection || connection.status !== 'pending') return db
      if (action.accept) return acceptConnection(db, connection, action.spaceId, action.at)
      return {
        ...db,
        connections: db.connections.map((item) =>
          item.id === connection.id ? { ...item, status: 'declined' as const, respondedAt: action.at } : item,
        ),
      }
    }

    case 'cancelConnection':
      return {
        ...db,
        connections: db.connections.map((item) =>
          item.id === action.connectionId && item.status === 'pending' ? { ...item, status: 'cancelled' as const } : item,
        ),
      }

    case 'createGroup': {
      const owner = db.profiles.find((profile) => profile.id === action.space.ownerId)
      const base: Db = {
        ...db,
        spaces: [...db.spaces, action.space],
        messages: [
          ...db.messages,
          systemMessage(`${action.space.id}-sys0`, action.space.id, action.space.ownerId, `${owner?.name ?? 'Someone'} started ${action.space.name}`, action.at),
        ],
      }
      return action.openerMomentId ? withNode(base, action.space.id, action.openerMomentId, action.space.ownerId) : base
    }

    case 'respondInvite':
      return answerToJoin(db, 'invitedIds', action)

    case 'requestJoin': {
      const space = db.spaces.find((item) => item.id === action.spaceId)
      if (!space || !space.isPublic) return db
      const involved = [...space.memberIds, ...space.invitedIds, ...space.requestedIds]
      if (involved.includes(action.userId)) return db
      return mapSpace(db, space.id, (item) => ({ ...item, requestedIds: [...item.requestedIds, action.userId] }))
    }

    case 'respondJoin':
      return answerToJoin(db, 'requestedIds', action)

    case 'addSpaceNode':
      return withNode(db, action.spaceId, action.momentId, action.addedBy)

    case 'moveSpaceNode':
      return {
        ...db,
        spaceNodes: db.spaceNodes.map((node) =>
          node.spaceId === action.spaceId && node.momentId === action.momentId ? { ...node, x: action.x, y: action.y } : node,
        ),
      }

    case 'removeSpaceNode':
      return {
        ...db,
        spaceNodes: db.spaceNodes.filter((node) => !(node.spaceId === action.spaceId && node.momentId === action.momentId)),
        spaceLinks: db.spaceLinks.filter(
          (link) => !(link.spaceId === action.spaceId && (link.a === action.momentId || link.b === action.momentId)),
        ),
      }

    case 'restoreSpaceNode': {
      // Undo for "Remove from space": put the node back where it was, with its links.
      const { node } = action
      if (db.spaceNodes.some((item) => item.spaceId === node.spaceId && item.momentId === node.momentId)) return db
      const linkIds = new Set(db.spaceLinks.map((link) => link.id))
      return { ...db, spaceNodes: [...db.spaceNodes, node], spaceLinks: [...db.spaceLinks, ...action.links.filter((link) => !linkIds.has(link.id))] }
    }

    case 'linkMoments': {
      if (action.a === action.b) return db
      const exists = db.spaceLinks.some(
        (link) => link.spaceId === action.spaceId && [link.a, link.b].includes(action.a) && [link.a, link.b].includes(action.b),
      )
      if (exists) return db
      const withBoth = withNode(withNode(db, action.spaceId, action.a, action.createdBy), action.spaceId, action.b, action.createdBy)
      return {
        ...withBoth,
        spaceLinks: [
          ...withBoth.spaceLinks,
          { id: action.linkId, spaceId: action.spaceId, a: action.a, b: action.b, createdBy: action.createdBy, reasonIds: action.reasonIds },
        ],
      }
    }

    case 'removeLink':
      return { ...db, spaceLinks: db.spaceLinks.filter((link) => link.id !== action.linkId) }

    case 'sendMessage':
      return action.message.body.trim() || action.message.momentId ? { ...db, messages: [...db.messages, action.message] } : db

    case 'createPlan':
      return db.plans.some((plan) => plan.spaceId === action.plan.spaceId && plan.status !== 'archived') ? db : { ...db, plans: [...db.plans, action.plan] }

    case 'updatePlan':
      return touchPlan(db, action.planId, (plan) => ({ ...plan, ...action.patch }))

    case 'addStop': {
      const stops = db.planStops.filter((stop) => stop.planId === action.stop.planId)
      return withPlanStops(touchPlan(db, action.stop.planId), action.stop.planId, [...stops, action.stop])
    }

    case 'updateStop': {
      const target = db.planStops.find((stop) => stop.id === action.stopId)
      if (!target) return db
      const stops = db.planStops
        .filter((stop) => stop.planId === target.planId)
        .map((stop) => (stop.id === target.id ? { ...stop, ...action.patch } : stop))
      return withPlanStops(touchPlan(db, target.planId), target.planId, stops)
    }

    case 'removeStop': {
      const target = db.planStops.find((stop) => stop.id === action.stopId)
      if (!target) return db
      return { ...touchPlan(db, target.planId), planStops: db.planStops.filter((stop) => stop.id !== target.id) }
    }

    case 'reorderStops': {
      // The time slots stay where they are; the activities move between them.
      const stops = db.planStops.filter((stop) => stop.planId === action.planId)
      const byId = new Map(stops.map((stop) => [stop.id, stop]))
      const isPermutation = action.orderedIds.length === stops.length && new Set(action.orderedIds).size === stops.length && action.orderedIds.every((stopId) => byId.has(stopId))
      if (!isPermutation) return db
      const reordered = action.orderedIds.map((stopId, index) => ({ ...byId.get(stopId)!, time: stops[index].time }))
      return withPlanStops(touchPlan(db, action.planId), action.planId, reordered)
    }

    case 'proposePlan': {
      const hasStops = db.planStops.some((stop) => stop.planId === action.planId)
      if (!hasStops) return db
      return {
        ...db,
        plans: db.plans.map((plan) =>
          plan.id === action.planId
            ? { ...plan, revision: (plan.revision ?? 0) + 1, status: 'proposed' as const, proposedBy: action.userId, rsvps: { [action.userId]: 'going' as const } }
            : plan,
        ),
      }
    }

    case 'setRsvp':
      return {
        ...db,
        plans: db.plans.map((plan) => {
          if (plan.id !== action.planId || plan.status !== 'proposed') return plan
          const rsvps = { ...plan.rsvps }
          if (action.rsvp === null) delete rsvps[action.userId]
          else rsvps[action.userId] = action.rsvp
          return { ...plan, revision: (plan.revision ?? 0) + 1, rsvps }
        }),
      }

    case 'reopenPlan':
      return touchPlan(db, action.planId)

    case 'cancelPlan':
    case 'archivePlan':
      return { ...db, plans: db.plans.map((plan) => plan.id === action.planId ? { ...plan, revision: (plan.revision ?? 0) + 1, status: action.type === 'archivePlan' ? 'archived' as const : 'cancelled' as const } : plan) }

    case 'markRead': {
      const previous = db.readMarkers.find((marker) => marker.spaceId === action.spaceId && marker.userId === action.userId)
      if (previous && previous.lastReadAt >= action.at) return db
      return { ...db, readMarkers: [...db.readMarkers.filter((marker) => marker !== previous), { spaceId: action.spaceId, userId: action.userId, lastReadAt: action.at }] }
    }

    case 'leaveGroup':
    case 'removeMember': {
      const space = db.spaces.find((item) => item.id === action.spaceId)
      if (!space || space.kind !== 'group') return db
      if (space.ownerId === action.userId && (action.type !== 'leaveGroup' || !action.successorId || action.successorId === action.userId || !space.memberIds.includes(action.successorId))) return db
      return mapSpace(db, space.id, (item) => ({ ...item,
        ownerId: action.type === 'leaveGroup' && item.ownerId === action.userId ? action.successorId! : item.ownerId,
        memberIds: item.memberIds.filter((id) => id !== action.userId),
        invitedIds: item.invitedIds.filter((id) => id !== action.userId), requestedIds: item.requestedIds.filter((id) => id !== action.userId),
      }))
    }

    case 'blockPerson': {
      if (action.userId === action.otherId) return db
      const blocks = db.blocks.filter((block) => !(block.blockerId === action.userId && block.blockedId === action.otherId))
      if (action.blocked) blocks.push({ blockerId: action.userId, blockedId: action.otherId })
      return { ...db, blocks, connections: action.blocked ? db.connections.map((connection) => {
        if (connection.status !== 'pending' || ![connection.fromUserId, connection.toUserId].includes(action.userId) || ![connection.fromUserId, connection.toUserId].includes(action.otherId)) return connection
        return { ...connection, status: connection.fromUserId === action.userId ? 'cancelled' as const : 'declined' as const }
      }) : db.connections }
    }

    case 'reportPerson':
      return { ...db, reports: [...db.reports, action.report] }
  }
}
