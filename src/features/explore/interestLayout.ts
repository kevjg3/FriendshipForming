import { ring, type Point } from '../../canvas/geometry'
import type { Id, Moment } from '../../data/types'
import { expand } from '../../lib/interests'

interface InterestSpot {
  id: Id
  count: number
  size: number
  position: Point
}

interface Overlap {
  a: Id
  b: Id
  count: number
  strength: number
}

const ORIGIN = { x: 0, y: 0 }

/** Repeated tags or several tags under one parent count as one moment. */
export function interestLayout(ids: readonly Id[], moments: readonly Moment[], desktop: boolean) {
  const tagged = [...new Map(moments.map((moment) => [moment.id, expand(moment.interestIds)])).values()]
  const topics = [...ids].sort()
  const seeds = ring(ORIGIN, desktop ? 300 : 140, topics.length, -Math.PI / 2, desktop ? 180 : 220)
  const spots = topics.map<InterestSpot>((id, index) => {
    const count = tagged.filter((tags) => tags.has(id)).length
    const popularity = Math.sqrt(count)
    const size = Math.round((desktop ? 112 : 106) + 64 * popularity / (popularity + 2.5))
    return { id, count, size, position: topics.length === 1 ? { ...ORIGIN } : { ...seeds[index] } }
  })
  const pairs = spots.flatMap((a, index) => spots.slice(index + 1).map((b) => {
    const count = tagged.filter((tags) => tags.has(a.id) && tags.has(b.id)).length
    const strength = count === 0 ? 0 : count / (a.count + b.count - count)
    return { a, b, count, strength, gap: (a.size + b.size) / 2 + 66 }
  }))

  // Related nodes seek a distance based on Jaccard similarity. Unrelated nodes only repel.
  // A weak tether to fixed seeds gives the map a predictable orientation on each viewport.
  for (let step = 0; step < 100; step += 1) {
    for (const { a, b, strength, gap } of pairs) {
      const desired = gap + (desktop ? 265 : 158) * (1 - strength)
      const distance = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y)
      if (strength === 0 && distance >= desired) continue
      separate(a.position, b.position, desired, strength ? 0.16 + 0.22 * strength : 0.11)
    }
    if (spots.length === 1) break
    spots.forEach(({ position }, index) => {
      position.x += (seeds[index].x - position.x) * (desktop ? 0.032 : 0.065)
      position.y += (seeds[index].y - position.y) * 0.024
    })
  }
  // Association is a preference. Circle and label clearance take priority.
  for (let pass = 0; pass < 24; pass += 1) {
    for (const { a, b, gap } of pairs) {
      if (Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y) < gap) {
        separate(a.position, b.position, gap, 1)
      }
    }
  }

  const overlaps = pairs.filter(({ count }) => count > 0)
    .map<Overlap>(({ a, b, count, strength }) => ({ a: a.id, b: b.id, count, strength }))
    .sort((a, b) => b.strength - a.strength || b.count - a.count)
  // On dense maps, show each interest's strongest overlaps. The combination controls
  // can still query every pair, including pairs with no results.
  const visible = overlaps.length <= spots.length + 2
    ? overlaps
    : [...new Set(topics.flatMap((id) => overlaps.filter(({ a, b }) => a === id || b === id).slice(0, 2)))]
      .sort((a, b) => b.strength - a.strength || b.count - a.count)
  return { spots: new Map(spots.map((spot) => [spot.id, spot])), overlaps: visible }
}

function separate(a: Point, b: Point, desired: number, amount: number) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const distance = Math.hypot(dx, dy)
  const offset = (desired - distance) * amount / 2
  const x = distance ? offset * dx / distance : offset
  const y = distance ? offset * dy / distance : 0
  a.x -= x
  a.y -= y
  b.x += x
  b.y += y
}
