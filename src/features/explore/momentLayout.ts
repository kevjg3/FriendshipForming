import type { Point } from '../../canvas/geometry'

/** Surround the viewer with spaced rows. Offset rows leave room for the two lines below each photo. */
export function momentLayout(count: number, desktop: boolean): Point[] {
  const x = desktop ? 222 : 101
  const y = desktop ? 154 : 87
  const topLeft = { x: -x, y: -y }
  const top = { x: 0, y: desktop ? -y : -150 }
  const topRight = { x, y: -y }
  const left = { x: -x * (desktop ? 1.46 : 1), y: 0 }
  const right = { x: -left.x, y: 0 }
  const bottomLeft = { x: -x, y }
  const bottom = { x: 0, y }
  const bottomRight = { x, y }
  if (count === 0) return []
  if (count === 1) return desktop ? [top] : [{ x, y: -76 }]
  if (count === 2) return desktop ? [{ x: -171, y: 0 }, { x: 171, y: 0 }] : [left, right]
  if (count === 3) return [top, bottomLeft, bottomRight]
  if (count === 4) return [topLeft, topRight, bottomLeft, bottomRight]
  if (count === 5) return [top, left, right, bottomLeft, bottomRight]
  if (count === 6) return [topLeft, top, topRight, bottomLeft, bottom, bottomRight]
  return count === 7 ? [topLeft, top, topRight, left, right, bottomLeft, bottomRight]
    : [topLeft, top, topRight, left, right, bottomLeft, bottom, bottomRight]
}
