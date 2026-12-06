import type { Id, Moment, SpaceLink, SpaceNode } from '../../data/types'
import { isDefaultSpacePosition } from '../../lib/actions'
import { rootsOf } from '../../lib/interests'
import { discoveryAffinity, discoveryPositions } from '../explore/discoveryLayout'

export type PlacedMoment = SpaceNode & { moment: Moment }
export const SHARED_LABEL_WIDTH = 126
const PHOTO_SIZE = 88

interface InterestLink {
  id: string
  a: Id
  b: Id
  shared: Id[]
  score: number
}

const endpoints = (a: Id, b: Id) => JSON.stringify(a < b ? [a, b] : [b, a])

/** Lay out both people's photos on the same terms, using the saved positions for manual moves. */
export function sharedLayout(placed: readonly PlacedMoment[], links: readonly SpaceLink[]) {
  const moments = [...placed].sort((a, b) => a.momentId.localeCompare(b.momentId))
  const ids = new Set(moments.map(({ momentId }) => momentId))
  const intentional = links.filter(({ a, b }) => ids.has(a) && ids.has(b)).sort((a, b) => a.id.localeCompare(b.id))
  const pairs = new Set(intentional.map(({ a, b }) => endpoints(a, b)))
  const neighbors = new Map<Id, Set<Id>>(moments.map(({ momentId }) => [momentId, new Set()]))
  const linkedTopics = new Map<Id, Id[]>(moments.map(({ momentId }) => [momentId, []]))
  for (const { a, b, reasonIds } of intentional) {
    neighbors.get(a)!.add(b)
    neighbors.get(b)!.add(a)
    const topics = rootsOf(reasonIds)
    linkedTopics.get(a)!.push(...topics)
    linkedTopics.get(b)!.push(...topics)
  }

  const topics = new Map<Id, Id>()
  const placements = moments.map(({ moment, momentId }) => {
    const interests = rootsOf(moment.interestIds)
    const cluster = linkedTopics.get(momentId)?.find((id) => interests.includes(id)) ?? interests[0] ?? ''
    topics.set(momentId, cluster)
    return { id: momentId, cluster, secondaryClusters: interests.filter((id) => id !== cluster), band: 2, diameter: PHOTO_SIZE }
  })

  const suggestions: InterestLink[] = []
  for (const [index, { moment: a }] of moments.entries()) {
    for (const { moment: b } of moments.slice(index + 1)) {
      const pair = endpoints(a.id, b.id)
      if (pairs.has(pair)) continue
      const affinity = discoveryAffinity(a.interestIds, b.interestIds)
      if (affinity.score >= 2) suggestions.push({ id: `space-interest-${pair}`, a: a.id, b: b.id, ...affinity })
    }
  }
  suggestions.sort((a, b) => b.score - a.score)

  const degree = new Map<Id, number>()
  const featured = suggestions.filter(({ a, b }) => {
    const from = degree.get(a) ?? 0
    const to = degree.get(b) ?? 0
    if (from >= 2 || to >= 2) return false
    degree.set(a, from + 1)
    degree.set(b, to + 1)
    return true
  })

  const pinned = new Map(moments.filter((node) => !isDefaultSpacePosition(node)).map(({ momentId, x, y }) => [momentId, { x, y }]))
  const positions = discoveryPositions(placements, { diameter: PHOTO_SIZE }, SHARED_LABEL_WIDTH, {
    wide: true,
    pinned,
    links: [
      ...intentional.map(({ a, b }) => ({ a, b, length: 146, pull: 0.26 })),
      ...featured.map(({ a, b }) => ({ a, b, length: 200, pull: 0.065 })),
    ],
  })
  return { positions, topics, intentional, neighbors, suggestions, featured }
}
