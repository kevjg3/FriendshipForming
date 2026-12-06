import type { Point } from '../../canvas/geometry'
import type { Db, Id, Moment } from '../../data/types'
import { getInterest, rootOf, sharedInterests } from '../../lib/interests'
import { overlapScore } from '../../lib/score'
import { isBlocked } from '../../lib/selectors'

export const DISCOVERY_CENTER = { x: 0, y: 0 }

interface Placement {
  id: Id
  band: number
  cluster: string
  secondaryClusters?: readonly string[]
  parent?: Id
  score?: number
  relevance?: number
  miles?: number
}

interface LayoutNode extends Point {
  id: Id
  band: number
  cluster: string
  fixed?: boolean
  home: Point
  community: Point
  radius: number
  halfWidth: number
  top: number
  bottom: number
}

interface Spring {
  a: LayoutNode
  b: LayoutNode
  length: number
  pull: number
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const REPULSION_RANGE = 1.4

export function discoverySpacing(diameter: number, wide: boolean) {
  return { unit: (diameter + 28) * (wide ? 1.57 : 1.32), horizontalScale: wide ? 1.18 : 1.04 }
}

function seedOffset(id: Id) {
  let hash = 2166136261
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32 - 0.5
}

/** Spread the photo and its labels together. Nearby buckets keep each sweep local. */
function separate(nodes: readonly LayoutNode[], cellSize: number, repulsion = 0) {
  const cells = new Map<string, LayoutNode[]>()
  let overlapping = false
  for (const node of nodes) {
    const column = Math.floor(node.x / cellSize)
    const row = Math.floor(node.y / cellSize)
    for (let x = column - 1; x <= column + 1; x++) {
      for (let y = row - 1; y <= row + 1; y++) {
        for (const other of cells.get(x + ',' + y) ?? []) {
          if (node.fixed && other.fixed) continue
          const dx = node.x - other.x || 0.001
          const dy = node.y - other.y
          const width = node.halfWidth + other.halfWidth
          const height = dy >= 0 ? other.bottom + node.top : node.bottom + other.top
          const gap = Math.max(Math.abs(dx) / width, Math.abs(dy) / height)
          const overlap = Math.max(0, 1 - gap)
          const pressure = repulsion * Math.max(0, REPULSION_RANGE - gap)
          if (overlap + pressure === 0) continue
          overlapping ||= overlap > 0
          const shift = (overlap + pressure) / gap
          const share = other.fixed ? 0 : node.fixed ? 1 : node.band > other.band + 0.5 ? 0.28 : 0.5
          other.x -= dx * shift * share
          other.y -= dy * shift * share
          node.x += dx * shift * (1 - share)
          node.y += dy * shift * (1 - share)
        }
      }
    }
    const key = Math.floor(node.x / cellSize) + ',' + Math.floor(node.y / cellSize)
    const cell = cells.get(key)
    if (cell) cell.push(node)
    else cells.set(key, [node])
  }
  return overlapping
}

/** Settle once from deterministic seeds. Explore pins the viewer, while a shared map can pin user placements. */
export function discoveryPositions(
  items: readonly (Placement & { diameter: number })[], anchor: { id?: Id; diameter: number }, labelWidth: number,
  { wide = false, links = [], pinned }: {
    wide?: boolean
    links?: readonly { a: Id; b: Id; length?: number; pull?: number }[]
    pinned?: ReadonlyMap<Id, Point>
  } = {},
) {
  const { unit, horizontalScale } = discoverySpacing(anchor.diameter, wide)
  const padding = wide ? 24 : 18
  const viewer: LayoutNode | undefined = anchor.id === undefined ? undefined : {
    ...DISCOVERY_CENTER, id: anchor.id, band: 0, cluster: '', fixed: true, home: DISCOVERY_CENTER, community: DISCOVERY_CENTER, radius: 0,
    halfWidth: anchor.diameter / 2 + padding, top: anchor.diameter / 2 + padding, bottom: anchor.diameter / 2 + padding + 24,
  }
  const nodes = new Map<Id, LayoutNode>()
  if (viewer) nodes.set(viewer.id, viewer)
  const communityAngles = new Map<string, number>()
  const children = new Map<Id, number>()
  const springs: Spring[] = []
  const parents = new Map<Id, Id>()
  const ordered = [...items].sort((a, b) => a.band - b.band)
  const tierOffset = Math.max(0, (ordered[0]?.band ?? 0) - 1.85)
  for (const { id, cluster } of ordered) {
    const key = cluster || id
    if (!communityAngles.has(key)) communityAngles.set(key, -2.45 + communityAngles.size * GOLDEN_ANGLE + seedOffset(key) * 0.37)
  }
  for (const { id, band, cluster, secondaryClusters = [], parent, score = 3, relevance = 0, miles, diameter } of ordered) {
    const key = cluster || id
    const parentNode = parent ? nodes.get(parent) : undefined
    const jitter = seedOffset(id)
    // Geography and affinity influence distance within the social or discovery tier. Missing areas are neutral.
    const proximity = miles === undefined ? 0 : 0.12 * (Math.min(miles, 4) - 2)
    const interest = 0.016 * Math.min(relevance, 12)
    const radius = unit * (0.25 + (band - tierOffset) * 0.72 + proximity - interest + jitter * 0.32 + seedOffset(key) * 0.24)
    const baseAngle = communityAngles.get(key)!
    let bridge = 0
    for (const other of secondaryClusters) {
      const angle = communityAngles.get(other)
      if (angle === undefined) continue
      const gap = Math.atan2(Math.sin(angle - baseAngle), Math.cos(angle - baseAngle))
      // Nearby topics have a shared boundary where a multi-interest moment can sit.
      if (Math.abs(gap) < 2.35 && (!bridge || Math.abs(gap) < Math.abs(bridge))) bridge = gap
    }
    const angle = baseAngle + 0.43 * bridge
    const community = { x: horizontalScale * radius * Math.cos(angle), y: radius * Math.sin(angle) }
    const startAngle = angle + jitter * 0.88
    let home = { x: horizontalScale * radius * Math.cos(startAngle), y: radius * Math.sin(startAngle) }
    const crossCommunity = Boolean(parentNode && parentNode.cluster !== key)
    if (parentNode && !crossCommunity && !bridge) {
      const sibling = children.get(parentNode.id) ?? 0
      children.set(parentNode.id, sibling + 1)
      const bend = (band > parentNode.band + 0.45 ? 0.52 : 1.02) + 0.21 * Math.sqrt(sibling)
      const heading = startAngle + (sibling % 2 === 0 ? -bend : bend)
      const branch = {
        x: parentNode.x + horizontalScale * unit * Math.cos(heading),
        y: parentNode.y + unit * Math.sin(heading),
      }
      home = { x: (home.x + branch.x) / 2, y: (home.y + branch.y) / 2 }
    }
    const fixed = pinned?.get(id)
    const node: LayoutNode = {
      ...(fixed ?? home), id, band, cluster: key, fixed: Boolean(fixed), home, community, radius, halfWidth: Math.max(diameter, labelWidth) / 2 + padding,
      top: diameter / 2 + padding, bottom: diameter / 2 + padding + 51,
    }
    nodes.set(id, node)
    const source = parentNode ?? (band <= 2 ? viewer : undefined)
    if (source) {
      const squeeze = Math.min(0.34, Math.log2(1 + score) * 0.09)
      const length = source === viewer ? radius * (1.07 - squeeze) : unit * ((crossCommunity ? 1.8 : 1.3) - squeeze)
      springs.push({ a: source, b: node, length, pull: crossCommunity ? 0.048 : 0.15 })
      parents.set(id, source.id)
    }
  }
  for (const { a, b, length = unit * 1.38, pull = 0.045 } of links) {
    const source = nodes.get(a), target = nodes.get(b)
    if (source && target && parents.get(a) !== b && parents.get(b) !== a) {
      springs.push({ a: source, b: target, length, pull })
    }
  }

  const all = [...nodes.values()]
  const movable = all.filter(({ fixed }) => !fixed)
  const cellSize = REPULSION_RANGE * all.reduce((size, node) => Math.max(size, node.halfWidth * 2, node.top + node.bottom), 1)
  for (let tick = 0; tick < 72; tick++) {
    for (const node of movable) {
      const radius = Math.hypot(node.x / horizontalScale, node.y) || 1
      const radialPull = (node.radius / radius - 1) * (node.band <= 2 ? 0.092 : 0.05)
      node.x += (node.home.x - node.x) * 0.024 + (node.community.x - node.x) * 0.068 + node.x * radialPull
      node.y += (node.home.y - node.y) * 0.024 + (node.community.y - node.y) * 0.068 + node.y * radialPull
    }
    for (const { a, b, length, pull } of springs) {
      if (a.fixed && b.fixed) continue
      const dx = b.x - a.x, dy = b.y - a.y
      const shift = (1 - length / (Math.hypot(dx / horizontalScale, dy) || 1)) * pull
      const share = a.fixed ? 0 : b.fixed ? 1 : a.band + 0.5 < b.band ? 0.23 : 0.5
      a.x += dx * shift * share
      a.y += dy * shift * share
      b.x -= dx * shift * (1 - share)
      b.y -= dy * shift * (1 - share)
    }
    separate(all, cellSize, 0.18)
  }
  // Give labels the last pass once the relationship forces have settled.
  for (let tick = 0; tick < 24; tick++) {
    if (!separate(all, cellSize)) break
  }
  return new Map(all.map(({ id, x, y }) => [id, { x, y }]))
}

/** Two shared broad interests or one shared subtopic are needed to draw a discovery edge. */
export function discoveryAffinity(a: readonly Id[], b: readonly Id[]) {
  const shared = sharedInterests(a, b)
  const score = shared.reduce((total, id) => total + 2 * (getInterest(id)?.level ?? 0) + 1, 0)
  return { shared, score }
}

interface Discovery extends Omit<Placement, 'cluster' | 'secondaryClusters'> {
  moment: Moment
  shared: Id[]
  score: number
  suggested: boolean
  outside?: boolean
}

/** The strongest meaningful link places each discovery; weak matches can rank without drawing an edge. */
export function momentDiscoveries(moments: readonly Moment[], interests: readonly Id[], own: readonly Moment[], matches: ReadonlySet<Id>, connections: ReadonlySet<Id> = new Set()) {
  const anchorTags = [...interests, ...own.flatMap((moment) => moment.interestIds)]
  const ranked = moments.map((moment, index) => ({
    moment, index, ...discoveryAffinity(moment.interestIds, anchorTags),
    relevance: Math.max(overlapScore(moment.interestIds, interests), ...own.map((post) => overlapScore(moment.interestIds, post.interestIds))),
  })).sort((a, b) => Number(connections.has(b.moment.id)) - Number(connections.has(a.moment.id)) ||
    Number(matches.has(b.moment.id)) - Number(matches.has(a.moment.id)) ||
    b.score - a.score || b.relevance - a.relevance || a.index - b.index)
  const strongest = (moment: Moment, parents: readonly Discovery[]) => {
    let best: { parent: Discovery; shared: Id[]; score: number } | undefined
    for (const parent of parents) {
      const match = discoveryAffinity(moment.interestIds, parent.moment.interestIds)
      if (match.score >= 2 && (!best || match.score > best.score)) best = { parent, ...match }
    }
    return best
  }
  const direct: Discovery[] = []
  for (const { moment, shared, score, relevance } of ranked) {
    const connected = connections.has(moment.id)
    if (!connected && !matches.has(moment.id) && score < 2) continue
    const near = connected ? undefined : strongest(moment, direct)
    const branch = near && near.score >= Math.max(3, score) ? near : undefined
    direct.push({ id: moment.id, moment, band: 1.5, parent: branch?.parent.id,
      shared: branch?.shared ?? shared, score: branch?.score ?? score, suggested: Boolean(branch) || score >= 2, relevance })
  }
  const directIds = new Set(direct.map(({ id }) => id))
  const remaining = new Map(ranked.filter(({ moment }) => !directIds.has(moment.id)).map((item) => [item.moment.id, item]))
  const discoveries: Discovery[] = []
  const followInterests = (roots: Discovery[], outside = false) => {
    let frontier = roots
    while (frontier.length) {
      discoveries.push(...frontier)
      const next: Discovery[] = []
      for (const { moment, relevance } of remaining.values()) {
        const match = strongest(moment, frontier)
        if (!match) continue
        const { parent, shared, score } = match
        const band = outside ? Math.min(parent.band + 0.28, 4.8) : parent.band < 2 ? 2.65 : Math.min(parent.band + 0.65, 4.55)
        next.push({ id: moment.id, moment, band, parent: parent.id, shared, score, suggested: true, outside, relevance })
        remaining.delete(moment.id)
      }
      frontier = next
    }
  }
  followInterests(direct)
  while (remaining.size) {
    const { moment, relevance } = remaining.values().next().value!
    remaining.delete(moment.id)
    followInterests([{ id: moment.id, moment, band: 3.85, shared: [], score: 0, suggested: false, outside: true, relevance }], true)
  }
  return discoveries.map((item) => {
    const specificFirst = [...item.moment.interestIds].sort((a, b) => (getInterest(b)?.level ?? 0) - (getInterest(a)?.level ?? 0))
    const [topic = '', ...otherTopics] = new Set(specificFirst.flatMap((interest) => rootOf(interest) ?? []))
    const communityFor = (root: string) => root && item.outside ? `wider:${root}` : root
    return { ...item, topic, cluster: communityFor(topic), secondaryClusters: otherTopics.map(communityFor) }
  })
}

/** Traverse only accepted pair spaces already visible to this viewer. Group membership is not an edge. */
export function socialPaths(db: Db, viewer: Id, allowed: ReadonlySet<Id>) {
  const pairs = db.spaces.flatMap(({ id, kind, memberIds }) => {
    const [a, b] = memberIds
    return kind === 'pair' && a && b && a !== b && memberIds.length === 2 &&
      (a === viewer || allowed.has(a)) && (b === viewer || allowed.has(b)) && !isBlocked(db, a, b) ? [{ id, a, b }] : []
  })
  const neighbours = new Map<Id, Set<Id>>()
  for (const { a, b } of pairs) {
    if (!neighbours.has(a)) neighbours.set(a, new Set())
    if (!neighbours.has(b)) neighbours.set(b, new Set())
    neighbours.get(a)!.add(b)
    neighbours.get(b)!.add(a)
  }
  const paths = new Map<Id, Id[]>([[viewer, [viewer]]])
  const queue: Id[] = [viewer]
  for (const id of queue) {
    for (const next of neighbours.get(id) ?? []) {
      if (paths.has(next)) continue
      paths.set(next, [...paths.get(id)!, next])
      queue.push(next)
    }
  }
  const islands = new Map<Id, { root: Id; depth: number; parent?: Id }>()
  for (const root of allowed) {
    if (paths.has(root) || islands.has(root) || !neighbours.get(root)?.size) continue
    islands.set(root, { root, depth: 0 })
    const pending = [root]
    for (const id of pending) {
      const depth = islands.get(id)!.depth + 1
      for (const next of neighbours.get(id) ?? []) {
        if (paths.has(next) || islands.has(next)) continue
        islands.set(next, { root, depth, parent: id })
        pending.push(next)
      }
    }
  }
  return { pairs, neighbours, paths, islands }
}
