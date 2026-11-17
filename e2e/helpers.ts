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

export function storedCount(page: Page, table: 'connections' | 'spaceLinks' | 'planStops' | 'moments'): Promise<number> {
  return page.evaluate((name) => JSON.parse(localStorage.getItem('moment.db') ?? '{}')[name]?.length ?? 0, table)
}
