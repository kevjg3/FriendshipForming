import { expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import type { Space } from '../../data/types'
import { DISCOVERY_CENTER, discoveryPositions, momentDiscoveries, socialPaths } from '../../features/explore/discoveryLayout'
import { neighborhoodDistance } from '../../features/explore/discoveryLocation'

const db = buildSeed(Date.UTC(2026, 10, 25))

it('follows meaningful interests across several hops and leaves a broad-only overlap independent', () => {
  const post = (id: string, interestIds: string[]) => ({ ...db.moments[0], id, interestIds })
  const discoveries = momentDiscoveries([
    post('printmaking', ['printmaking']),
    post('cafe', ['work-cafes', 'live-jazz']),
    post('late-set', ['live-jazz', 'printmaking']),
    post('generic-music', ['music']),
  ], ['work-cafes'], [], new Set())

  expect(discoveries.find(({ id }) => id === 'cafe')).toMatchObject({ band: 1.5, suggested: true })
  expect(discoveries.find(({ id }) => id === 'late-set')).toMatchObject({ band: 2.65, parent: 'cafe', shared: ['live-jazz'] })
  expect(discoveries.find(({ id }) => id === 'printmaking')).toMatchObject({ parent: 'late-set', suggested: true })
  expect(discoveries.find(({ id }) => id === 'generic-music')).toMatchObject({ outside: true, suggested: false })
})

it('finds degrees only through visible accepted pairs, even with overlapping group membership', () => {
  const space = (id: string, memberIds: string[], kind: Space['kind'] = 'pair'): Space => ({
    ...db.spaces[0], id, memberIds, kind,
  })
  const scene = { ...db, blocks: [], spaces: [
    space('a', ['maya', 'nia']), space('b', ['nia', 'alex']), space('c', ['alex', 'diego']),
    space('island', ['ben', 'priya']),
    space('group', ['maya', 'diego', 'ben'], 'group'),
  ] }
  const allowed = new Set(['nia', 'alex', 'diego', 'ben', 'priya'])
  const network = socialPaths(scene, 'maya', allowed)
  expect(network.paths.get('diego')).toEqual(['maya', 'nia', 'alex', 'diego'])
  expect(network.paths.has('ben')).toBe(false)
  expect(network.islands.get('priya')).toMatchObject({ root: 'ben', parent: 'ben' })
  expect(socialPaths(scene, 'maya', new Set(['nia', 'diego'])).paths.has('diego')).toBe(false)
})

it('uses known neighborhood distances as a radial influence and leaves missing areas neutral', () => {
  const radius = (miles?: number) => {
    const positions = discoveryPositions([{ id: 'visit', band: 1.5, cluster: 'books', diameter: 76, miles }],
      { id: 'me', diameter: 92 }, 118, { wide: true })
    const { x, y } = positions.get('visit')!
    return Math.hypot(x, y)
  }
  const near = neighborhoodDistance('Graduate Hospital', 'Rittenhouse')!
  const far = neighborhoodDistance('Graduate Hospital', 'Fishtown')!
  const unknown = neighborhoodDistance('Graduate Hospital', '')
  expect(neighborhoodDistance('Graduate Hospital', 'Graduate Hospital')).toBe(0)
  expect(near).toBeLessThan(far)
  expect(unknown).toBeUndefined()
  expect(radius(near)).toBeLessThan(radius(unknown))
  expect(radius(unknown)).toBeLessThan(radius(far))
})

it('settles consistently with a pinned viewer and room for photos and labels', () => {
  const items = Array.from({ length: 15 }, (_, index) => ({ id: String(index), cluster: index < 8 ? 'books' : 'coffee', band: 2, diameter: 72 }))
  const viewer = { id: 'me', diameter: 64 }
  const positions = discoveryPositions(items, viewer, 98)
  expect(positions.get(viewer.id)).toEqual(DISCOVERY_CENTER)
  expect(positions.size).toBe(items.length + 1)
  expect(discoveryPositions(items, viewer, 98)).toEqual(positions)
  const photos = items.map(({ id }) => positions.get(id)!)
  for (const [index, photo] of photos.entries()) {
    for (const other of photos.slice(index + 1)) {
      expect(Math.abs(photo.x - other.x) >= 110 || Math.abs(photo.y - other.y) >= 126).toBe(true)
    }
  }
})
