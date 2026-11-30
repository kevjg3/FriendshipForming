import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { arrange, coveredPairs, settle } from './helpers'

/* The busiest maps in the sample data: nothing on them may sit on top of anything else. */
const MAPS = [
  ['interests', '/?mode=constellation'],
  ['one interest selected', '/?i=books'],
  ['two interests combined', '/?i=books,coffee'],
  ['moments', '/?view=moments'],
  ['moments under Books', '/?view=moments&i=books'],
  ['people', '/?view=people'],
  ['shared space', '/space/s-maya-nia?tab=graph'],
  ['connect', '/connect/nia-studio'],
] as const

for (const [name, path] of MAPS) {
  test(`nothing covers anything else on the ${name} map`, async ({ page }) => {
    await page.goto(path)
    await settle(page)
    expect(await coveredPairs(page)).toEqual([])
  })
}

/* Every label on a fitted map is fully inside the visible (unclipped) area and readable (≥14px). */
for (const [name, path] of MAPS) {
  test(`every label is visible and readable on the ${name} map`, async ({ page }) => {
    await page.goto(path)
    await settle(page)
    const problems = await page.evaluate(() => {
      const renderer = document.querySelector('.react-flow__renderer')
      if (!renderer) return ['no map on this page']
      const box = renderer.getBoundingClientRect()
      const [top, right, bottom, left] = getComputedStyle(renderer).clipPath.match(/inset\(([^)]+)\)/)![1].split(' ').map(parseFloat)
      const out: string[] = []
      for (const label of document.querySelectorAll('.react-flow__node:not(:has(.opacity-30)) .node-label')) {
        const r = label.getBoundingClientRect()
        const text = (label.textContent ?? '').trim().slice(0, 30)
        const inside = r.left >= box.left + left - 1 && r.right <= box.right - right + 1 && r.top >= box.top + top - 1 && r.bottom <= box.bottom - bottom + 1
        if (!inside) out.push(`clipped: ${text}`)
        const line = label.firstElementChild ?? label
        const px = parseFloat(getComputedStyle(line).fontSize) * (line.getBoundingClientRect().height / (line as HTMLElement).offsetHeight)
        if (px < 13.5) out.push(`too small (${px.toFixed(1)}px): ${text}`)
      }
      return out
    })
    expect(problems).toEqual([])
  })
}

/*
 * On a laptop every piece of map text (inside nodes and on lines) is at least 14px on screen. On a
 * phone, text inside small circles grows only as far as its circle allows, so this runs on laptop.
 */
for (const [name, path] of MAPS) {
  test(`all text on the ${name} map is readable on a laptop`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'laptop', 'Phone circles cap their inner text to fit')
    await page.goto(path)
    await settle(page)
    const small = await page.evaluate(() => {
      const out: string[] = []
      for (const el of document.querySelectorAll('.react-flow__node *, .react-flow__edgelabel-renderer *')) {
        if (![...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())) continue
        if (el.closest('.opacity-30')) continue
        const r = el.getBoundingClientRect()
        if (!r.width) continue
        const px = parseFloat(getComputedStyle(el).fontSize) * (r.height / ((el as HTMLElement).offsetHeight || r.height))
        if (px < 13.5) out.push(`${px.toFixed(1)}px: ${(el.textContent ?? '').trim().slice(0, 30)}`)
      }
      return out
    })
    expect(small).toEqual([])
  })
}

/* Tapping a post draws more lines, whose labels must keep clear of photos, captions and each other. (On a phone its card covers the lower map on purpose.) */
const coveredLineLabels = async (page: Page) => (await coveredPairs(page)).filter((pair) => pair.includes('line label') && !pair.includes('overlay'))

for (const [whose, name] of [['someone else’s', /, Match$/], ['your', /^Your moment at/]] as const) {
  test(`nothing covers anything else once ${whose} post is tapped on the moments map`, async ({ page }) => {
    await page.goto('/?view=moments')
    await settle(page)
    await page.locator('.react-flow__node').getByRole('button', { name }).first().click()
    await settle(page)
    expect(await coveredLineLabels(page)).toEqual([])
  })
}

test('a connected person’s name above their photo is not cut off on a small map', async ({ page }) => {
  await arrange(page, { posts: REPORTED, connected: [{ with: 'alex', links: [['my-summit', 'their-show']] }] })
  await page.goto('/?view=moments')
  await settle(page)
  const label = (await page.getByTestId('rf__node-their-show').locator('.node-label-above').boundingBox())!
  const clipTop = await page.locator('.react-flow__renderer').evaluate((el) => el.getBoundingClientRect().top + parseFloat(getComputedStyle(el).clipPath.match(/inset\(([^ ]+)/)![1]))
  expect(label.y).toBeGreaterThanOrEqual(clipTop - 1)
})

/* The tallest card (a link, its actions and possible connections) still leaves the tapped photo in view. */
for (const id of ['maya-gallery', 'nia-firstfriday']) {
  test(`the card for ${id} does not cover it`, async ({ page }) => {
    await page.goto('/?view=moments')
    await settle(page)
    await page.getByTestId(`rf__node-${id}`).getByRole('button').click()
    await settle(page)
    const photo = (await page.getByTestId(`rf__node-${id}`).getByRole('button').boundingBox())!
    const card = (await page.locator('section.paper').filter({ hasText: 'Open shared space' }).boundingBox())!
    const bar = (await page.getByRole('navigation', { name: 'Where you are on the map' }).boundingBox())!
    const beside = photo.x > card.x + card.width || photo.x + photo.width < card.x
    expect(beside || photo.y + photo.height <= card.y).toBe(true)
    expect(photo.y).toBeGreaterThanOrEqual(bar.y + bar.height)
  })
}

/* Reported by a user: the label on a short gold line sat under the caption of the photo beside it. */
const REPORTED = [
  { id: 'my-food', owner: 'maya', interests: ['food'], caption: 'good food, dumplings and friends' },
  { id: 'my-summit', owner: 'maya', interests: ['live-jazz'], caption: 'John Summit at the warehouse' },
  { id: 'my-chess', owner: 'maya', interests: ['art'], caption: 'Chess club' },
  { id: 'my-drake', owner: 'maya', interests: ['music'], caption: 'Drake concert downtown' },
  { id: 'their-show', owner: 'alex', interests: ['live-jazz', 'music'], caption: 'The Liacouras Center' },
]
for (const [name, links] of [['linked', [['my-summit', 'their-show'], ['my-drake', 'their-show']]], ['possible', []]] as [string, [string, string][]][]) {
  test(`labels on ${name} pairs keep clear of long captions on a small map`, async ({ page }) => {
    await arrange(page, { posts: REPORTED, connected: links.length ? [{ with: 'alex', links }] : [] })
    await page.goto('/?view=moments')
    await settle(page)
    expect(await coveredLineLabels(page)).toEqual([])
    await page.getByTestId('rf__node-their-show').getByRole('button').click()
    await settle(page)
    expect(await coveredLineLabels(page)).toEqual([])
    if (!links.length) await expect(page.getByText(/Could connect with your John Summit at the warehouse \(.+\) or Drake concert downtown \(Music\)\./)).toBeVisible()
  })
}
