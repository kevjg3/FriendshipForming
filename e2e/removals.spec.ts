import { expect, test } from './fixtures'
import { settle, storedCount } from './helpers'

/** Every way out says what it will do first, and the small ones can be undone. Laptop and phone. */

test('a moment you connected through can be deleted, after the confirm names the space it leaves', async ({ page }) => {
  await page.goto('/?m=maya-gallery')
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Delete this moment' }).click()
  const confirm = sheet.getByRole('group', { name: 'Delete this moment?' })
  await expect(confirm).toContainText('your space with Nia')
  await expect(confirm).toContainText('can’t be undone')

  // Changing your mind leaves everything as it was.
  await confirm.getByRole('button', { name: 'Keep it' }).click()
  expect(await storedCount(page, 'moments')).toBeGreaterThan(0)
  const before = await storedCount(page, 'moments')

  await sheet.getByRole('button', { name: 'Delete this moment' }).click()
  await sheet.getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page.getByText('Moment deleted')).toBeVisible()
  expect(await storedCount(page, 'moments')).toBe(before - 1)

  // The space and its chat stay.
  await page.goto('/space/s-maya-nia?tab=chat')
  await expect(page.getByText('Any other galleries I should know?')).toBeVisible()
})

test('members can add a moment from another interest to the same shared map', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=graph')
  await settle(page)
  const before = await storedCount(page, 'spaceLinks')
  await page.getByRole('button', { name: 'Add a moment', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Slow Pour/ }).click()
  await expect(page.getByTestId('rf__node-maya-pour')).toBeAttached()
  await expect(page.locator('[data-testid^="rf__edge-space-interest-"][data-testid*="maya-pour"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Link to another' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Unlink from/ })).toHaveCount(0)
  expect(await storedCount(page, 'spaceLinks')).toBe(before)
})

test('two linked posts can be unlinked from the map drawer, keeping the keyboard there, and undone', async ({ page }) => {
  await page.goto('/?view=moments&focus=nia-firstfriday')
  await settle(page)
  const before = await storedCount(page, 'spaceLinks')
  const spaces = await storedCount(page, 'spaces')
  const linked = page.getByTestId('rf__edge-accepted-nia-firstfriday')
  await expect(linked).toHaveCount(1)
  await page.getByTestId('rf__node-nia-firstfriday').getByRole('button').click()
  const card = page.getByRole('dialog', { name: "Nia's moment" })
  await card.getByRole('button', { name: 'Unlink from Half Light Gallery' }).press('Enter')
  // The link goes, the space stays, and the pair is a possible connection again.
  expect(await storedCount(page, 'spaceLinks')).toBe(before - 1)
  expect(await storedCount(page, 'spaces')).toBe(spaces)
  await expect(linked).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Connect moments' })).toBeVisible()
  expect(await card.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await storedCount(page, 'spaceLinks')).toBe(before)
  await expect(linked).toHaveCount(1)
  await expect(page.getByText(/This moment is linked to your post at/)).toBeVisible()
})

test('two linked posts can be unlinked from the post’s details, keeping the keyboard there', async ({ page }) => {
  await page.goto('/?m=nia-firstfriday')
  const detail = page.getByRole('dialog')
  const before = await storedCount(page, 'spaceLinks')
  await detail.getByRole('button', { name: 'Unlink from Half Light Gallery' }).press('Enter')
  expect(await storedCount(page, 'spaceLinks')).toBe(before - 1)
  await expect(detail.getByText(/This moment is linked to/)).toHaveCount(0)
  expect(await detail.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await storedCount(page, 'spaceLinks')).toBe(before)
  await expect(detail.getByText(/This moment is linked to your post at/)).toBeVisible()
})

test('removing a plan stop can be undone', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=plan')
  const before = await storedCount(page, 'planStops')
  await page.getByRole('button', { name: 'Remove Tour the open studios' }).click()
  expect(await storedCount(page, 'planStops')).toBe(before - 1)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await storedCount(page, 'planStops')).toBe(before)
  await expect(page.getByRole('button', { name: 'Remove Tour the open studios' })).toBeVisible()
})

test('you can delete your own message for everyone, but not anyone else’s', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=chat')
  const log = page.getByRole('log', { name: 'Messages' })
  await expect(log.getByRole('button', { name: /Delete your message .*Want to make an evening/ })).toBeVisible()
  // Nia's messages have no delete control.
  await expect(log.getByRole('button', { name: /Delete your message .*My studio is open/ })).toHaveCount(0)

  await log.getByRole('button', { name: /Delete your message .*Want to make an evening/ }).click()
  await log.getByRole('group', { name: 'Delete this message for everyone?' }).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(log.getByText('Want to make an evening of it?')).toHaveCount(0)
})

test('ending a connection closes the space for both, and you can connect again later', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=chat')
  await page.getByRole('button', { name: 'Details for your connection with Nia' }).click()
  await page.getByRole('dialog', { name: 'Your connection with Nia' }).getByRole('button', { name: 'End connection' }).click()
  const dialog = page.getByRole('dialog', { name: 'End your connection with Nia?' })
  await expect(dialog).toContainText('closes for both of you')
  await dialog.getByRole('button', { name: 'End connection' }).click()

  await expect(page).toHaveURL(/\/chats$/)
  await expect(page.getByText('Connection with Nia ended')).toBeVisible()
  await page.goto('/space/s-maya-nia')
  await expect(page.getByText('This space is closed')).toBeVisible()
  await page.goto('/?mode=feed&i=art')
  await expect(page.getByRole('link', { name: 'Connect with Nia' }).first()).toBeVisible()
})

test('the details sheet keeps ending a connection two steps away, with a way back', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=chat')
  await page.getByRole('button', { name: 'Details for your connection with Nia' }).click()
  const details = page.getByRole('dialog', { name: 'Your connection with Nia' })
  await expect(details.getByRole('link', { name: 'View profile' })).toBeVisible()

  await details.getByRole('button', { name: 'End connection' }).click()
  const confirm = page.getByRole('dialog', { name: 'End your connection with Nia?' })
  await confirm.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByRole('dialog', { name: 'Your connection with Nia' })).toBeVisible()

  await page.getByRole('button', { name: 'Block Nia' }).click()
  await page.getByRole('dialog', { name: 'Block Nia?' }).getByRole('button', { name: 'Block person' }).click()
  await expect(page.getByText('Nia blocked')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/space\/s-maya-nia/)
})

test('a connection can be ended from the person’s profile, after a confirm, and you stay on their profile', async ({ page }) => {
  await page.goto('/profile/nia')
  const end = page.getByRole('button', { name: 'End connection' })
  const confirm = page.getByRole('dialog', { name: 'End your connection with Nia?' })

  // Backing out changes nothing and returns to the profile, not to the space's details.
  await end.click()
  await expect(confirm).toContainText('closes for both of you')
  await confirm.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Open shared space' })).toBeVisible()

  await end.click()
  await confirm.getByRole('button', { name: 'End connection' }).click()
  await expect(page.getByText('Connection with Nia ended')).toBeVisible()
  await expect(page).toHaveURL(/\/profile\/nia$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Open shared space' })).toHaveCount(0)
  await expect(end).toHaveCount(0)
})

test('someone you are not connected with has no End connection button', async ({ page }) => {
  await page.goto('/profile/alex')
  await expect(page.getByRole('heading', { name: 'Alex', level: 2 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'End connection' })).toHaveCount(0)
})
