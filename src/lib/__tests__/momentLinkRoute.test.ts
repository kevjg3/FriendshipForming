import { expect, it } from 'vitest'
import { routeMomentLink } from '../../canvas/geometry'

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
