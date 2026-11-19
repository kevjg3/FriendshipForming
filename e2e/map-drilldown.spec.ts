import { expect, test } from './fixtures'
import { settle } from './helpers'

/** The map is a drill-down: interests first, then into one interest's moments or people, and back out. */

test('the map opens on interests with no level switch, and the card leads in', async ({ page }) => {
  await page.goto('/?mode=constellation')
  await settle(page)
  await expect(page.getByRole('tablist', { name: 'Constellation level' })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Where you are on the map' })).toHaveCount(0)
  // Your own interests are marked, so it is clear your sign-up choices shape the map.
  await expect(page.getByRole('button', { name: /^Books \d+ moments?, one of your interests/ })).toBeVisible()

  await page.getByRole('button', { name: /^Books \d+ moments?/ }).click()
  await page.getByRole('button', { name: /^See \d+ moments?$/ }).click()
  await expect(page).toHaveURL(/view=moments/)

  const where = page.getByRole('navigation', { name: 'Where you are on the map' })
  await expect(where).toContainText('Books')
  await expect(where.getByRole('tab', { name: 'Moments', selected: true })).toBeVisible()

  await where.getByRole('tab', { name: 'People' }).click()
  await expect(page).toHaveURL(/view=people/)
  await expect(where.getByRole('tab', { name: 'People', selected: true })).toBeVisible()
  await expect(where).toContainText('Books')

  await where.getByRole('button', { name: 'Back to all interests' }).click()
  await expect(page).not.toHaveURL(/view=/)
  await expect(where).toHaveCount(0)
  // The interest stays chosen, so its card is there again.
  await expect(page.getByRole('heading', { name: 'Books', exact: true })).toBeVisible()
})

test('browser Back walks back out of the drill-down', async ({ page }) => {
  await page.goto('/?mode=constellation&i=books')
  await page.getByRole('button', { name: /^See \d+ moments?$/ }).click()
  await expect(page).toHaveURL(/view=moments/)
  await page.goBack()
  await expect(page).not.toHaveURL(/view=/)
  await expect(page.getByRole('heading', { name: 'Books', exact: true })).toBeVisible()
})

test('a combined pair leads in to the people who share both', async ({ page }) => {
  await page.goto('/?mode=constellation&i=books,coffee')
  await page.getByRole('button', { name: /^See \d+ (person|people)$/ }).click()
  await expect(page).toHaveURL(/view=people/)
  await expect(page.getByRole('navigation', { name: 'Where you are on the map' })).toContainText('Books + Coffee')
})

test('a deep link with no interest says the map shows everyone', async ({ page }) => {
  await page.goto('/?view=people')
  await expect(page.getByRole('navigation', { name: 'Where you are on the map' })).toContainText('Everyone')
})
