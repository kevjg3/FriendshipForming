import { expect, SEEN_KEYS, test } from './fixtures'

/** The getting-started checklist and the signposts around connecting, as a new person meets them. */

test('the checklist names the next step and links straight to it', async ({ page }) => {
  // The demo person has connected and said hi already, so the next step is making a plan.
  await page.goto('/')
  const guide = page.getByRole('region', { name: 'Getting started' })
  await expect(guide).toContainText('Step 4 of 4')
  await expect(guide).toContainText('Make a plan')
  await guide.getByRole('link', { name: /Open plan/ }).click()
  await expect(page).toHaveURL(/\/space\/s-maya-nia\?tab=plan/)
})

test('the checklist starts at picking an interest and advances as you go', async ({ page }) => {
  // A person with no connections yet: strip the demo person's history before the app loads.
  await page.addInitScript((seen: readonly string[]) => {
    if (sessionStorage.getItem('journey-test-ready')) return
    sessionStorage.setItem('journey-test-ready', 'yes')
    localStorage.clear()
    // Clearing also forgets the welcome; this scenario is about the checklist, so keep it out of the way.
    for (const key of seen) localStorage.setItem(key, 'yes')
  }, SEEN_KEYS)
  await page.goto('/')
  // The demo data is written once its code has loaded: wait for the app before editing it.
  await page.locator('main#main').waitFor({ state: 'visible' })
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('moment.db') ?? '{}')
    const gone = new Set(db.spaces.filter((space: { memberIds: string[] }) => space.memberIds.includes('maya')).map((space: { id: string }) => space.id))
    db.spaces = db.spaces.filter((space: { id: string }) => !gone.has(space.id))
    db.connections = db.connections.filter((item: { fromUserId: string; toUserId: string }) => item.fromUserId !== 'maya' && item.toUserId !== 'maya')
    db.messages = db.messages.filter((message: { spaceId: string }) => !gone.has(message.spaceId))
    db.plans = db.plans.filter((plan: { spaceId: string }) => !gone.has(plan.spaceId))
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await page.reload()

  const guide = page.getByRole('region', { name: 'Getting started' })
  await expect(page.getByRole('tab', { name: 'Feed', selected: true })).toBeVisible()
  await expect(guide.getByText('Choose a topic to see what people have posted about it.')).toBeVisible()
  await expect(guide).toContainText('Step 1 of 4')
  await page.getByRole('button', { name: 'Books', exact: true }).click()
  await expect(guide).toContainText('Step 2 of 4')
  await expect(guide).toContainText('Open a moment you like')

  await page.goto('/connect/priya-stack')
  await page.getByRole('button', { name: /from a list/ }).first().click()
  await page.getByRole('dialog', { name: 'Choose one of your moments' }).getByRole('button').filter({ hasText: 'You both like' }).first().click()
  await page.getByRole('button', { name: 'Send connection' }).click()
  await expect(page.getByRole('heading', { name: 'Waiting for Priya' })).toBeVisible()

  // Sending is enough to move on: the step never waits on the other person.
  await page.goto('/')
  await expect(guide).toContainText('Step 3 of 4')
  await expect(guide).toContainText('Wait for a reply')
})

test('dismissing the checklist keeps it away', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Dismiss getting started guide' }).click()
  await expect(page.getByRole('region', { name: 'Getting started' })).toBeHidden()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Getting started' })).toBeHidden()
})

test('after sending, the waiting card says where to find the request', async ({ page }) => {
  await page.goto('/connect/priya-stack')
  await page.getByRole('button', { name: /from a list/ }).first().click()
  await page.getByRole('dialog', { name: 'Choose one of your moments' }).getByRole('button').filter({ hasText: 'You both like' }).first().click()
  await page.getByRole('button', { name: 'Send connection' }).click()
  await page.getByRole('link', { name: 'Connections', exact: true }).last().click()
  await expect(page).toHaveURL(/\/connections$/)
  await expect(page.getByText('Sent, waiting for a reply')).toBeVisible()
})

test('stepping into another demo person shows who you are and the way back', async ({ page }) => {
  await page.goto('/connect/priya-stack')
  await page.getByRole('button', { name: /from a list/ }).first().click()
  await page.getByRole('dialog', { name: 'Choose one of your moments' }).getByRole('button').filter({ hasText: 'You both like' }).first().click()
  await page.getByRole('button', { name: 'Send connection' }).click()
  await page.getByRole('button', { name: 'Demo: reply as Priya' }).click()

  const bar = page.getByRole('status').filter({ hasText: 'Demo: viewing as' })
  await expect(bar).toContainText('Priya')
  await bar.getByRole('button', { name: 'Switch back to Maya' }).click()
  await expect(bar).toBeHidden()
})

test('on a phone, each of your moments says what it shares with theirs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/connect/priya-stack')
  const map = page.getByRole('application')
  await expect(map.getByText('Book clubs', { exact: true })).toBeVisible()
  await expect(map.getByText('Nothing shared', { exact: true }).first()).toBeVisible()
  // The spoken name keeps the place, so two moments sharing the same interest stay distinct.
  await expect(page.getByRole('button', { name: 'Rittenhouse Square, Book clubs (your moment)' })).toBeVisible()
})

test('every moment of yours that can connect gets a dotted line, and one of them says to drag it up', async ({ page }) => {
  await page.goto('/connect/alex-corner')
  const mine = page.locator('.react-flow__node-moment').filter({ has: page.locator('[aria-label*="(your moment)"], [aria-label^="Your moment"]') })
  await expect(mine.first()).toBeVisible()
  const canConnect = await page.locator('.react-flow__node-moment:not(:has(.opacity-30))').count() - 1 // minus Alex's moment
  expect(canConnect).toBeGreaterThan(1)
  await expect(page.locator('[data-testid^="rf__edge-hint"]')).toHaveCount(canConnect)
  await expect(page.getByText('Drag me up', { exact: true })).toHaveCount(1)
})
