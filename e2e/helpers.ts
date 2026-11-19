import type { Locator, Page } from '@playwright/test'

/** Time for a canvas to finish fitting its content after a navigation or layout change. */
const SETTLE_MS = 900

export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(SETTLE_MS)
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
