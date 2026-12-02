import { expect, test } from './fixtures'
import { settle, storedCount } from './helpers'

/** Every drag gesture has a tap or keyboard path. These run on the laptop and the phone projects. */
test.describe('without dragging', () => {
  test('two interest chips combine interests the same way a drag does', async ({ page }) => {
    await page.goto('/?mode=constellation')
    await page.getByRole('button', { name: 'Books', exact: true }).click()
    await page.getByRole('button', { name: 'Coffee', exact: true }).click()
    await expect(page).toHaveURL(/i=books%2Ccoffee/)
    await expect(page.getByRole('heading', { name: 'Books + Coffee' })).toBeVisible()
    await page.getByRole('button', { name: /^Separate Books/ }).click()
    await expect(page).not.toHaveURL(/i=/)
  })

  test('connect from the feed by choosing a moment from a list', async ({ page }) => {
    await page.goto('/?mode=feed')
    await page.getByRole('link', { name: 'Connect with Alex' }).first().click()
    await expect(page).toHaveURL(/\/connect\/alex-corner/)
    await page.getByRole('button', { name: /from a list/ }).first().click()

    const list = page.getByRole('dialog', { name: 'Choose one of your moments' })
    // Moments with nothing in common are listed with the reason, and cannot be chosen.
    await expect(list.getByRole('button').filter({ hasText: 'do not share an interest' }).first()).toBeDisabled()
    await list.getByRole('button').filter({ hasText: 'You both like Indie bookstores' }).first().click()

    await page.getByRole('button', { name: 'Send connection' }).click()
    await expect(page.getByRole('heading', { name: 'Waiting for Alex' })).toBeVisible()
    expect(await storedCount(page, 'connections')).toBe(13)
  })

  test('accept a request, then build and reorder a plan with buttons only', async ({ page }) => {
    await page.goto('/connections')
    await page.getByRole('button', { name: 'Accept' }).click()
    await page.waitForURL(/\/space\//)
    await page.getByRole('button', { name: 'Look around' }).click()

    await page.getByRole('tab', { name: /Plan/ }).click()
    await page.getByRole('button', { name: 'Start a plan' }).click()
    const shared = page.getByRole('region', { name: 'From your shared moments' }).or(page.locator('section', { hasText: 'From your shared moments' })).first()
    await shared.getByRole('button', { name: 'Add' }).first().click()
    await shared.getByRole('button', { name: 'Add' }).first().click()

    const stops = page.getByRole('list', { name: 'Stops, in order' }).getByRole('listitem')
    await expect(stops).toHaveCount(2)
    const first = await stops.nth(0).getByRole('textbox', { name: 'Activity' }).inputValue()
    const second = await stops.nth(1).getByRole('textbox', { name: 'Activity' }).inputValue()

    // Reordering moves the activities; the time slots stay in order.
    await page.getByRole('button', { name: `Move ${first} later` }).click()
    await expect(stops.nth(0).getByRole('textbox', { name: 'Activity' })).toHaveValue(second)
    await expect(stops.nth(0).getByRole('combobox', { name: /^Start time/ })).toHaveValue('14:00')
    await expect(stops.nth(1).getByRole('combobox', { name: /^Start time/ })).toHaveValue('15:00')

    // Editing a time is a plain dropdown, and the order follows the clock.
    await stops.nth(0).getByRole('combobox', { name: /^Start time/ }).selectOption('16:30')
    await expect(stops.nth(1).getByRole('textbox', { name: 'Activity' })).toHaveValue(second)

    await page.reload()
    await expect(page.getByRole('list', { name: 'Stops, in order' }).getByRole('listitem')).toHaveCount(2)
  })

  test('the constellation works from the keyboard alone', async ({ page }) => {
    await page.goto('/?mode=constellation')
    await settle(page)
    const books = page.getByRole('button', { name: /^Books \d+ moments?/ })
    await books.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/i=books/)
    await expect(page.getByRole('heading', { name: 'Books', exact: true })).toBeVisible()

    // "Combine with" in the card is the keyboard path to the merge.
    await page.getByRole('button', { name: /^Coffee \d+$/ }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Books + Coffee' })).toBeVisible()

    await page.getByRole('button', { name: 'Explore both' }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/view=moments/)
  })

  test('plan stops can be reordered with the keyboard', async ({ page }) => {
    await page.goto('/space/g-bookcircle?as=priya&tab=plan')
    // The sample plan is out for answers, so it is read-only until someone chooses to change it.
    await page.getByRole('button', { name: /^(Edit the plan|Suggest a change)$/ }).click()
    const stops = page.getByRole('list', { name: 'Stops, in order' }).getByRole('listitem')
    await expect(stops).toHaveCount(2)
    const first = await stops.nth(0).getByRole('textbox', { name: 'Activity' }).inputValue()

    await stops.nth(0).getByRole('button', { name: /^Reorder / }).focus()
    // Pauses let the list finish moving between key presses, as a person's would.
    await page.keyboard.press('Space')
    await page.waitForTimeout(250)
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(350)
    await page.keyboard.press('Space')

    await expect(stops.nth(1).getByRole('textbox', { name: 'Activity' })).toHaveValue(first)
    // Reopened, it is a draft until proposed again, so nobody is held to something they did not see.
    await expect(page.getByRole('button', { name: 'Propose plan' })).toBeVisible()
  })

  test('every destination in the navigation has real content', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' }).filter({ visible: true })
    await nav.getByRole('link', { name: /Connections/ }).click()
    await expect(page.getByRole('heading', { name: 'Connections' })).toBeVisible()
    await expect(page.getByText('Waiting on you')).toBeVisible()
    await nav.getByRole('link', { name: /Chats/ }).click()
    await expect(page.getByRole('heading', { name: 'Chats' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Your chats' }).getByRole('listitem').first()).toBeVisible()
    await nav.getByRole('link', { name: 'Profile' }).click()
    await expect(page.getByRole('heading', { name: 'Maya' })).toBeVisible()
    await nav.getByRole('link', { name: /Post/ }).click()
    await expect(page.getByRole('heading', { name: 'Post a moment' })).toBeVisible()
    await settle(page)
  })
})

test('an unfinished chat survives planning and refresh, stays private to its space, and clears after sending', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=chat')
  const composer = page.getByPlaceholder('Write a message')
  await composer.fill('Shall we meet at the entrance?')
  await page.getByRole('tab', { name: /Plan/ }).click()
  await page.getByRole('tab', { name: /Chat/ }).click()
  await expect(composer).toHaveValue('Shall we meet at the entrance?')
  await page.reload()
  await expect(composer).toHaveValue('Shall we meet at the entrance?')
  await page.goto('/space/s-maya-nia?tab=chat&as=nia')
  await expect(composer).toHaveValue('')
  await page.goto('/connections?as=maya')
  await page.getByRole('button', { name: 'Accept', exact: true }).click()
  await page.waitForURL(/\/space\//)
  await page.getByRole('button', { name: 'Look around' }).click()
  await page.getByRole('tab', { name: /Chat/ }).click()
  await expect(composer).toHaveValue('')
  await page.goto('/space/s-maya-nia?tab=chat')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByRole('log')).toContainText('Shall we meet at the entrance?')
  await page.reload()
  await expect(composer).toHaveValue('')
})

test('chat preserves the reading position for incoming messages and offers a jump to latest', async ({ page, context }) => {
  await page.goto('/space/s-maya-nia?tab=chat')
  await expect(page.getByRole('log')).toBeVisible()
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('moment.db')!)
    for (let i = 0; i < 40; i++) db.messages.push({ id: `history-${i}`, spaceId: 's-maya-nia', authorId: 'nia', body: `Earlier message ${i} about places to visit in the neighborhood.`, momentId: null, system: false, createdAt: Date.now() + i })
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await page.reload()
  const log = page.getByRole('log')
  await expect(log).toContainText('Earlier message 39')
  await expect.poll(() => log.evaluate((node) => node.scrollTop)).toBeGreaterThan(100)
  await log.evaluate((node) => { node.scrollTop = 0; node.dispatchEvent(new Event('scroll')) })
  const nia = await context.newPage()
  await nia.goto('/space/s-maya-nia?tab=chat&as=nia')
  await nia.getByPlaceholder('Write a message').fill('A new message while you read')
  await nia.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByRole('button', { name: 'New messages' })).toBeVisible()
  expect(await log.evaluate((node) => node.scrollTop)).toBe(0)
  await page.getByRole('button', { name: 'New messages' }).click()
  await expect.poll(() => log.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight)).toBeLessThan(64)
  await expect(page.getByRole('button', { name: 'New messages' })).toBeHidden()
  await page.getByPlaceholder('Write a message').fill('x'.repeat(500))
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(log).toContainText('x'.repeat(500))
  expect(await log.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
})

test('plan timing reveals overlaps and recovers when the times are adjusted', async ({ page }, testInfo) => {
  await page.goto('/space/g-bookcircle?as=priya&tab=plan')
  await page.getByRole('button', { name: /^(Edit the plan|Suggest a change)$/ }).click()
  const stops = page.getByRole('list', { name: 'Stops, in order' }).getByRole('listitem')
  await expect(stops).toHaveCount(2)
  await stops.nth(0).getByRole('combobox', { name: /^Start time/ }).selectOption('14:00')
  await stops.nth(0).getByRole('combobox', { name: /^How long/ }).selectOption('180')
  await stops.nth(1).getByRole('combobox', { name: /^Start time/ }).selectOption('14:30')
  await expect(page.getByText('Some stops overlap')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('plan-timing.png'), fullPage: true })
  await stops.nth(0).getByRole('combobox', { name: /^How long/ }).selectOption('30')
  await stops.nth(1).getByRole('combobox', { name: /^How long/ }).selectOption('30')
  await expect(page.getByText('Some stops overlap')).toBeHidden()
  await expect(stops.nth(0).getByText('Ends at 2:30 PM')).toBeVisible()
})

test('accepting a request plays the connection moment once, then Say hi opens the chat ready to type', async ({ page }) => {
  await page.goto('/connections')
  await page.getByRole('button', { name: 'Accept', exact: true }).click()
  await page.waitForURL(/\/space\//)

  const moment = page.getByRole('dialog', { name: 'You and Hana are connected' })
  await expect(moment).toBeVisible()
  await expect(moment).toContainText('You both like Indie bookstores')
  await moment.getByRole('button', { name: 'Say hi' }).click()
  await expect(moment).toBeHidden()
  await expect(page.getByPlaceholder('Write a message')).toBeFocused()

  // It belongs to the moment of connecting: a refresh does not play it again.
  await page.reload()
  await expect(page.getByPlaceholder('Write a message')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Escape closes the connection moment', async ({ page }) => {
  await page.goto('/connections')
  await page.getByRole('button', { name: 'Accept', exact: true }).click()
  const moment = page.getByRole('dialog', { name: 'You and Hana are connected' })
  await expect(moment).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(moment).toBeHidden()
})

test('a connection photo explains how we met and opens our shared space', async ({ page }) => {
  await page.goto('/?m=nia-firstfriday')
  const detail = page.getByRole('dialog')
  await expect(detail.getByText(/This moment is linked to your post at/)).toBeVisible()
  await detail.getByRole('link', { name: 'Open shared space' }).click()
  await expect(page).toHaveURL(/\/space\/s-maya-nia/)
})

test('the stream includes connected people and lets you revisit moments', async ({ page }) => {
  await page.goto('/?mode=stream')
  const stream = page.getByRole('region', { name: /^Stream of moments/ })
  await expect(stream.getByRole('region', { name: /^Nia at / }).first()).toBeAttached()
  const first = stream.locator('section').first()
  await expect(first).toBeInViewport()
  await stream.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }))
  await page.getByRole('button', { name: 'Back to first moment' }).click()
  await expect(first).toBeInViewport()
  await page.reload()
  await expect(first).toBeInViewport()
})

for (const mode of ['feed', 'stream'] as const) {
  test(`a ${mode} moment can be saved, unsaved and opened on the map`, async ({ page }) => {
    await page.goto(`/?mode=${mode}`)
    const card = mode === 'feed'
      ? page.getByRole('article').first()
      : page.getByRole('region', { name: /^Stream of moments/ }).getByRole('region', { name: / at / }).first()
    const save = card.getByRole('button', { name: 'Save moment' })
    await save.click()
    await expect(page.getByText('Saved to your moments')).toBeVisible()
    const unsave = card.getByRole('button', { name: 'Remove from saved' })
    await expect(unsave).toHaveAttribute('aria-pressed', 'true')
    await unsave.click()
    await expect(page.getByText('Removed from your saved moments')).toBeVisible()
    await expect(save).toHaveAttribute('aria-pressed', 'false')
    await card.getByRole('link', { name: 'See on map' }).click()
    await expect(page).toHaveURL(/view=moments.*focus=/)
  })
}

test('Back skips closed moment cards and returns from a card link to the underlying screen', async ({ page }) => {
  await page.goto('/?view=people')
  await page.getByRole('link', { name: /Profile$/ }).click()
  const tile = page.getByRole('button').filter({ hasText: 'Lark & Ladder Café' }).first()
  await tile.click()
  const card = page.getByRole('dialog')
  await card.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(card).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/view=people$/)
  await page.getByRole('link', { name: /Profile$/ }).click()
  await tile.click()
  await card.getByRole('link', { name: /See where this sits/ }).click()
  await page.goBack()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(card).toHaveCount(0)
})
