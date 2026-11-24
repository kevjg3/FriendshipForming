import { expect, test } from '@playwright/test'

/* Motion must never get in the way: dragging still moves things, history stays still, and asking for
   less motion turns the movement off. */

test('a dragged plan stop follows the pointer after its entrance animation', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=plan')
  const row = page.getByRole('list', { name: 'Stops, in order' }).locator('> li').first()
  await expect(row).toBeVisible()
  // Let the entrance animation finish: the bug was its end state holding on to transform.
  await expect.poll(() => row.evaluate((el) => el.getAnimations().length)).toBe(0)
  const box = (await row.getByRole('button', { name: /^Reorder/ }).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + 80, { steps: 8 })
  const moved = await row.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42)
  await page.mouse.up()
  expect(moved).toBeGreaterThan(40)
})

test('only messages that arrive while the chat is open animate in', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=chat')
  const log = page.getByRole('log', { name: 'Messages' })
  await expect(log.locator('> *').first()).toBeVisible()
  await expect(log.locator('.msg-in')).toHaveCount(0)
  await page.getByPlaceholder('Write a message').fill('Hello from the motion test')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  const sent = log.locator('.msg-in', { hasText: 'Hello from the motion test' })
  await expect(sent).toHaveCount(1)
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('new messages appear without moving', async ({ page }) => {
    await page.goto('/space/s-maya-nia?tab=chat')
    await page.getByPlaceholder('Write a message').fill('Still please')
    await page.getByRole('button', { name: 'Send message', exact: true }).click()
    const sent = page.getByRole('log', { name: 'Messages' }).locator('.msg-in', { hasText: 'Still please' })
    await expect(sent).toHaveCount(1)
    expect(await sent.evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
  })
})

test('the connection moment covers the whole window while the page fades in under it', async ({ page }) => {
  await page.goto('/connections')
  await page.getByRole('button', { name: 'Accept', exact: true }).click()
  await page.waitForURL(/\/space\//)
  const moment = page.getByRole('dialog', { name: 'You and Hana are connected' })
  await expect(moment).toBeVisible()
  const viewport = page.viewportSize()!
  const box = (await moment.boundingBox())!
  expect(box.x).toBe(0)
  expect(box.width).toBe(viewport.width)
  expect(await moment.evaluate((el) => el.closest('main') === null)).toBe(true)
})
