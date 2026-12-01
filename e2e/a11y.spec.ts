import type { Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { expect, test } from './fixtures'
import { settle } from './helpers'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

const SCREENS = [
  '/',
  '/?i=books%2Ccoffee',
  '/?view=moments',
  '/?view=people',
  '/?mode=constellation',
  '/?mode=stream',
  '/?mode=feed&m=alex-corner',
  '/connect/alex-corner?with=maya-reading',
  '/connections',
  '/chats',
  '/space/s-maya-nia?tab=chat',
  '/space/s-maya-nia?tab=plan',
  '/profile',
  '/profile/alex',
  '/post',
]

interface AxeResult {
  violations: Array<{ id: string; impact: string; nodes: Array<{ html: string }> }>
}

const THEMES = ['light', 'dark'] as const

/** Opens a screen in a theme, and checks that theme is really showing before anything is scanned. */
async function openIn(page: Page, theme: (typeof THEMES)[number], path: string): Promise<void> {
  await page.addInitScript((saved) => localStorage.setItem('moment.theme', saved), theme)
  await page.goto(path)
  await expect(page.locator('html')).toHaveCSS('color-scheme', theme === 'dark' ? 'dark' : 'normal')
}

for (const theme of THEMES) {
  /** WCAG 2.1 A and AA checks (contrast, names, roles, labels) on every main screen. */
  for (const path of SCREENS) {
    test(`no accessibility violations on ${path} (${theme})`, async ({ page }) => {
      await openIn(page, theme, path)
      await expect(page.locator('main#main')).toBeVisible()
      await settle(page)
      await page.addScriptTag({ path: AXE })
      const result = await page.evaluate(
        () => (window as unknown as { axe: { run: (root: Document, options: object) => Promise<AxeResult> } }).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }),
      )
      const summary = result.violations.map((violation) => `${violation.impact} ${violation.id}: ${violation.nodes[0]?.html.slice(0, 120)}`)
      expect(summary).toEqual([])
    })
  }

  /* The connection moment only appears right after accepting, so it is scanned on its own, once fully shown. */
  test(`no accessibility violations in the connection moment (${theme})`, async ({ page }) => {
    await openIn(page, theme, '/connections')
    await page.getByRole('button', { name: 'Accept', exact: true }).click()
    const moment = page.getByRole('dialog', { name: /are connected/ })
    await expect(moment.getByRole('button', { name: 'Say hi' })).toBeVisible()
    await page.waitForTimeout(2500)
    await page.addScriptTag({ path: AXE })
    const result = await page.evaluate(
      () => (window as unknown as { axe: { run: (root: Element, options: object) => Promise<AxeResult> } }).axe.run(document.querySelector('[role="dialog"]')!, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }),
    )
    expect(result.violations.map((violation) => `${violation.impact} ${violation.id}: ${violation.nodes[0]?.html.slice(0, 120)}`)).toEqual([])
  })
}
