import { expect, test } from '@playwright/test'
import { settle, storedCount } from './helpers'

test('posting a moment validates the form, then shows it in the constellation, the profile and the feed', async ({ page }) => {
  await page.goto('/post')
  const before = await storedCount(page, 'moments')

  // Nothing is saved until the form is valid, and each problem is named.
  await page.getByRole('button', { name: 'Publish moment' }).click()
  await expect(page.getByText('Add a photo.')).toBeVisible()
  await expect(page.getByText('Tag at least one interest so the right people find it.')).toBeVisible()
  expect(await storedCount(page, 'moments')).toBe(before)

  await page.getByRole('button', { name: 'Use sample photo: Shelves of old books' }).click()
  await page.getByLabel("What's the moment?").fill('Rainy afternoon in the poetry aisle.')
  await page.getByLabel('Place').fill('Second Story Books')
  await page.getByLabel('Neighborhood').selectOption('Old City')
  await page.getByRole('button', { name: 'Books', exact: true }).click()
  await page.getByRole('button', { name: 'Poetry & zines', exact: true }).click()
  await page.getByRole('button', { name: 'Publish moment' }).click()

  await expect(page.getByText('Your moment is live')).toBeVisible()
  await expect(page).toHaveURL(/view=moments/)
  expect(await storedCount(page, 'moments')).toBe(before + 1)
  await expect(page.getByRole('button', { name: /^Your moment at Second Story Books/ })).toBeVisible()

  await page.goto('/profile')
  await expect(page.getByRole('button', { name: /Second Story Books/ }).first()).toBeVisible()

  await page.goto('/?mode=feed')
  await expect(page.getByText('Rainy afternoon in the poetry aisle.')).toBeVisible()

  // Still there after a refresh.
  await page.reload()
  await expect(page.getByText('Rainy afternoon in the poetry aisle.')).toBeVisible()
})

test('posting about something new starts that interest for everyone, as its own cluster', async ({ page }) => {
  await page.goto('/post')
  await page.getByRole('button', { name: 'Use sample photo: Shelves of old books' }).click()
  await page.getByLabel("What's the moment?").fill('First time on the wall at the bouldering gym.')
  await page.getByLabel('Place').fill('Iron Rock Gym')

  // Nothing called this exists yet, so the picker offers to start it.
  await page.getByLabel('Find or start an interest').fill('Rock climbing')
  await expect(page.getByText('Start “Rock climbing”')).toBeVisible()
  await page.getByRole('button', { name: 'Start it' }).click()
  await expect(page.getByRole('button', { name: 'Remove Rock climbing' })).toBeVisible()

  // A subtopic under it, started the same way.
  await page.getByLabel('Find or start an interest').fill('Bouldering')
  await page.getByLabel('Where it belongs').selectOption({ label: 'Under Rock climbing' })
  await page.getByRole('button', { name: 'Start it' }).click()
  await expect(page.getByRole('button', { name: 'Remove Rock climbing › Bouldering' })).toBeVisible()

  await page.getByRole('button', { name: 'Publish moment' }).click()
  await expect(page.getByText('Your moment is live')).toBeVisible()

  // The author can find their own post in the directory. The discovery map shows other people’s posts.
  await page.goto('/?mode=constellation')
  await page.reload()
  await expect(page.getByTestId('rf__node-rock-climbing')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Rock climbing', exact: true }).first()).toBeVisible()

  // Anyone can find it from "All interests".
  await page.getByRole('button', { name: 'Browse all interests' }).click()
  await page.getByLabel('Search interests').fill('boulder')
  await page.getByRole('button', { name: /Rock climbing › Bouldering/ }).click()
  await expect(page).toHaveURL(/i=bouldering/)
  await expect(page.getByRole('dialog').getByText('First time on the wall at the bouldering gym.', { exact: true })).toBeVisible()
  await page.goto('/?mode=constellation&as=alex')
  await expect(page.getByTestId('rf__node-rock-climbing')).toBeVisible()
})

/** True when two on-screen boxes share any area. */
function overlaps(a: { x: number; y: number; width: number; height: number }, b: typeof a): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

test('when a filter matches nobody else, the message sits beside you on the map instead of over you', async ({ page }) => {
  // An interest only you have posted in, so the filtered maps have nobody else to show.
  await page.goto('/post')
  await page.getByRole('button', { name: 'Use sample photo: Shelves of old books' }).click()
  await page.getByLabel("What's the moment?").fill('Trying the new wall.')
  await page.getByLabel('Place').fill('Iron Rock Gym')
  await page.getByLabel('Find or start an interest').fill('Rock climbing')
  await page.getByRole('button', { name: 'Start it' }).click()
  await page.getByRole('button', { name: 'Publish moment' }).click()
  await expect(page.getByText('Your moment is live')).toBeVisible()

  for (const [view, message] of [
    ['moments', 'Other people’s moments under Rock climbing show up here when they post.'],
    ['people', 'Nobody here matches this filter yet.'],
  ] as const) {
    await page.goto(`/?view=${view}&i=rock-climbing`)
    await settle(page)
    const you = await page.getByTestId('rf__node-me').boundingBox()
    const note = await page.getByText(message).boundingBox()
    expect(you, `You node on the ${view} map`).not.toBeNull()
    expect(note, `message on the ${view} map`).not.toBeNull()
    expect(overlaps(you!, note!), `message overlaps You on the ${view} map`).toBe(false)
  }

  // You just posted there, so nothing should say "0 moments" or ask you to be the first.
  for (const path of ['/?view=moments&i=rock-climbing', '/?mode=feed&i=rock-climbing']) {
    await page.goto(path)
    await expect(page.getByText('Only yours in Rock climbing so far')).toBeVisible()
    await expect(page.getByText(/Be the first/)).toHaveCount(0)
  }
})
