import { useMemo } from 'react'
import type { Db, Id, Moment, Profile } from '../../data/types'
import { expand } from '../../lib/interests'
import { connectVerdict } from '../../lib/rules'
import { overlapScore } from '../../lib/score'
import { canDiscoverMoment, discoverMoments, momentsBy } from '../../lib/selectors'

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

/** The best eligible reply and all other eligible pairs for one moment. */
export function matchMoment(db: Db, viewerId: Id, target: Moment, mine: readonly Moment[] = momentsBy(db, viewerId)): MapMatch | undefined {
  if (!canDiscoverMoment(db, viewerId, target)) return
  const pairs = mine.flatMap<MatchPair>((own) => {
    const score = overlapScore(own.interestIds, target.interestIds)
    if (score === 0) return []
    const verdict = connectVerdict(db, viewerId, own.id, target.id)
    return verdict.ok ? [{ ownId: own.id, shared: verdict.shared, score }] : []
  }).sort((a, b) => b.score - a.score)
  const best = pairs[0]
  if (best) return { target, ownId: best.ownId, shared: best.shared, pairs }
}

/** One entry per actionable post, even if several of your moments could connect to it. */
export function mapMatches(db: Db, viewerId: Id): Map<Id, MapMatch> {
  const matches = new Map<Id, MapMatch>()
  const mine = momentsBy(db, viewerId)
  for (const target of db.moments) {
    const match = matchMoment(db, viewerId, target, mine)
    if (match) matches.set(target.id, match)
  }
  return matches
}

export function useMapMatches(db: Db, viewerId: Id): Map<Id, MapMatch> {
  return useMemo(() => mapMatches(db, viewerId), [db, viewerId])
}

export function useMapResults(db: Db, viewer: Profile, interests: readonly Id[]) {
  return useMemo(() => {
    const moments = discoverMoments(db, viewer, interests)
    const people = new Map<Id, Moment[]>()
    for (const moment of moments) {
      const posts = people.get(moment.ownerId)
      if (posts) posts.push(moment)
      else people.set(moment.ownerId, [moment])
    }
    return { moments, people }
  }, [db, viewer, interests])
}

export interface Contribution {
  moment: Moment
  targets: Id[]
  shared: Id[]
  criteria: Id[]
}

/** Group the same eligible pairs the connection composer uses, in order of search relevance. */
export function momentContributions(
  own: readonly Moment[], results: readonly Moment[], matches: ReadonlyMap<Id, MapMatch>, selected: readonly Id[],
): Contribution[] {
  const byId = new Map(own.map((moment) => [moment.id, moment]))
  const grouped = new Map<Id, Contribution>()
  for (const target of results) {
    for (const pair of matches.get(target.id)?.pairs ?? []) {
      const moment = byId.get(pair.ownId)
      if (!moment) continue
      const found = grouped.get(moment.id)
      if (found) {
        found.targets.push(target.id)
        found.shared = [...new Set([...found.shared, ...pair.shared])]
      } else {
        const tags = expand(moment.interestIds)
        grouped.set(moment.id, { moment, targets: [target.id], shared: pair.shared, criteria: selected.filter((id) => tags.has(id)) })
      }
    }
  }
  return [...grouped.values()].sort((a, b) => b.criteria.length - a.criteria.length || b.targets.length - a.targets.length || b.moment.createdAt - a.moment.createdAt)
}

export function connectionPreviewHref(targetId: Id, ownId: Id) {
  return `/connect/${encodeURIComponent(targetId)}?${new URLSearchParams({ with: ownId })}`
}

export function matchHref(match: MapMatch) {
  return connectionPreviewHref(match.target.id, match.ownId)
}
