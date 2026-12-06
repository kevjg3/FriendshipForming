import { expect, it } from 'vitest'
import { link } from '../../canvas/edges'
import type { CanvasNode } from '../../canvas/nodes'
import { placeOverlapLabels } from '../../features/explore/overlapLabels'

const circle = (id: string, y: number, size = 110): CanvasNode =>
  ({ id, type: 'interest', position: { x: 0, y }, width: size, height: size, data: { count: 2 } })
const ends = [circle('books', 0), circle('food', 400)]
const overlap = (id: string) => link(id, 'books', 'food', { kind: 'overlap', label: '2' })

it('gives each overlap its exact count and keeps it clear of previous labels', () => {
  const [first, second] = placeOverlapLabels([overlap('first'), overlap('second')], ends, 1)
  expect(first.data).toMatchObject({ label: '2', room: { avoid: expect.any(Array) } })
  expect(second.data?.room?.avoid.length).toBe((first.data?.room?.avoid.length ?? 0) + 1)
})

it('drops the overlap when its count would cover another interest', () => {
  expect(placeOverlapLabels([overlap('overlap')], [...ends, circle('crowd', 200, 1200)], 1)).toEqual([])
})
