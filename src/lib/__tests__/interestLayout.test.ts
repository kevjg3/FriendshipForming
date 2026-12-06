import { expect, it } from 'vitest'
import { distance } from '../../canvas/geometry'
import { buildSeed } from '../../data/seed'
import { interestLayout } from '../../features/explore/interestLayout'

const [sample] = buildSeed(1).moments
const post = (id: string, ...interestIds: string[]) => ({ ...sample, id, interestIds })

it('counts distinct posts once and bounds circle sizes for rare and very popular interests', () => {
  const both = post('both', 'books', 'indie-bookstores', 'coffee')
  const books = Array.from({ length: 1000 }, (_, i) => post(`book-${i}`, 'books'))
  const { spots, overlaps } = interestLayout(['books', 'coffee', 'art'], [...books, both, both], true)
  expect(spots.get('books')).toMatchObject({ count: 1001 })
  expect(spots.get('coffee')).toMatchObject({ count: 1 })
  expect(spots.get('art')).toMatchObject({ count: 0, size: 112 })
  expect(spots.get('books')!.size).toBeGreaterThan(spots.get('coffee')!.size)
  expect(spots.get('books')!.size).toBeLessThan(176)
  expect(overlaps).toEqual([{ a: 'books', b: 'coffee', count: 1, strength: 1 / 1001 }])
})

it.each([true, false])('keeps closer relationships near each other and leaves circle clearance (desktop = %s)', (desktop) => {
  const ids = ['art', 'books', 'coffee', 'music']
  const posts = [
    ...Array.from({ length: 25 }, (_, i) => post(`art-${i}`, 'art')),
    ...Array.from({ length: 10 }, (_, i) => post(`music-${i}`, 'music')),
    ...Array.from({ length: 6 }, (_, i) => post(`weak-${i}`, 'art', 'music')),
    post('strong', 'books', 'coffee'),
  ]
  const { spots, overlaps } = interestLayout(ids, posts, desktop)
  const [strong, weak] = overlaps
  expect(strong.count).toBeLessThan(weak.count)
  const separation = (a: string, b: string) => distance(spots.get(a)!.position, spots.get(b)!.position)
  expect(separation(strong.a, strong.b)).toBeLessThan(separation(weak.a, weak.b))
  for (const a of spots.values()) {
    for (const b of spots.values()) {
      if (a.id !== b.id) expect(separation(a.id, b.id)).toBeGreaterThan((a.size + b.size) / 2 + 60)
    }
  }
  expect(interestLayout([...ids].reverse(), [...posts].reverse(), desktop)).toEqual({ spots, overlaps })
})
