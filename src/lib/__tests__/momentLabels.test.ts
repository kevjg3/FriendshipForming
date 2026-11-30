import { expect, it } from 'vitest'
import { link } from '../../canvas/edges'
import type { CanvasNode } from '../../canvas/nodes'
import { placeLineLabels } from '../../features/explore/momentLabels'

const photo = (id: string, x: number, y: number, data = {}, size = 60): CanvasNode =>
  ({ id, type: 'moment', position: { x, y }, width: size, height: size, data: { title: id, photo: '', accent: '', quiet: true, ...data } })

const ends = [photo('mine', 0, 0), photo('theirs', 0, 400)]
/** Covers everywhere a label could go. */
const crowd = (data = {}) => photo('crowd', 0, 200, data, 1200)
const line = (kind: 'suggested' | 'accepted') => link(kind, 'mine', 'theirs', { kind, label: 'Music' })

it('places a label where nothing is in the way', () => {
  expect(placeLineLabels([line('suggested')], ends, 1)[0].data).toMatchObject({ label: 'Music', room: { avoid: expect.any(Array) } })
})

it.each(['suggested', 'accepted'] as const)('draws the %s line without its label when there is no room, rather than over a photo', (kind) => {
  const [edge] = placeLineLabels([line(kind)], [...ends, crowd()], 1)
  expect(edge).toMatchObject({ id: kind, data: { kind } })
  expect(edge.data?.label).toBeUndefined()
})

it('gives the first line its spot, and the next line another', () => {
  const [first, second] = placeLineLabels([line('accepted'), line('suggested')], ends, 1)
  expect(first.data?.label).toBe('Music')
  expect(second.data?.room?.avoid.length).toBe((first.data?.room?.avoid.length ?? 0) + 1)
})

it('may use the space of photos that have stepped back, when nowhere else is free', () => {
  expect(placeLineLabels([line('suggested')], [...ends, crowd({ dim: true })], 1)[0].data).toMatchObject({ label: 'Music', room: { avoid: expect.any(Array) } })
})
