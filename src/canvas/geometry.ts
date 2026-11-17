export interface Point {
  x: number
  y: number
}

const TOP = -Math.PI / 2

/** `count` points evenly spaced on a circle (or ellipse), starting at the top. */
export function ring(center: Point, radiusX: number, count: number, startAngle = TOP, radiusY = radiusX): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = startAngle + (index / Math.max(1, count)) * Math.PI * 2
    return { x: Math.round(center.x + Math.cos(angle) * radiusX), y: Math.round(center.y + Math.sin(angle) * radiusY) }
  })
}

/** `count` points spread across an arc that faces `direction` (radians). */
export function fan(center: Point, radius: number, count: number, direction: number, spread: number): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const offset = count === 1 ? 0 : (index / (count - 1) - 0.5) * spread
    const angle = direction + offset
    return { x: Math.round(center.x + Math.cos(angle) * radius), y: Math.round(center.y + Math.sin(angle) * radius) }
  })
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function angleOf(from: Point, to: Point): number {
  return Math.atan2(to.y - from.y, to.x - from.x)
}

export function midpoint(a: Point, b: Point): Point {
  return { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) }
}

/** The candidate closest to `point`, if any lies within `radius`. */
export function nearest<T extends { id: string; position: Point }>(point: Point, candidates: readonly T[], radius: number): T | null {
  let best: T | null = null
  let bestDistance = radius
  for (const candidate of candidates) {
    const gap = distance(point, candidate.position)
    if (gap <= bestDistance) {
      best = candidate
      bestDistance = gap
    }
  }
  return best
}

/** Fill rings from the inside out: the first items sit closest to the centre. */
export function concentric(center: Point, count: number, rings: ReadonlyArray<{ radiusX: number; radiusY?: number; capacity: number }>): Point[] {
  const points: Point[] = []
  let remaining = count
  rings.forEach((spec, ringIndex) => {
    if (remaining <= 0) return
    const take = ringIndex === rings.length - 1 ? remaining : Math.min(spec.capacity, remaining)
    // Offset alternate rings so nodes do not line up in spokes.
    const start = TOP + (ringIndex % 2 === 0 ? 0 : Math.PI / Math.max(1, take))
    points.push(...ring(center, spec.radiusX, take, start, spec.radiusY ?? spec.radiusX))
    remaining -= take
  })
  return points
}
