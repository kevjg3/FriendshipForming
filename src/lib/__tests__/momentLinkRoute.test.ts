import { describe, expect, it } from 'vitest'
import { boxesOverlap, routeMomentLink, type Box } from '../../canvas/geometry'

it('routes the Books line and its label past the viewer and an unrelated art photo', () => {
  const start = { x: 0, y: -128 }
  const end = { x: 0, y: 240 }
  const obstacles = [{ x: 0, y: 0, radius: 54 }, { x: 0, y: 128, radius: 43 }]
  const [, x, y] = routeMomentLink(start, end, obstacles)
  expect(y).toBe(56)
  for (let i = 0; i <= 100; i++) {
    const t = i / 100
    for (const obstacle of obstacles) {
      expect(Math.hypot(4 * t * (1 - t) * x, start.y + 368 * t - obstacle.y)).toBeGreaterThan(obstacle.radius)
    }
  }
  expect(routeMomentLink(start, end, [])[1]).toBe(0)
})

describe('room for a label on a line', () => {
  const size = { width: 60, height: 26 }
  const overlapsAny = (x: number, y: number, boxes: Box[]) => boxes.some((box) => boxesOverlap({ x, y, ...size }, box))

  it('bends a short line so its label clears the caption under your photo and the other photo', () => {
    // The reported map: "raves" sat under the John Summit caption. Nowhere on the straight line is free.
    const own = { x: 91, y: 91 }
    const theirs = { x: 216, y: 167 }
    const avoid = [{ x: 91, y: 136, width: 104, height: 22 }, { ...own, width: 58, height: 58 }, { ...theirs, width: 74, height: 74 }]
    const [, plainX, plainY] = routeMomentLink(own, theirs, [])
    expect(overlapsAny(plainX, plainY, avoid)).toBe(true)
    const [, x, y, fits] = routeMomentLink(own, theirs, [], { ...size, avoid })
    expect(fits).toBe(true)
    expect(overlapsAny(x, y, avoid)).toBe(false)
  })

  it('keeps the middle of a straight line when it is free, and slides along it past another label', () => {
    const start = { x: 0, y: 0 }
    const end = { x: 0, y: 300 }
    expect(routeMomentLink(start, end, [], { ...size, avoid: [] }).slice(1)).toEqual([0, 150, true])
    const placed = { x: 0, y: 150, ...size }
    const [path, x, y, fits] = routeMomentLink(start, end, [], { ...size, avoid: [placed] })
    expect(path).toBe(routeMomentLink(start, end, [])[0])
    expect(fits).toBe(true)
    expect(overlapsAny(x, y, [placed])).toBe(false)
  })

  it('still avoids photos, and says so when no spot is free', () => {
    const start = { x: 0, y: 0 }
    const end = { x: 0, y: 60 }
    const everywhere = [{ x: 0, y: 30, width: 900, height: 900 }]
    expect(routeMomentLink(start, end, [], { ...size, avoid: everywhere })).toEqual([...routeMomentLink(start, end, []).slice(0, 3), false])
    const photo = { x: 0, y: 150, radius: 40 }
    const [, x, y] = routeMomentLink(start, { x: 0, y: 300 }, [photo], { ...size, avoid: [] })
    expect(Math.hypot(x - photo.x, y - photo.y)).toBeGreaterThanOrEqual(photo.radius)
  })

  it('does not take a long detour just to fit its label', () => {
    const start = { x: 0, y: 0 }
    const end = { x: 0, y: 300 }
    // Free only far out to the side, past the gentle arcs.
    const avoid = [{ x: 0, y: 150, width: 180, height: 900 }]
    expect(routeMomentLink(start, end, [], { ...size, avoid })).toEqual([...routeMomentLink(start, end, []).slice(0, 3), false])
  })

  it('still finds its label a free spot when no arc can avoid every photo', () => {
    const start = { x: 0, y: 0 }
    const end = { x: 0, y: 300 }
    // Too big to go around, so the line has to pass it; only the middle is taken for the label.
    const crowd = [{ x: 0, y: 150, radius: 600 }]
    const avoid = [{ x: 0, y: 150, width: 900, height: 40 }]
    const [path, x, y, fits] = routeMomentLink(start, end, crowd, { ...size, avoid })
    expect(path).toBe(routeMomentLink(start, end, crowd)[0])
    expect(fits).toBe(true)
    expect(overlapsAny(x, y, avoid)).toBe(false)
  })
})
