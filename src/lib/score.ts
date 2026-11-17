import type { Moment, Profile } from '../data/types'
import { getInterest, expand } from './interests'

/** Deeper matches say more about two people than broad ones. */
const LEVEL_WEIGHT = [1, 3, 4] as const
const weightOf = (level: number): number => LEVEL_WEIGHT[Math.min(level, LEVEL_WEIGHT.length - 1)]
const NEIGHBORHOOD_BONUS = 1

export function overlapScore(a: readonly string[], b: readonly string[]): number {
  const expandedB = expand(b)
  let score = 0
  for (const id of expand(a)) {
    if (expandedB.has(id)) score += weightOf(getInterest(id)?.level ?? 0)
  }
  return score
}

export function momentScore(viewer: Profile, moment: Moment): number {
  const local = viewer.neighborhood === moment.neighborhood ? NEIGHBORHOOD_BONUS : 0
  return overlapScore(viewer.interestIds, moment.interestIds) + local
}

export function personScore(viewer: Profile, other: Profile): number {
  const local = viewer.neighborhood === other.neighborhood ? NEIGHBORHOOD_BONUS : 0
  return overlapScore(viewer.interestIds, other.interestIds) + local
}

/** Highest overlap first; newer moments win ties. Returns a new array. */
export function rankMoments(viewer: Profile, moments: readonly Moment[]): Moment[] {
  return [...moments].sort((a, b) => momentScore(viewer, b) - momentScore(viewer, a) || b.createdAt - a.createdAt)
}
