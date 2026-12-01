import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

/* Every test runs on a device set to dark: the app still starts light, because only its own switch changes it. */
test.use({ colorScheme: 'dark' })

/** How bright a background looks over the page behind it: 0 is black, 255 is white. Works for any colour format. */
function brightness(target: Locator): Promise<number> {
  return target.evaluate((element) => {
    const paint = document.createElement('canvas').getContext('2d')!
    for (const layer of [document.documentElement, element]) {
      paint.fillStyle = getComputedStyle(layer).backgroundColor
      paint.fillRect(0, 0, 1, 1)
    }
    const [red, green, blue] = paint.getImageData(0, 0, 1, 1).data
    return (red + green + blue) / 3
  })
}

const expectLight = (target: Locator) => expect.poll(() => brightness(target)).toBeGreaterThan(200)
const expectDark = (target: Locator) => expect.poll(() => brightness(target)).toBeLessThan(80)

const startDark = (page: Page) => page.addInitScript(() => localStorage.setItem('moment.theme', 'dark'))

test('starts light, switches to dark and back, and remembers each choice', async ({ page }, info) => {
  const html = page.locator('html')
  const press = async (name: string) => {
    // Phones have no side rail, so the switch is in the menu behind your photo.
    if (info.project.name === 'phone') await page.getByRole('button', { name: /Open demo controls/ }).click()
    await page.getByRole('button', { name, exact: true }).click()
  }

  await page.goto('/')
  await expectLight(html)
  await press('Dark mode')
  await expectDark(html)
  await page.reload()
  await expectDark(html)
  await press('Light mode')
  await expectLight(html)
  await page.reload()
  await expectLight(html)
})

test('laptop: the switch sits between Post and Profile and works from the keyboard', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'Phones have no side rail')
  await page.goto('/')
  const rail = page.getByRole('navigation', { name: 'Main' })
  const post = rail.getByRole('link', { name: 'Post' })
  const toggle = rail.getByRole('button', { name: 'Dark mode' })
  await expect(toggle).toBeVisible()
  const top = async (item: Locator) => (await item.boundingBox())!.y
  expect(await top(toggle)).toBeGreaterThan(await top(post))
  expect(await top(toggle)).toBeLessThan(await top(rail.getByRole('link', { name: 'Profile' })))

  await post.focus()
  await page.keyboard.press('Tab')
  await expect(toggle).toBeFocused()
  await page.keyboard.press('Enter')
  await expectDark(page.locator('html'))
  await expect(rail.getByRole('button', { name: 'Light mode' })).toBeFocused()
})

test('saved dark mode is on before the app loads, so a reload never flashes white', async ({ page }) => {
  await startDark(page)
  await page.route('**/assets/*.js', (route) => route.abort())
  await page.goto('/')
  await expectDark(page.locator('html'))
  // The browser bar's colour is written out in index.html, so it has to keep matching the page colour.
  const canvas = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim())
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', canvas)
})

test('still switches when the browser blocks saved data', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    const { getItem, setItem } = Storage.prototype
    const guard = (key: string) => {
      if (key === 'moment.theme') throw new DOMException('Blocked', 'SecurityError')
    }
    Storage.prototype.getItem = function (key) { guard(key); return getItem.call(this, key) }
    Storage.prototype.setItem = function (key, value) { guard(key); setItem.call(this, key, value) }
  })
  await page.goto('/')
  if (info.project.name === 'phone') await page.getByRole('button', { name: /Open demo controls/ }).click()
  await page.getByRole('button', { name: 'Dark mode', exact: true }).click()
  await expectDark(page.locator('html'))
  expect(errors).toEqual([])
})

test('in dark mode, a card over a map is dark too', async ({ page }) => {
  await startDark(page)
  await page.goto('/?mode=constellation&view=moments')
  await page.getByRole('button', { name: 'Map key' }).click()
  await expectDark(page.getByRole('group', { name: 'Map key' }))
})

test('in dark mode, the backdrop behind a sheet darkens the page', async ({ page }) => {
  await startDark(page)
  await page.goto('/?mode=feed&m=alex-corner')
  const backdrop = page.getByRole('dialog').locator('xpath=preceding-sibling::div')
  await expect(backdrop).toBeVisible()
  expect(await brightness(backdrop)).toBeLessThan(await brightness(page.locator('html')))
})

test('in dark mode, the space behind a stream photo stays dark while it loads', async ({ page }) => {
  await startDark(page)
  await page.goto('/?mode=stream')
  const slide = page.getByRole('region', { name: /^Stream of moments/ }).locator('section.snap-start > div').first()
  await expectDark(slide)
})
