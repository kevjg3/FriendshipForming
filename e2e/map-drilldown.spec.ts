import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'
import type { Db } from '../src/data/types'
import { arrange, settle, storedCount } from './helpers'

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

/* ── Contributing moments ─────────────────────────────────────────────────── */

const line = (page: Page, id: string) => page.getByTestId('rf__edge-' + id)
const photo = (page: Page, id: string) => page.getByTestId('rf__node-' + id)
const tray = (page: Page) => page.getByRole('region', { name: 'Your moments' })
const inspect = (page: Page, id: string) => photo(page, id).getByRole('button').click()

async function openTray(page: Page) {
  const toggle = tray(page).getByRole('button', { name: /^Your moments/ })
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
}

const TWO_FITS = [
  { id: 'my-drake', owner: 'maya', interests: ['music'], caption: 'Drake concert' },
  { id: 'my-raves', owner: 'maya', interests: ['music'], caption: 'John Summit' },
  { id: 'my-chess', owner: 'maya', interests: ['art'], caption: 'Chess club' },
  { id: 'their-show', owner: 'alex', interests: ['music'] },
  { id: 'their-food', owner: 'leo', interests: ['food'] },
]

test('linked moments keep their gold line, with other eligible pairs in the tray', async ({ page }) => {
  await arrange(page, { posts: TWO_FITS, connected: [{ with: 'alex', links: [['my-raves', 'their-show']] }] })
  await page.goto('/?view=moments')
  await openTray(page)
  await expect(line(page, 'accepted-their-show')).toHaveCount(1)
  await expect(page.locator('[data-testid^="rf__edge-suggested"]')).toHaveCount(0)
  await expect(tray(page).getByRole('button', { name: /Drake concert/ })).toBeVisible()
  await expect(tray(page).getByRole('button', { name: /John Summit|Chess club/ })).toHaveCount(0)
  await expect(photo(page, 'my-drake')).toHaveCount(0)
})

test('selecting a tray moment highlights compatible photos and opens a preview without sending', async ({ page }) => {
  await arrange(page, { posts: TWO_FITS })
  await page.goto('/?view=moments')
  await openTray(page)
  const before = await storedCount(page, 'connections')
  const source = tray(page).getByRole('button', { name: /John Summit/ })
  await source.press('Enter')
  await expect(source).toHaveAttribute('aria-pressed', 'true')
  await expect(photo(page, 'their-show').locator('.outline-dashed.outline-lavender')).toHaveCount(1)
  await expect(photo(page, 'their-food').locator('.opacity-30')).toHaveCount(1)
  await photo(page, 'their-show').getByRole('button').press('Enter')
  await expect(page).toHaveURL(/\/connect\/their-show\?with=my-raves/)
  await expect(page.getByRole('button', { name: 'Send connection' })).toBeVisible()
  expect(await storedCount(page, 'connections')).toBe(before)
})

test('a tray moment can reveal a match beyond the first page', async ({ page }) => {
  const people = ['alex', 'leo', 'zoe', 'nia', 'sam', 'kai', 'tess', 'ruth', 'ben']
  await arrange(page, { posts: [
    { id: 'mine', owner: 'maya', interests: ['books'], caption: 'Reading source' },
    { id: 'last-source', owner: 'maya', interests: ['music'], caption: 'Music source' },
    ...people.map((owner) => ({ id: owner + '-reading', owner, interests: ['books'] })),
    { id: 'their-show', owner: 'jordan', interests: ['music'] },
  ] })
  await page.goto('/?view=moments')
  await openTray(page)
  await expect(photo(page, 'their-show')).toHaveCount(0)
  const source = tray(page).getByRole('button', { name: /Music source/ })
  await source.scrollIntoViewIfNeeded()
  await source.click()
  await expect(photo(page, 'their-show').locator('.outline-dashed.outline-lavender')).toHaveCount(1)
  await page.getByRole('button', { name: 'Cancel pairing' }).click()
  await expect(source).toHaveAttribute('aria-pressed', 'false')
})

test('without compatible moments, the tray opens a post with the selected interests', async ({ page }) => {
  await arrange(page, { posts: [TWO_FITS[2], TWO_FITS[3]] })
  await page.goto('/?view=moments&i=music')
  await expect(tray(page)).toContainText('No compatible moments')
  await expect(tray(page).getByRole('link', { name: 'Post a moment' })).toHaveAttribute('href', '/post?i=music')
  await expect(photo(page, 'my-chess')).toHaveCount(0)
})

test('a numbered overlap builds an AND search that can be extended, drilled into, or cleared', async ({ page }) => {
  await arrange(page, { posts: [
    { id: 'mine-full', owner: 'maya', interests: ['books', 'coffee', 'art'], caption: 'Books and sketches' },
    { id: 'mine-partial', owner: 'maya', interests: ['books'], caption: 'Weekend reading' },
    { id: 'their-one', owner: 'alex', interests: ['books', 'coffee', 'art'] },
    { id: 'their-two', owner: 'alex', interests: ['books', 'coffee', 'art'] },
    { id: 'only-pair', owner: 'nia', interests: ['books', 'coffee'] },
    { id: 'only-music', owner: 'leo', interests: ['music'] },
  ] })
  await page.goto('/?mode=constellation')
  await settle(page)
  await page.getByRole('button', { name: 'Combine Books and Coffee: 3 shared moments' }).click()
  const preview = page.getByRole('region', { name: 'Interest preview' })
  await expect(preview).toContainText('3 moments · 2 people · 3 can connect')
  await preview.getByLabel('Add an interest').selectOption('art')
  await expect(preview).toContainText('2 moments · 1 person · 2 can connect')
  await expect(preview.getByRole('heading')).toHaveText('Books + Coffee + Art')
  await preview.getByRole('button', { name: 'Explore 2 moments' }).click()
  await expect(photo(page, 'their-one')).toBeVisible()
  await expect(photo(page, 'their-two')).toBeVisible()
  await expect(photo(page, 'only-pair')).toHaveCount(0)
  await openTray(page)
  await expect(tray(page).getByRole('button', { name: /Books and sketches.*Matches 2 moments/ })).toBeVisible()
  await expect(tray(page).getByRole('button', { name: /Weekend reading.*Matches 2 moments/ })).toBeVisible()
  const where = page.getByRole('navigation', { name: 'Where you are on the map' })
  await where.getByRole('tab', { name: 'People' }).click()
  await expect(where).toContainText('Books + Coffee + Art')
  await expect(photo(page, 'alex')).toBeVisible()
  await expect(photo(page, 'nia')).toHaveCount(0)
  await inspect(page, 'alex')
  await expect(page.getByRole('list', { name: "Alex's matching moments" }).getByRole('button')).toHaveCount(2)
  await where.getByRole('button', { name: 'Back to all interests' }).click()
  await preview.getByRole('button', { name: 'Remove Art' }).click()
  await expect(preview).toContainText('3 moments · 2 people · 3 can connect')
  await preview.getByLabel('Add an interest').selectOption('music')
  await expect(preview).toContainText('0 moments · 0 people · 0 can connect')
  await expect(preview.getByRole('link', { name: 'Post about these interests' })).toHaveAttribute('href', '/post?i=books%2Ccoffee%2Cmusic')
  await preview.getByRole('button', { name: 'Clear combination' }).click()
  await expect(preview).toHaveCount(0)
  await expect(page).not.toHaveURL(/i=/)
})

/* ── Who is on the people map ────────────────────────────────────────────────────────────────── */

/** Alex posted about music but picked only food, and their one pair with Maya is already linked. */
const POSTED_NOT_PICKED = {
  posts: [TWO_FITS[0], TWO_FITS[3]],
  connected: [{ with: 'alex', links: [['my-drake', 'their-show']] as [string, string][] }],
}
const noMusic = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, ['food']]))
const EVERYONE = ['alex', 'leo', 'zoe', 'nia', 'sam', 'kai', 'tess', 'ruth', 'taylor', 'jordan', 'priya', 'hana', 'mei', 'diego', 'ben']

test('someone you connected with stays under the interest you connected through', async ({ page }) => {
  await arrange(page, { ...POSTED_NOT_PICKED, picked: noMusic(EVERYONE) })
  await page.goto('/?mode=constellation&i=music')
  await page.getByRole('button', { name: 'See 1 person' }).click()
  await settle(page)
  await expect(photo(page, 'alex')).toBeVisible()
  await expect(line(page, 'me-alex').locator('.react-flow__edge-path')).toHaveCSS('stroke', 'rgb(255, 214, 107)')
  await page.getByRole('tab', { name: 'My network' }).click()
  await expect(photo(page, 'alex')).toBeVisible()
})

test('My network says when the filter, not your network, is why nobody shows', async ({ page }) => {
  await arrange(page, { ...POSTED_NOT_PICKED, picked: noMusic(EVERYONE) })
  await page.goto('/?view=people&i=art')
  await page.getByRole('tab', { name: 'My network' }).click()
  await expect(page.getByText('Nobody in your network matches this filter.')).toBeVisible()
  await page.getByRole('button', { name: 'Show all interests' }).click()
  await expect(page.getByRole('tab', { name: 'My network', selected: true })).toBeVisible()
  await expect(photo(page, 'alex')).toBeVisible()

  await arrange(page, { posts: [TWO_FITS[0]] })
  await page.goto('/?view=people&i=art')
  await page.getByRole('tab', { name: 'My network' }).click()
  await expect(page.getByText(/Nobody in your network yet/)).toBeVisible()
})

test('connections are shown before matches, and a match has a dotted line even if your profiles share nothing', async ({ page }) => {
  const matched = EVERYONE.slice(1, 9)
  await arrange(page, {
    posts: [TWO_FITS[0], TWO_FITS[3], ...matched.map((owner) => ({ id: `${owner}-show`, owner, interests: ['music'] }))],
    connected: POSTED_NOT_PICKED.connected,
    picked: { ...noMusic(EVERYONE), maya: ['books'] },
  })
  await page.goto('/?view=people')
  await settle(page)
  await expect(photo(page, 'alex')).toBeVisible()
  await expect(page.getByText('Your connections come first, then possible matches. Select someone to see who they know.')).toBeVisible()
  await expect(line(page, 'me-leo')).toHaveCount(1)
})
