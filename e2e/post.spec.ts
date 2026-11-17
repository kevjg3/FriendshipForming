import { expect, test } from '@playwright/test'
import { storedCount } from './helpers'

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
  await expect(page.getByRole('button', { name: 'Your moment at Second Story Books' })).toBeVisible()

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

  // It is now a cluster in the constellation and a filter in Explore, and survives a refresh.
  await page.goto('/')
  await page.reload()
  await expect(page.getByTestId('rf__node-rock-climbing')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Rock climbing', exact: true }).first()).toBeVisible()

  // Anyone can find it from "All interests".
  await page.getByRole('button', { name: 'All interests' }).click()
  await page.getByLabel('Search interests').fill('boulder')
  await page.getByRole('button', { name: /Rock climbing › Bouldering/ }).click()
  await expect(page).toHaveURL(/i=bouldering/)
})
