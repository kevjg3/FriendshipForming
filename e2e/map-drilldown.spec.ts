import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'
import type { Db } from '../src/data/types'
import { arrange, settle } from './helpers'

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

/* ── Possible connections on the moments map ─────────────────────────────────────────────────── */

const line = (page: Page, id: string) => page.getByTestId(`rf__edge-${id}`)
const lines = (page: Page, kind: string) => page.locator(`[data-testid^="rf__edge-${kind}-"]`)
const photo = (page: Page, id: string) => page.getByTestId(`rf__node-${id}`)
/** The dashed outline on a post you could connect. */
const outlined = (page: Page, id: string) => photo(page, id).locator('.outline-dashed.outline-lavender')
const faded = (page: Page, id: string) => photo(page, id).locator('.opacity-30')
const tap = (page: Page, id: string) => photo(page, id).getByRole('button').click()

const TWO_FITS = [
  { id: 'my-drake', owner: 'maya', interests: ['music'], caption: 'Drake concert' },
  { id: 'my-raves', owner: 'maya', interests: ['music'], caption: 'John Summit' },
  { id: 'my-chess', owner: 'maya', interests: ['art'], caption: 'Chess club' },
  { id: 'their-show', owner: 'alex', interests: ['music'] },
  { id: 'their-food', owner: 'leo', interests: ['food'] },
]

test('linking one pair leaves the post’s other possible pair on the map', async ({ page }) => {
  await arrange(page, { posts: TWO_FITS, connected: [{ with: 'alex', links: [['my-raves', 'their-show']] }] })
  await page.goto('/?view=moments')
  await settle(page)
  await expect(page.getByRole('button', { name: /^Alex.*, Match$/ })).toBeVisible()
  await expect(lines(page, 'accepted')).toHaveCount(1)
  await expect(line(page, 'suggested-my-drake-their-show')).toHaveCount(1)
  await expect(line(page, 'suggested-my-raves-their-show')).toHaveCount(0)
})

test('tapping either post shows every pair it could make, and the card names them', async ({ page }) => {
  await arrange(page, { posts: TWO_FITS })
  await page.goto('/?view=moments')
  await settle(page)
  await expect(page.getByText('Dotted lines show posts you could connect. Tap a photo to see why.')).toBeVisible()
  await expect(lines(page, 'suggested')).toHaveCount(1)

  await tap(page, 'their-show')
  await expect(lines(page, 'suggested')).toHaveCount(2)
  await expect(page.getByText('Could connect with your Drake concert (Music) or John Summit (Music).')).toBeVisible()
  for (const id of ['my-drake', 'my-raves']) await expect(outlined(page, id)).toHaveCount(1)
  await expect(outlined(page, 'my-chess')).toHaveCount(0)
  for (const id of ['my-chess', 'their-food']) await expect(faded(page, id)).toHaveCount(1)
  await page.getByRole('button', { name: 'Close', exact: true }).click()

  await tap(page, 'my-raves')
  await expect(line(page, 'suggested-my-raves-their-show')).toHaveCount(1)
  await expect(page.getByText('Could connect with Alex (Music).')).toBeVisible()
  await expect(outlined(page, 'their-show')).toHaveCount(1)
  await expect(faded(page, 'their-food')).toHaveCount(1)
  await page.getByRole('button', { name: 'Close', exact: true }).click()

  await tap(page, 'my-chess')
  await expect(page.getByText('No one on this map has a post that fits this one yet.')).toBeVisible()
  await expect(faded(page, 'their-food')).toHaveCount(0)
})

test('tapping yourself leaves the possible connections as they were', async ({ page }) => {
  await arrange(page, { posts: TWO_FITS })
  await page.goto('/?view=moments')
  await settle(page)
  await tap(page, 'me')
  await expect(page.getByRole('heading', { name: 'You are here' })).toBeVisible()
  // Lines fade over 200ms, so give them time to have faded.
  await settle(page)
  await expect(lines(page, 'suggested').locator('.react-flow__edge-path')).toHaveCSS('opacity', '1')
})

test('a busy map starts with six dotted lines, and tapping your post shows the rest', async ({ page }) => {
  const others = ['alex', 'leo', 'zoe', 'nia', 'sam', 'kai', 'tess', 'ruth']
  await arrange(page, { posts: [TWO_FITS[0], ...others.map((owner) => ({ id: `${owner}-show`, owner, interests: ['music'] }))] })
  await page.goto('/?view=moments')
  await settle(page)
  await expect(lines(page, 'suggested')).toHaveCount(6)
  await tap(page, 'my-drake')
  await expect(lines(page, 'suggested')).toHaveCount(8)
  await expect(page.getByText(/^Could connect with .+ \(Music\), .+ \(Music\), .+ \(Music\), and 5 more\.$/)).toBeVisible()
})

test('dotted and gold lines stay easy to see when a busy map is zoomed out, gold the thicker', async ({ page }) => {
  await page.goto('/?view=moments')
  await settle(page)
  const onScreen = (kind: string) => lines(page, kind).first().locator('.react-flow__edge-path').evaluate((path) => {
    const zoom = new DOMMatrix(getComputedStyle(path.closest('.react-flow__viewport')!).transform).a
    const [dot, gap] = getComputedStyle(path).strokeDasharray.split(',').map(parseFloat)
    return { zoom, width: parseFloat(getComputedStyle(path).strokeWidth) * zoom, period: (dot + gap) * zoom }
  })
  const dotted = await onScreen('suggested')
  expect(dotted.zoom).toBeLessThan(0.9)
  expect(dotted.width).toBeGreaterThanOrEqual(2.9)
  // The dots stay separate, rather than running together into a solid line.
  expect(dotted.period).toBeGreaterThan(dotted.width * 2)
  expect((await onScreen('accepted')).width).toBeGreaterThan(dotted.width)
})

test('your best post for a match gets a place on the map, even when it is an old one', async ({ page }) => {
  const newer = Array.from({ length: 7 }, (_, i) => ({ id: `my-art-${i}`, owner: 'maya', interests: ['art'] }))
  await arrange(page, { posts: [...newer, TWO_FITS[0], TWO_FITS[3]] })
  await page.goto('/?view=moments')
  await settle(page)
  await expect(line(page, 'suggested-my-drake-their-show')).toHaveCount(1)
})

test('under a filter, your post’s card only names posts on this map', async ({ page }) => {
  await arrange(page, { posts: [{ id: 'my-both', owner: 'maya', interests: ['music', 'food'] }, TWO_FITS[3], TWO_FITS[4]] })
  await page.goto('/?view=moments&i=music')
  await settle(page)
  await tap(page, 'my-both')
  await expect(page.getByText('Could connect with Alex (Music).')).toBeVisible()
})

test('a map with nothing to connect does not mention dotted lines', async ({ page }) => {
  await arrange(page, { posts: [TWO_FITS[2], TWO_FITS[3]] })
  await page.goto('/?view=moments')
  await settle(page)
  await expect(page.getByText('Tap a photo to explore. Gold lines join connected posts.')).toBeVisible()
  await expect(lines(page, 'suggested')).toHaveCount(0)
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
