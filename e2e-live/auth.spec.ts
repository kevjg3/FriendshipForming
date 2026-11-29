import { expect, test, type Page } from '@playwright/test'

/**
 * Width, height and how many interests should show. Counting them means hiding them can't pass as a fix.
 * 1440x707 is a 1440x900 screen with the browser's own bars showing. 1440x520 is too short for the drawing.
 */
const SIZES = [
  [1920, 1080, 5], [1440, 900, 5], [1440, 707, 5], [1440, 600, 5], [1280, 720, 5], [1024, 768, 5], [768, 1024, 5],
  [390, 844, 5], [360, 640, 5], [1440, 520, 0],
] as const

/** Everything wrong with the drawing: circles touching text or each other, or leaving the sky. */
function drawingProblems(page: Page): Promise<{ stars: number; problems: string[] }> {
  return page.evaluate(() => {
    const sky = document.querySelector('section.sky')!
    const area = sky.getBoundingClientRect()
    const stars = [...sky.querySelectorAll('span.rounded-full:has(> svg)')]
      .map((el) => ({ name: el.textContent ?? '', r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0)
      .map(({ name, r }) => ({ name, x: r.left + r.width / 2, y: r.top + r.height / 2, radius: r.width / 2 }))
    const texts = [...document.querySelectorAll('section.sky h1, section.sky p, section.sky .font-display.text-3xl')].flatMap((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return [...range.getClientRects()].filter((r) => r.width > 0).map((r) => ({ text: (el.textContent ?? '').slice(0, 24), r }))
    })
    const problems: string[] = []
    stars.forEach((star, index) => {
      for (const { text, r } of texts) {
        const dx = star.x - Math.max(r.left, Math.min(star.x, r.right))
        const dy = star.y - Math.max(r.top, Math.min(star.y, r.bottom))
        if (Math.hypot(dx, dy) < star.radius) problems.push(`${star.name} touches "${text}"`)
      }
      for (const other of stars.slice(index + 1)) {
        if (Math.hypot(star.x - other.x, star.y - other.y) < star.radius + other.radius) problems.push(`${star.name} touches ${other.name}`)
      }
      if (star.x - star.radius < area.left || star.x + star.radius > area.right || star.y - star.radius < area.top || star.y + star.radius > area.bottom) {
        problems.push(`${star.name} is cut off by the sky's edge`)
      }
    })
    return { stars: stars.length, problems: [...new Set(problems)] }
  })
}

test.describe('sign-in page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://mock.supabase.test/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  })

  for (const [width, height, count] of SIZES) {
    test(`the interest circles stay clear of the text at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Meet people through the things you both love.' }).filter({ visible: true })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      expect(await drawingProblems(page)).toEqual({ stars: count, problems: [] })
    })
  }
})
