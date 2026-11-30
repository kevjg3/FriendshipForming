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

/** A rectangle around its centre. */
export interface Box extends Point { width: number; height: number }

export function boxesOverlap(a: Box, b: Box): boolean {
  return Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.y - b.y) * 2 < a.height + b.height
}

/** The size of a line's label, and what it must not cover. */
export interface LabelRoom { width: number; height: number; avoid: Box[] }

const BENDS = [0, 32, -32, 64, -64, 96, -96, 144, -144, 208, -208]
/** Where along a line its label may sit, the middle first. */
const LABEL_SPOTS = [0.5, 0.4, 0.6, 0.3, 0.7]
/** A line only takes a gentle detour for its label's sake; deeper arcs are for getting around photos. */
const MAX_LABEL_BEND = 64

/**
 * Choose the shallowest clear quadratic arc, and with `room`, one whose label also has a free spot.
 * The bend is the sideways offset at its midpoint. Returns the path, where the label goes, and
 * whether it is free there (if not, the arc and its middle are the same as without `room`).
 */
export function routeMomentLink(start: Point, end: Point, obstacles: MapObstacle[], room?: LabelRoom) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy) || 1
  const normal = { x: -dy / length, y: dx / length }
  const steps = Math.max(16, Math.ceil(length / 8))
  const pointAt = (bend: number, t: number): Point => {
    const offset = 4 * t * (1 - t) * bend
    return { x: start.x + t * dx + offset * normal.x, y: start.y + t * dy + offset * normal.y }
  }
  const routed = (bend: number, label: Point, fits: boolean) => {
    const control = { x: (start.x + end.x) / 2 + 2 * bend * normal.x, y: (start.y + end.y) / 2 + 2 * bend * normal.y }
    return [`M ${start.x},${start.y} Q ${control.x},${control.y} ${end.x},${end.y}`, label.x, label.y, fits] as const
  }
  const freeSpot = (bend: number) =>
    room && LABEL_SPOTS.map((t) => pointAt(bend, t)).find((point) => !room.avoid.some((box) => boxesOverlap({ ...point, width: room.width, height: room.height }, box)))
  let bestClearance = -Infinity
  let bestBend = 0
  for (const bend of BENDS) {
    let clearance = Infinity
    for (let i = 0; i <= steps; i++) {
      const point = pointAt(bend, i / steps)
      for (const obstacle of obstacles) {
        clearance = Math.min(clearance, distance(point, obstacle) - obstacle.radius)
      }
    }
    // Once an arc is clear, deeper ones are only tried to find room for the label.
    if (clearance > bestClearance && bestClearance < 0) {
      bestBend = bend
      bestClearance = clearance
    }
    if (clearance < 0) continue
    if (!room || (bend !== bestBend && Math.abs(bend) > MAX_LABEL_BEND)) break
    const spot = freeSpot(bend)
    if (spot) return routed(bend, spot, true)
  }
  // No arc is clear, or none of the clear ones has room: the best arc may still have a free spot.
  const spot = freeSpot(bestBend)
  return routed(bestBend, spot ?? pointAt(bestBend, 0.5), !room || spot !== undefined)
}
