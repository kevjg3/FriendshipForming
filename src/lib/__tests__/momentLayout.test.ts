import { expect, it } from 'vitest'
import { boxesOverlap } from '../../canvas/geometry'
import { momentLayout } from '../../features/explore/momentLayout'

it.each([true, false])('leaves room for photos, captions, and the center anchor (desktop = %s)', (desktop) => {
  const width = desktop ? 146 : 106
  const photo = desktop ? 94 : 76
  const me = desktop ? 82 : 65
  for (let count = 0; count <= (desktop ? 8 : 4); count += 1) {
    const positions = momentLayout(count, desktop)
    expect(positions).toHaveLength(count)
    const boxes = [
      { x: 0, y: 0, width: me, height: me },
      ...positions.flatMap(({ x, y }) => [
        { x, y, width: photo, height: photo },
        { x, y: y + photo / 2 + 25, width, height: 40 },
      ]),
    ]
    expect(boxes.some((box, i) => boxes.slice(i + 1).some((other) => boxesOverlap(box, other)))).toBe(false)
  }
})
