import { expect, it } from 'vitest'
import { distance } from '../../canvas/geometry'
import { momentLayout } from '../../features/explore/momentLayout'

it.each([152, 300])('keeps linked posts on the same branch at ring width %i', (radiusX) => {
  const layout = momentLayout(['art', 'library'], ['bookstore', 'gallery'], [
    { a: 'bookstore', b: 'library' }, { a: 'art', b: 'gallery' },
  ], { mineRadius: 100, rings: [{ radiusX, radiusY: 232, capacity: 9 }] })
  const library = layout.get('library')!
  const art = layout.get('art')!
  for (const [id, own, unrelated] of [['bookstore', library, art], ['gallery', art, library]] as const) {
    const point = layout.get(id)!
    expect(distance(point, own)).toBeLessThan(distance(point, unrelated))
    expect(Math.sign(point.x)).toBe(Math.sign(own.x))
  }
  expect(Math.sign(library.x)).not.toBe(Math.sign(art.x))
})
