import { expect, test } from './fixtures'
import type { Db } from '../src/data/types'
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

test('match cues lead to a specific pair of moments from both map views', async ({ page }) => {
  await page.goto('/?mode=constellation')
  const books = page.getByRole('button', { name: /^Books \d+ moments?.*\d+ match/ })
  await books.click()
  await expect(page.getByText(/\d+ moments? match(es)? one of yours/)).toBeVisible()
  await page.getByRole('button', { name: /^See \d+ moments?$/ }).click()
  await settle(page)
  await page.getByRole('button', { name: /, Match$/ }).first().click()
  await expect(page.getByText(/both posted about/)).toBeVisible()
  const connect = page.getByRole('link', { name: 'Connect moments' })
  await expect(connect).toHaveAttribute('href', /\/connect\/.+\?with=.+/)
  await connect.click()
  await expect(page.getByRole('button', { name: /Send connection|Add to (our |the )?space/i }).first()).toBeVisible()
  await page.goto('/?view=people&i=books')
  await settle(page)
  await page.getByRole('button', { name: /, Match$/ }).first().click()
  await expect(connect).toHaveAttribute('href', /\/connect\/.+\?with=.+/)
})


test('each eligible post counts once and sending a request removes its match', async ({ page }) => {
  await page.goto('/?mode=constellation')
  await page.getByRole('button', { name: 'Browse all interests' }).waitFor()
  await page.evaluate(() => {
    const db: Db = JSON.parse(localStorage.getItem('moment.db')!)
    const sample = db.moments[0]
    db.moments = [
      { ...sample, id: 'my-coffee', ownerId: 'maya', interestIds: ['coffee'] },
      { ...sample, id: 'my-second-coffee', ownerId: 'maya', interestIds: ['coffee'] },
      { ...sample, id: 'their-coffee', ownerId: 'alex', interestIds: ['coffee'] },
      { ...sample, id: 'their-music', ownerId: 'alex', interestIds: ['music'] },
    ]
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await page.reload()
  const coffee = page.getByRole('button', { name: /^Coffee 1 moment/ })
  await expect(coffee).toHaveAccessibleName(/, 1 match$/)
  await page.getByRole('button', { name: /^Music 1 moment/ }).click()
  await expect(page.getByRole('link', { name: 'Post about Music' })).toHaveAttribute('href', '/post?i=music')
  await page.goto('/?view=moments&i=coffee&focus=their-coffee')
  await page.getByRole('link', { name: 'Connect moments' }).click()
  await page.getByRole('button', { name: 'Send connection' }).click()
  await expect(page.getByRole('heading', { name: 'Waiting for Alex' })).toBeVisible()
  await page.goto('/?mode=constellation&i=coffee')
  await expect(coffee).not.toHaveAccessibleName(/match/)
  await expect(page.getByText('Request sent. No other matches here yet.')).toBeVisible()
})
