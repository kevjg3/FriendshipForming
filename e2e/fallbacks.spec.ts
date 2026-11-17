import { expect, test } from '@playwright/test'
import { settle, storedCount } from './helpers'

/** Every drag gesture has a tap or keyboard path. These run on the laptop and the phone projects. */
test.describe('without dragging', () => {
  test('two interest chips combine interests the same way a drag does', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Books', exact: true }).click()
    await page.getByRole('button', { name: 'Coffee', exact: true }).click()
    await expect(page).toHaveURL(/i=books%2Ccoffee/)
    await expect(page.getByRole('heading', { name: 'Books + Coffee' })).toBeVisible()
    await page.getByRole('button', { name: /^Separate Books/ }).click()
    await expect(page).not.toHaveURL(/i=/)
  })

  test('connect from the feed by choosing a moment from a list', async ({ page }) => {
    await page.goto('/?mode=feed')
    await page.getByRole('link', { name: 'Connect moment' }).first().click()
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
    await page.goto('/')
    await settle(page)
    const books = page.getByRole('button', { name: /^Books \d+ nearby/ })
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
    // Changing a proposed plan sends it back to draft, so nobody is held to something they did not see.
    await expect(page.getByRole('button', { name: 'Propose plan' })).toBeVisible()
  })

  test('every destination in the navigation has real content', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' }).filter({ visible: true })
    await nav.getByRole('link', { name: /Connections/ }).click()
    await expect(page.getByRole('heading', { name: 'Connections' })).toBeVisible()
    await expect(page.getByText('Waiting on you')).toBeVisible()
    await nav.getByRole('link', { name: 'Moments' }).click()
    await expect(page.getByRole('heading', { name: 'Your moments' })).toBeVisible()
    await nav.getByRole('link', { name: 'Profile' }).click()
    await expect(page.getByRole('heading', { name: 'Maya' })).toBeVisible()
    await nav.getByRole('link', { name: /Post/ }).click()
    await expect(page.getByRole('heading', { name: 'Post a moment' })).toBeVisible()
    await settle(page)
  })
})
