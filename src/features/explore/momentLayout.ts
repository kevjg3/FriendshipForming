import { concentric, distance, fan, ring, type Point } from '../../canvas/geometry'

interface LayoutSpec {
  mineRadius: number
  rings: { radiusX: number; radiusY: number; capacity: number }[]
}

/** Give connected photos neighboring slots before filling the map with discovery results. */
export function momentLayout(mine: string[], others: string[], links: { a: string; b: string }[], spec: LayoutSpec) {
  const center = { x: 0, y: 0 }
  const positions = new Map<string, Point>([['me', center]])
  const ownSlots = mine.length === 2
    ? fan(center, spec.mineRadius, 2, -Math.PI / 2, Math.PI * 0.78)
    : ring(center, spec.mineRadius, mine.length, -Math.PI / 4)
  mine.forEach((id, i) => positions.set(id, ownSlots[i]))

  const anchors = new Map<string, Point[]>()
  for (const { a, b } of links) {
    const own = mine.includes(a) ? a : b
    const other = own === a ? b : a
    if (!mine.includes(own) || !others.includes(other)) continue
    anchors.set(other, [...(anchors.get(other) ?? []), positions.get(own)!])
  }

  // Use the same spaced slots for sparse and full maps. Stop at the first ring with room.
  const slots: Point[] = []
  for (const [i, band] of spec.rings.entries()) {
    if (slots.length >= others.length) break
    slots.push(...ring(center, band.radiusX, band.capacity, -Math.PI / 5 + i * 0.3, band.radiusY))
  }
  const defaults = concentric(center, others.length, spec.rings)
  const ordered = others.map((id, i) => ({ id, targets: anchors.get(id), fallback: defaults[i] }))
    .sort((a, b) => (b.targets?.length ?? 0) - (a.targets?.length ?? 0))
  for (const { id, targets, fallback } of ordered) {
    const score = (slot: Point) => (targets ?? [fallback]).reduce((sum, target) => sum + distance(slot, target), 0)
    const best = slots.reduce((index, slot, i) => score(slot) < score(slots[index]) ? i : index, 0)
    positions.set(id, slots.splice(best, 1)[0])
  }
  return positions
}
