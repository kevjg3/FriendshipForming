import type { Db, Id } from '../data/types'
import { sharedInterests } from './interests'
import { getMoment, getProfile, isBlocked, pairSpace, pendingBetween } from './selectors'

export type ConnectVerdict =
  | { ok: true; shared: Id[]; mode: 'request' | 'direct'; spaceId: Id | null }
  | { ok: false; reason: string }

/** Centre-to-centre distance (px in canvas space) at which a dragged node counts as dropped on a target. */
export const SNAP_RADIUS = 96

/**
 * Can `meId` connect their moment to someone else's? One rule set for the drag gesture, the list
 * fallback and the buttons, so every path gives the same answer and the same reason.
 */
export function connectVerdict(db: Db, meId: Id, myMomentId: Id, targetMomentId: Id): ConnectVerdict {
  const mine = getMoment(db, myMomentId)
  const target = getMoment(db, targetMomentId)
  if (!mine || !target) return { ok: false, reason: 'That moment is no longer available.' }
  if (mine.id === target.id) return { ok: false, reason: 'That is the same moment.' }
  if (mine.ownerId !== meId) return { ok: false, reason: 'Drag one of your own moments to connect.' }
  if (target.ownerId === meId) return { ok: false, reason: "Pick someone else's moment to connect with." }
  if (isBlocked(db, meId, target.ownerId)) return { ok: false, reason: 'This connection is unavailable while either person has blocked the other.' }

  const ownerName = getProfile(db, target.ownerId)?.name ?? 'them'
  const space = pairSpace(db, meId, target.ownerId)
  const alreadyLinked =
    space !== undefined &&
    db.spaceLinks.some((link) => link.spaceId === space.id && [link.a, link.b].includes(mine.id) && [link.a, link.b].includes(target.id))
  if (alreadyLinked) return { ok: false, reason: 'You have already connected these two moments.' }
  if (!space && pendingBetween(db, meId, target.ownerId)) {
    return { ok: false, reason: `You already have a request waiting with ${ownerName}.` }
  }

  const shared = sharedInterests(mine.interestIds, target.interestIds)
  if (shared.length === 0) {
    return { ok: false, reason: 'These two moments do not share an interest yet. Try another one of yours.' }
  }
  return { ok: true, shared, mode: space ? 'direct' : 'request', spaceId: space?.id ?? null }
}

export const MAX_MAP_INTERESTS = 3
export type MergeVerdict = { ok: true; interests: Id[] } | { ok: false; reason: string }

/** The drag and selection controls both append a distinct criterion to the current search. */
export function mergeVerdict(selected: readonly Id[], interest: Id): MergeVerdict {
  if (selected.includes(interest)) return { ok: false, reason: 'That interest is already selected.' }
  if (selected.length >= MAX_MAP_INTERESTS) return { ok: false, reason: 'Remove an interest before adding another.' }
  return { ok: true, interests: [...selected, interest] }
}
