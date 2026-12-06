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

/* The moments and people maps open at a readable zoom around you and pan to the rest, so photos past the edge are expected there. */
const PANNED: readonly string[] = ['moments', 'moments under Books', 'people']

/* Every label is readable (≥14px), and on a fitted map fully inside the visible (unclipped) area. */
for (const [name, path] of MAPS) {
  test(`every label is visible and readable on the ${name} map`, async ({ page }) => {
    await page.goto(path)
    await settle(page)
    const problems = await page.evaluate((fitted) => {
      const renderer = document.querySelector('.react-flow__renderer')
      if (!renderer) return ['no map on this page']
      const box = renderer.getBoundingClientRect()
      const [top, right, bottom, left] = getComputedStyle(renderer).clipPath.match(/inset\(([^)]+)\)/)![1].split(' ').map(parseFloat)
      const out: string[] = []
      for (const label of document.querySelectorAll('.react-flow__node:not(:has(.opacity-30)) .node-label')) {
        const r = label.getBoundingClientRect()
        const text = (label.textContent ?? '').trim().slice(0, 30)
        const inside = r.left >= box.left + left - 1 && r.right <= box.right - right + 1 && r.top >= box.top + top - 1 && r.bottom <= box.bottom - bottom + 1
        if (fitted && !inside) out.push(`clipped: ${text}`)
        const line = label.firstElementChild ?? label
        const px = parseFloat(getComputedStyle(line).fontSize) * (line.getBoundingClientRect().height / (line as HTMLElement).offsetHeight)
        if (px < 13.5) out.push(`too small (${px.toFixed(1)}px): ${text}`)
      }
      return out
    }, !PANNED.includes(name))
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

test('choosing a tray moment keeps other photos and captions clear', async ({ page }) => {
  await page.goto('/?view=moments&i=books')
  await settle(page)
  const tray = page.getByRole('region', { name: 'Your moments' })
  const toggle = tray.getByRole('button', { name: /^Your moments/ })
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
  const moment = tray.getByRole('button', { name: /^Your moment at/ }).first()
  await moment.click()
  await expect(moment).toHaveAttribute('aria-pressed', 'true')
  await settle(page)
  expect(await coveredPairs(page)).toEqual([])
})

test('a linked photo opens its full moment over the map', async ({ page }) => {
  await arrange(page, {
    posts: [
      { id: 'my-summit', owner: 'maya', interests: ['music'], caption: 'John Summit at the warehouse' },
      { id: 'their-show', owner: 'alex', interests: ['music'], caption: 'The Liacouras Center' },
    ],
    connected: [{ with: 'alex', links: [['my-summit', 'their-show']] }],
  })
  await page.goto('/?view=moments&i=music&focus=their-show')
  await settle(page)
  const photo = page.getByTestId('rf__node-their-show')
  const photoBox = (await photo.boundingBox())!
  const breadcrumbBox = (await page.getByRole('navigation', { name: 'Where you are on the map' }).boundingBox())!
  expect(photoBox.y).toBeGreaterThanOrEqual(breadcrumbBox.y + breadcrumbBox.height)
  expect(await coveredPairs(page)).toEqual([])

  await photo.getByRole('button').click()
  const detail = page.getByRole('dialog', { name: "Alex's moment" })
  await expect(detail.getByText('The Liacouras Center', { exact: true })).toBeVisible()
  await expect(detail.getByRole('link', { name: 'Open shared space' })).toBeVisible()
  await detail.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(detail).toBeHidden()
  await expect(page.getByRole('region', { name: 'Your moments' })).toBeVisible()
})
