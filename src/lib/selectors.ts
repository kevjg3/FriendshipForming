import type { Connection, Db, Id, Message, Moment, Plan, PlanStop, Profile, Space } from '../data/types'
import { allRoots, matchesAll, rootsOf } from './interests'
import { overlapScore, rankMoments } from './score'

interface Index {
  profiles: Map<Id, Profile>
  moments: Map<Id, Moment>
}

/** Lookup maps are rebuilt once per database snapshot, not once per call. */
const indexCache = new WeakMap<Db, Index>()

function indexOf(db: Db): Index {
  const cached = indexCache.get(db)
  if (cached) return cached
  const index: Index = {
    profiles: new Map(db.profiles.map((profile) => [profile.id, profile])),
    moments: new Map(db.moments.map((moment) => [moment.id, moment])),
  }
  indexCache.set(db, index)
  return index
}

export const getProfile = (db: Db, id: Id): Profile | undefined => indexOf(db).profiles.get(id)
export const getMoment = (db: Db, id: Id): Moment | undefined => indexOf(db).moments.get(id)

/**
 * Top-level interests in the order people meet them: your own first, then the most active.
 * Every moment counts, yours included, so an interest you just started shows up straight away.
 */
export function rankedRoots(db: Db, viewer: Profile): string[] {
  const activity = new Map<string, number>()
  for (const moment of db.moments) for (const root of rootsOf(moment.interestIds)) activity.set(root, (activity.get(root) ?? 0) + 1)
  const mine = new Set(rootsOf([...viewer.interestIds, ...db.moments.filter((moment) => moment.ownerId === viewer.id).flatMap((moment) => moment.interestIds)]))
  const order = new Map(allRoots().map((root, index) => [root.id, index]))
  return allRoots()
    .map((root) => root.id)
    .filter((id) => mine.has(id) || (activity.get(id) ?? 0) > 0)
    .sort((a, b) => Number(mine.has(b)) - Number(mine.has(a)) || (activity.get(b) ?? 0) - (activity.get(a) ?? 0) || (order.get(a) ?? 0) - (order.get(b) ?? 0))
}

export function momentsBy(db: Db, userId: Id): Moment[] {
  return db.moments.filter((moment) => moment.ownerId === userId).sort((a, b) => b.createdAt - a.createdAt)
}

export function savedMoments(db: Db, userId: Id): Moment[] {
  return db.saves
    .filter((save) => save.userId === userId)
    .map((save) => getMoment(db, save.momentId))
    .filter((moment): moment is Moment => Boolean(moment))
    .reverse()
}

/** What deleting one of your moments also changes, so the confirm can say it before anything happens. */
export interface MomentDeleteEffects {
  /** Shared spaces it is pinned or linked in (the space and its chat stay; the photo leaves). */
  spaces: { spaceId: Id; kind: Space['kind']; name: string }[]
  /** People whose pending request with this moment is withdrawn. */
  pending: string[]
}

export function momentDeleteEffects(db: Db, meId: Id, momentId: Id): MomentDeleteEffects {
  const spaceIds = new Set([
    ...db.spaceNodes.filter((node) => node.momentId === momentId).map((node) => node.spaceId),
    ...db.spaceLinks.filter((link) => link.a === momentId || link.b === momentId).map((link) => link.spaceId),
  ])
  const spaces = db.spaces.filter((space) => spaceIds.has(space.id) && space.memberIds.includes(meId)).map((space) => ({
    spaceId: space.id,
    kind: space.kind,
    // A one-to-one space is named by the other person; a group by its own name.
    name: space.kind === 'group' ? space.name : (getProfile(db, space.memberIds.find((id) => id !== meId) ?? '')?.name ?? 'someone'),
  }))
  const pending = db.connections
    .filter((item) => item.status === 'pending' && (item.fromMomentId === momentId || item.toMomentId === momentId))
    .map((item) => getProfile(db, item.fromUserId === meId ? item.toUserId : item.fromUserId)?.name ?? 'someone')
  return { spaces, pending }
}

export const isSaved = (db: Db, userId: Id, momentId: Id): boolean =>
  db.saves.some((save) => save.userId === userId && save.momentId === momentId)

export function canDiscoverMoment(db: Db, viewerId: Id, moment: Moment): boolean {
  return moment.ownerId !== viewerId && !isBlocked(db, viewerId, moment.ownerId)
}

/** Other people's moments under every selected interest, most relevant to the viewer first. */
export function discoverMoments(db: Db, viewer: Profile, selected: readonly Id[]): Moment[] {
  const candidates = db.moments.filter((moment) => canDiscoverMoment(db, viewer.id, moment) && matchesAll(moment.interestIds, selected))
  return rankMoments(viewer, candidates)
}

/**
 * Feed and Stream order: moments that share an interest with you, then the rest. In both halves, new
 * people come before people you are already in touch with (connected, or a request either way). Each
 * group keeps the relevance order. The map keeps plain relevance: it shows a fixed number, and posts linked with
 * friends must stay on it.
 */
export function feedMoments(db: Db, viewer: Profile, selected: readonly Id[]): Moment[] {
  const moments = discoverMoments(db, viewer, selected)
  const group = new Map(moments.map((moment) => [
    moment.id,
    (overlapScore(viewer.interestIds, moment.interestIds) === 0 ? 2 : 0) + (relationship(db, viewer.id, moment.ownerId).kind === 'none' ? 0 : 1),
  ]))
  // discoverMoments returns a new array, and sort is stable.
  return moments.sort((a, b) => group.get(a.id)! - group.get(b.id)!)
}

/** Other people's moments this person is tagged in, newest first. */
export function taggedMoments(db: Db, userId: Id): Moment[] {
  return db.moments
    .filter((moment) => moment.taggedFriendIds?.includes(userId) && canDiscoverMoment(db, userId, moment))
    .sort((a, b) => b.createdAt - a.createdAt)
}

/** How many discoverable moments sit under both interests: the weight of the edge between two clusters. */
export function overlapCount(db: Db, viewerId: Id, selected: readonly Id[]): number {
  return db.moments.filter((moment) => canDiscoverMoment(db, viewerId, moment) && matchesAll(moment.interestIds, selected)).length
}

export const isBlocked = (db: Db, a: Id, b: Id): boolean => db.blocks.some((block) => (block.blockerId === a && block.blockedId === b) || (block.blockerId === b && block.blockedId === a))

/**
 * Everyone else who is into every selected interest: one they picked, or one they posted about.
 * It does not depend on whether you can still connect, so connecting never makes someone disappear.
 */
export function peopleInto(db: Db, viewerId: Id, selected: readonly Id[]): Profile[] {
  const posted = new Map<Id, Id[]>()
  for (const { ownerId, interestIds } of db.moments) posted.set(ownerId, [...(posted.get(ownerId) ?? []), ...interestIds])
  return db.profiles.filter((profile) => {
    if (profile.id === viewerId || isBlocked(db, viewerId, profile.id)) return false
    return matchesAll([...profile.interestIds, ...(posted.get(profile.id) ?? [])], selected)
  })
}

export function pairSpace(db: Db, a: Id, b: Id): Space | undefined {
  if (a === b) return undefined
  return db.spaces.find((space) => space.kind === 'pair' && space.memberIds.includes(a) && space.memberIds.includes(b))
}

export function pendingBetween(db: Db, a: Id, b: Id): Connection | undefined {
  return db.connections.find(
    (item) => item.status === 'pending' && [item.fromUserId, item.toUserId].includes(a) && [item.fromUserId, item.toUserId].includes(b) && a !== b,
  )
}

export type Relationship =
  | { kind: 'self' }
  | { kind: 'friends'; space: Space }
  | { kind: 'pending-out'; connection: Connection }
  | { kind: 'pending-in'; connection: Connection }
  | { kind: 'none' }

export function relationship(db: Db, meId: Id, otherId: Id): Relationship {
  if (meId === otherId) return { kind: 'self' }
  const space = pairSpace(db, meId, otherId)
  if (space) return { kind: 'friends', space }
  const pending = pendingBetween(db, meId, otherId)
  if (pending) return pending.fromUserId === meId ? { kind: 'pending-out', connection: pending } : { kind: 'pending-in', connection: pending }
  return { kind: 'none' }
}

export function friendIds(db: Db, userId: Id): Id[] {
  return db.spaces
    .filter((space) => space.kind === 'pair' && space.memberIds.includes(userId))
    .flatMap((space) => space.memberIds.filter((memberId) => memberId !== userId))
}

export const spacesFor = (db: Db, userId: Id): Space[] =>
  db.spaces.filter((space) => space.memberIds.includes(userId)).sort((a, b) => lastActivity(db, b) - lastActivity(db, a))

export const groupsFor = (db: Db, userId: Id): Space[] => spacesFor(db, userId).filter((space) => space.kind === 'group')

export const incomingRequests = (db: Db, userId: Id): Connection[] =>
  db.connections.filter((item) => item.status === 'pending' && item.toUserId === userId)

export const outgoingRequests = (db: Db, userId: Id): Connection[] =>
  db.connections.filter((item) => item.status === 'pending' && item.fromUserId === userId)

export const groupInvites = (db: Db, userId: Id): Space[] => db.spaces.filter((space) => space.invitedIds.includes(userId))

/** Join requests waiting on this user, as the group's owner. */
export function joinRequests(db: Db, ownerId: Id): Array<{ space: Space; userId: Id }> {
  return db.spaces
    .filter((space) => space.ownerId === ownerId)
    .flatMap((space) => space.requestedIds.map((userId) => ({ space, userId })))
}

/** Things waiting on this user: drives the badge on the Connections tab. */
export function inboxCount(db: Db, userId: Id): number {
  return incomingRequests(db, userId).length + groupInvites(db, userId).length + joinRequests(db, userId).length
}

export function spaceTitle(db: Db, space: Space, viewerId: Id): string {
  if (space.kind === 'group') return space.name
  const names = space.memberIds.map((memberId) => (memberId === viewerId ? 'You' : (getProfile(db, memberId)?.name ?? 'Someone')))
  return names.sort((a, b) => Number(b === 'You') - Number(a === 'You')).join(' + ')
}

export const spaceMessages = (db: Db, spaceId: Id): Message[] =>
  db.messages.filter((message) => message.spaceId === spaceId).sort((a, b) => a.createdAt - b.createdAt)

export function lastActivity(db: Db, space: Space): number {
  const messages = db.messages.filter((message) => message.spaceId === space.id)
  return messages.reduce((latest, message) => Math.max(latest, message.createdAt), space.createdAt)
}

export function spaceMoments(db: Db, spaceId: Id): Moment[] {
  return db.spaceNodes
    .filter((node) => node.spaceId === spaceId)
    .map((node) => getMoment(db, node.momentId))
    .filter((moment): moment is Moment => Boolean(moment))
}

export const planFor = (db: Db, spaceId: Id): Plan | undefined => db.plans.find((plan) => plan.spaceId === spaceId && plan.status !== 'archived')
export const planHistory = (db: Db, spaceId: Id): Plan[] => db.plans.filter((plan) => plan.spaceId === spaceId && plan.status === 'archived').sort((a, b) => b.date.localeCompare(a.date))

export function unreadMessages(db: Db, spaceId: Id, userId: Id): number {
  const read = db.readMarkers.find((marker) => marker.spaceId === spaceId && marker.userId === userId)?.lastReadAt ?? 0
  return db.messages.filter((message) => message.spaceId === spaceId && message.authorId !== userId && !message.system && message.createdAt > read).length
}

export const unreadTotal = (db: Db, userId: Id) => spacesFor(db, userId).reduce((total, space) => total + unreadMessages(db, space.id, userId), 0)

export const stopsFor = (db: Db, planId: Id): PlanStop[] => db.planStops.filter((stop) => stop.planId === planId)

/** A proposed plan is set once every other member has said they are going. */
export function planIsSet(plan: Plan, space: Space): boolean {
  return plan.status === 'proposed' && space.memberIds.length > 1 && space.memberIds.every((memberId) => plan.rsvps[memberId] === 'going')
}

/** Who one of your moments has been linked with, across your shared spaces. */
export function linkedWith(db: Db, momentId: Id, meId: Id): string | null {
  const names = new Set<string>()
  for (const item of db.spaceLinks) {
    if (item.a !== momentId && item.b !== momentId) continue
    const other = getMoment(db, item.a === momentId ? item.b : item.a)
    if (other && other.ownerId !== meId) names.add(getProfile(db, other.ownerId)?.name ?? 'someone')
  }
  return names.size > 0 ? `Linked with ${[...names].join(', ')}` : null
}

/**
 * A plan that is out for answers (or cancelled) is read-only. Editing it would quietly clear
 * everyone's answers, so changes start with an explicit "Suggest a change" / "Edit the plan".
 */
export function planIsLocked(plan: Plan): boolean {
  return plan.status !== 'draft'
}

/** Moments a member could bring into a space: their own posts and saves that are not already in it. */
export function addableMoments(db: Db, space: Space, userId: Id): Moment[] {
  const inSpace = new Set(db.spaceNodes.filter((node) => node.spaceId === space.id).map((node) => node.momentId))
  const pool = [...momentsBy(db, userId), ...savedMoments(db, userId)]
  const seen = new Set<Id>()
  return pool.filter((moment) => {
    if (inSpace.has(moment.id) || seen.has(moment.id)) return false
    seen.add(moment.id)
    return true
  })
}
