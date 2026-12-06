import type { Locator, Page } from '@playwright/test'
import type { Db } from '../src/data/types'

/** Time for a canvas to finish fitting its content after a navigation or layout change. */
const SETTLE_MS = 900

export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(SETTLE_MS)
}

export async function uploadMomentPhoto(page: Page): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Upload a photo', exact: true }).click()
  await (await chooser).setFiles({
    name: 'moment.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==', 'base64'),
  })
  await page.getByRole('img', { name: 'Your photo', exact: true }).waitFor()
}

/**
 * The first of these elements a person can see and tap. Maps open at a readable zoom and pan to the
 * rest, so some photos sit past the edge or under the controls; hit-testing the centre skips those.
 */
export async function firstOnScreen(locator: Locator): Promise<Locator> {
  const index = await locator.evaluateAll((elements) => elements.findIndex((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
  }))
  if (index < 0) throw new Error('None of these elements is on screen')
  return locator.nth(index)
}

/** Press on one element, move in steps (so drag handlers see real movement), and release on another. */
export async function drag(page: Page, from: Locator, to: Locator): Promise<void> {
  const start = await from.boundingBox()
  const end = await to.boundingBox()
  if (!start || !end) throw new Error('Drag source or target is not on screen')
  const startX = start.x + start.width / 2
  const startY = start.y + start.height / 2
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 16, startY + 16, { steps: 4 })
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 14 })
  await page.waitForTimeout(200)
  await page.mouse.up()
}

export async function storedCount(page: Page, table: 'connections' | 'spaceLinks' | 'planStops' | 'moments' | 'messages' | 'spaces'): Promise<number> {
  // Demo data now loads in its own chunk; navigation can finish before the store is installed.
  await page.locator('main#main').waitFor({ state: 'visible' })
  return page.evaluate((name) => JSON.parse(localStorage.getItem('moment.db') ?? '{}')[name]?.length ?? 0, table)
}

interface Scene {
  /** Newest first. The viewer is Maya. */
  posts: { id: string; owner: string; interests: string[]; caption?: string }[]
  /** People Maya is connected with, and which posts are linked in their shared space. */
  connected?: { with: string; links?: [string, string][] }[]
  /** What someone picked for their profile, when it matters. */
  picked?: Record<string, string[]>
}

/** Replaces the sample posts and connections with a small map. Go to a page afterwards to see it. */
export async function arrange(page: Page, scene: Scene): Promise<void> {
  await page.goto('/?mode=constellation')
  await page.getByRole('button', { name: 'Browse all interests' }).waitFor()
  await page.evaluate(({ posts, connected = [], picked = {} }) => {
    const db: Db = JSON.parse(localStorage.getItem('moment.db')!)
    const sample = db.moments[0]
    const now = Date.now()
    const interestsOf = (id: string) => posts.find((post) => post.id === id)!.interests
    const next: Db = {
      ...db,
      profiles: db.profiles.map((profile) => ({ ...profile, interestIds: picked[profile.id] ?? profile.interestIds })),
      moments: posts.map((post, i) => ({ ...sample, id: post.id, ownerId: post.owner, interestIds: post.interests, caption: post.caption ?? post.id, place: `${post.id} place`, createdAt: now - (i + 1) * 3_600_000 })),
      spaces: connected.map((item) => ({
        id: `s-${item.with}`, kind: 'pair', name: '', ownerId: 'maya', memberIds: ['maya', item.with], invitedIds: [], requestedIds: [],
        interestIds: [], isPublic: false, createdAt: now,
      })),
      spaceLinks: connected.flatMap((item) => (item.links ?? []).map(([a, b]) => ({
        id: `link-${a}-${b}`, spaceId: `s-${item.with}`, a, b, createdBy: 'maya', reasonIds: interestsOf(a).filter((id) => interestsOf(b).includes(id)),
      }))),
      connections: [], spaceNodes: [], saves: [], messages: [], plans: [], planStops: [], readMarkers: [],
    }
    localStorage.setItem('moment.db', JSON.stringify(next))
  }, scene)
}

/**
 * Every pair of things on a map that cover each other: nodes, the labels under them, labels on
 * lines, and cards or controls floating over the map. Dimmed nodes are skipped (they step back on
 * purpose). Returns readable descriptions, so a failing test says what collided.
 */
export function coveredPairs(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const flow = document.querySelector('.react-flow')
    if (!flow) return ['no map on this page']
    const bounds = flow.getBoundingClientRect()
    const renderer = flow.querySelector('.react-flow__renderer')
    const clip = renderer ? getComputedStyle(renderer).clipPath.match(/inset\(([^)]+)\)/)?.[1].split(' ').map(parseFloat) : undefined
    const renderBounds = renderer?.getBoundingClientRect() ?? bounds
    type Item = { kind: string; name: string; r: DOMRect }
    const items: Item[] = []
    const add = (kind: string, element: Element, name?: string) => {
      let r = element.getBoundingClientRect()
      // A zoomed node outside the renderer's clipped viewport is not visibly under an overlay.
      if (kind !== 'overlay' && clip?.length === 4) {
        const left = Math.max(r.left, renderBounds.left + clip[3]), top = Math.max(r.top, renderBounds.top + clip[0])
        const right = Math.min(r.right, renderBounds.right - clip[1]), bottom = Math.min(r.bottom, renderBounds.bottom - clip[2])
        r = new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top))
      }
      const onScreen = r.width > 0 && r.height > 0 && r.right > bounds.left && r.left < bounds.right && r.bottom > bounds.top && r.top < bounds.bottom
      if (onScreen) items.push({ kind, name: (name ?? element.textContent ?? '').trim().slice(0, 30), r })
    }
    for (const node of document.querySelectorAll('.react-flow__node')) {
      const body = node.querySelector('.node-body')
      if (!body || body.classList.contains('opacity-30')) continue
      const id = node.getAttribute('data-id') ?? ''
      add('node', body.querySelector('button') ?? body, id)
      for (const label of node.querySelectorAll('.node-label')) add('label', label, `${id}: ${label.textContent}`)
    }
    for (const label of document.querySelectorAll('.react-flow__edgelabel-renderer > div')) add('line label', label)
    const region = flow.closest('.sky')?.parentElement ?? document.body
    for (const overlay of region.querySelectorAll('.react-flow__panel, [role="tablist"], nav.absolute, p.absolute, div.absolute.z-10 > section, [role="region"].absolute')) {
      if (!overlay.closest('.react-flow__node')) add('overlay', overlay)
    }
    const shared = (a: DOMRect, b: DOMRect) =>
      Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
    const pairs: string[] = []
    items.forEach((a, i) => {
      for (const b of items.slice(i + 1)) {
        if (a.kind === 'overlay' && b.kind === 'overlay') continue
        const area = shared(a.r, b.r)
        const smaller = Math.min(a.r.width * a.r.height, b.r.width * b.r.height)
        if (area > 30 && area / smaller > 0.04) pairs.push(`${a.kind} "${a.name}" covers ${b.kind} "${b.name}"`)
      }
    })
    return pairs
  })
}
