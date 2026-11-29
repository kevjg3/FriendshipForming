import { useMemo } from 'react'
import type { Db, Id, Moment } from '../../data/types'
import { connectVerdict } from '../../lib/rules'
import { overlapScore } from '../../lib/score'
import { canDiscoverMoment, momentsBy } from '../../lib/selectors'

interface MapMatch {
  target: Moment
  ownId: Id
  shared: Id[]
}

/** One entry per actionable post, even if several of your moments could connect to it. */
export function useMapMatches(db: Db, viewerId: Id) {
  return useMemo(() => {
    const matches = new Map<Id, MapMatch>()
    const mine = momentsBy(db, viewerId)
    for (const target of db.moments) {
      if (!canDiscoverMoment(db, viewerId, target)) continue
      let bestScore = -1
      for (const own of mine) {
        const score = overlapScore(own.interestIds, target.interestIds)
        if (score <= bestScore || score === 0) continue
        const verdict = connectVerdict(db, viewerId, own.id, target.id)
        if (!verdict.ok) continue
        bestScore = score
        matches.set(target.id, { target, ownId: own.id, shared: verdict.shared })
      }
    }
    return matches
  }, [db, viewerId])
}

export function matchHref(match: MapMatch) {
  return `/connect/${encodeURIComponent(match.target.id)}?${new URLSearchParams({ with: match.ownId })}`
}
