import { useMemo } from 'react'
import type { Db, Id, Moment } from '../../data/types'
import { connectVerdict } from '../../lib/rules'
import { overlapScore } from '../../lib/score'
import { canDiscoverMoment, momentsBy } from '../../lib/selectors'

interface MatchPair {
  ownId: Id
  shared: Id[]
  score: number
}

interface MapMatch {
  target: Moment
  /** Your best post for it, and what the two share: the first of `pairs`. */
  ownId: Id
  shared: Id[]
  /** Every post of yours that could connect to it, the closest fit first. */
  pairs: MatchPair[]
}

/** One entry per actionable post, even if several of your moments could connect to it. */
export function mapMatches(db: Db, viewerId: Id): Map<Id, MapMatch> {
  const matches = new Map<Id, MapMatch>()
  const mine = momentsBy(db, viewerId)
  for (const target of db.moments) {
    if (!canDiscoverMoment(db, viewerId, target)) continue
    const pairs = mine
      .flatMap<MatchPair>((own) => {
        const score = overlapScore(own.interestIds, target.interestIds)
        if (score === 0) return []
        const verdict = connectVerdict(db, viewerId, own.id, target.id)
        return verdict.ok ? [{ ownId: own.id, shared: verdict.shared, score }] : []
      })
      .sort((a, b) => b.score - a.score)
    if (pairs.length > 0) matches.set(target.id, { target, ownId: pairs[0].ownId, shared: pairs[0].shared, pairs })
  }
  return matches
}

export function useMapMatches(db: Db, viewerId: Id): Map<Id, MapMatch> {
  return useMemo(() => mapMatches(db, viewerId), [db, viewerId])
}

export function matchHref(match: MapMatch) {
  return `/connect/${encodeURIComponent(match.target.id)}?${new URLSearchParams({ with: match.ownId })}`
}
