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

export interface MapObstacle extends Point { radius: number }

/** Choose the shallowest clear quadratic arc. The bend is the sideways offset at its midpoint. */
export function routeMomentLink(start: Point, end: Point, obstacles: MapObstacle[]) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy) || 1
  const normal = { x: -dy / length, y: dx / length }
  const steps = Math.max(16, Math.ceil(length / 8))
  let bestClearance = -Infinity
  let bestBend = 0
  for (const bend of [0, 32, -32, 64, -64, 96, -96, 144, -144, 208, -208]) {
    let clearance = Infinity
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const offset = 4 * t * (1 - t) * bend
      const point = { x: start.x + t * dx + offset * normal.x, y: start.y + t * dy + offset * normal.y }
      for (const obstacle of obstacles) {
        clearance = Math.min(clearance, distance(point, obstacle) - obstacle.radius)
      }
    }
    if (clearance > bestClearance) {
      bestBend = bend
      bestClearance = clearance
    }
    if (clearance >= 0) break
  }
  const midX = (start.x + end.x) / 2
  const midY = (start.y + end.y) / 2
  const x = normal.x * bestBend
  const y = normal.y * bestBend
  const path = `M ${start.x},${start.y} Q ${midX + 2 * x},${midY + 2 * y} ${end.x},${end.y}`
  return [path, midX + x, midY + y] as const
}
