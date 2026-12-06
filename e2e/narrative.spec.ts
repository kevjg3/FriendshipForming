import { expect, test } from './fixtures'
import { arrange, drag, settle, storedCount } from './helpers'

test.describe('constellation gestures', () => {
  test('dragging one interest onto another combines them, and clearing restores the overview', async ({ page }) => {
    await page.goto('/?mode=constellation')
    await settle(page)
    await drag(page, page.getByRole('button', { name: /^Coffee \d+ moments?/ }), page.getByRole('button', { name: /^Books \d+ moments?/ }))

    await expect(page).toHaveURL(/i=books%2Ccoffee/)
    await expect(page.getByRole('heading', { name: 'Books + Coffee' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Interest preview' })).toContainText(/\d+ moments · \d+ people · \d+ can connect/)

    // The pair survives switching to the feed: it is one selection, not two screens.
    await page.getByRole('tab', { name: 'Feed' }).click()
    await expect(page.getByText(/where Books and Coffee overlap/)).toBeVisible()
    await page.getByRole('tab', { name: 'Map' }).click()

    await page.getByRole('button', { name: 'Clear combination', exact: true }).click()
    await expect(page).not.toHaveURL(/i=/)
  })

  test('dropping an interest on empty space changes nothing', async ({ page }) => {
    await page.goto('/?mode=constellation')
    await settle(page)
    const coffee = page.getByRole('button', { name: /^Coffee \d+ moments?/ })
    const box = await coffee.boundingBox()
    if (!box) throw new Error('Coffee is not on screen')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 30, box.y - 90, { steps: 8 })
    await page.mouse.up()
    await expect(page).not.toHaveURL(/i=/)
    await expect(coffee).toBeVisible()
  })

  test('dropping an interest on a pair adds it without replacing either criterion', async ({ page }) => {
    await page.goto('/?i=books,coffee')
    await settle(page)
    await drag(page, page.getByRole('button', { name: /^Art \d+ moments?/ }), page.getByTestId('rf__node-pair'))
    await expect(page).toHaveURL(/i=books%2Ccoffee%2Cart/)
    await expect(page.getByRole('heading', { name: 'Books + Coffee + Art' })).toBeVisible()
  })

  test('dragging my moment onto someone else’s previews the shared interest before anything is sent', async ({ page }) => {
    await page.goto('/?view=moments&i=books')
    await settle(page)
    const before = await storedCount(page, 'connections')
    await drag(page, page.getByRole('button', { name: /Your moment at Lark & Ladder Café/ }).first(), page.getByTestId('rf__node-alex-corner'))

    await expect(page).toHaveURL(/\/connect\/alex-corner\?with=maya-reading/)
    await expect(page.getByRole('heading', { name: /You both like Indie bookstores/ })).toBeVisible()
    expect(await storedCount(page, 'connections')).toBe(before)

    // A refresh keeps the preview: the state lives in the URL, not in an animation.
    await page.reload()
    await expect(page.getByRole('heading', { name: /You both like Indie bookstores/ })).toBeVisible()
  })

  test('an invalid drop explains why and leaves the data untouched', async ({ page }) => {
    await arrange(page, { posts: [
      { id: 'mine', owner: 'maya', interests: ['books'] },
      { id: 'match', owner: 'alex', interests: ['books'] },
      { id: 'unrelated', owner: 'taylor', interests: ['music'] },
    ] })
    // The map opens around you; focus brings the unrelated photo into view, as panning to it would.
    await page.goto('/?view=moments&focus=unrelated')
    await settle(page)
    const before = await storedCount(page, 'connections')
    await drag(page, page.getByRole('button', { name: /Your moment at mine place/ }), page.getByTestId('rf__node-unrelated'))

    await expect(page.getByRole('status').filter({ hasText: /do not share an interest/ })).toBeVisible()
    await expect(page).toHaveURL(/view=moments/)
    expect(await storedCount(page, 'connections')).toBe(before)
  })
})

test('two people connect, chat and settle a plan, each seeing the other’s changes live', async ({ page, context }) => {
  // Maya sends the request.
  await page.goto('/connect/alex-corner?with=maya-reading')
  await page.getByPlaceholder('Say hi to Alex').fill('Is that the window seat at Corner Books?')
  await page.getByRole('button', { name: 'Send connection' }).click()
  await expect(page.getByRole('heading', { name: 'Waiting for Alex' })).toBeVisible()

  // Refreshing while pending keeps the pending state.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Waiting for Alex' })).toBeVisible()

  // Alex, in a second tab of the same browser, accepts.
  const alex = await context.newPage()
  await alex.goto('/connections?as=alex')
  await expect(alex.getByText('You both like Indie bookstores')).toBeVisible()
  await alex.getByRole('button', { name: 'Accept' }).click()
  await alex.waitForURL(/\/space\//)
  await alex.getByRole('button', { name: 'Look around' }).click()

  // Maya is told straight away, without refreshing.
  await expect(page.getByText(/Alex accepted/)).toBeVisible({ timeout: 2000 })
  await page.goto(new URL(alex.url()).pathname)
  await expect(page.getByText('Alex is here now')).toBeVisible({ timeout: 6000 })
  await expect(page.getByText('Is that the window seat at Corner Books?')).toBeVisible()

  // Chat arrives within a second.
  await page.getByPlaceholder('Write a message').fill('Saturday afternoon?')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(alex.getByText('Saturday afternoon?')).toBeVisible({ timeout: 1000 })

  // Alex drags the bookstore into the plan tray; the stop appears for Maya within two seconds.
  await settle(alex)
  await drag(alex, alex.locator('.react-flow__node-moment').filter({ hasText: 'Corner Books' }), alex.getByText('Plan tray'))
  await page.getByRole('tab', { name: /Plan/ }).click()
  await expect(page.getByRole('textbox', { name: 'Activity' })).toHaveValue('Browse the shelves', { timeout: 2000 })
  await expect(page.getByRole('textbox', { name: 'Plan title' })).toHaveValue('A Bookish Afternoon')

  // Maya adds the rule-based idea and proposes; Alex says yes; both see the plan as set.
  await page.getByRole('listitem').filter({ hasText: 'Coffee & new reads' }).getByRole('button', { name: 'Add' }).click()
  await page.getByRole('button', { name: 'Propose plan' }).click()
  await alex.getByRole('tab', { name: /Plan/ }).click()
  await expect(alex.getByText('Maya proposed this plan')).toBeVisible({ timeout: 2000 })
  await alex.getByRole('button', { name: "I'm in" }).click()
  await expect(page.getByText(/^Plan set/)).toBeVisible({ timeout: 2000 })

  // Both tabs agree after a refresh.
  await page.reload()
  await alex.reload()
  await expect(page.getByText(/^Plan set/)).toBeVisible()
  await expect(alex.getByText(/^Plan set/)).toBeVisible()
  await expect(alex.getByRole('list', { name: 'Stops, in order' }).getByRole('listitem')).toHaveCount(2)
})
