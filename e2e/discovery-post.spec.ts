import { expect, test } from './fixtures'
import type { Db } from '../src/data/types'

test('a sparse map offers one discoverable moment and a separate path to post about Art', async ({ page }) => {
  await page.goto('/?mode=constellation')
  await page.getByRole('button', { name: 'Browse all interests' }).waitFor()
  await page.evaluate(() => {
    const db: Db = JSON.parse(localStorage.getItem('moment.db')!)
    const sample = db.moments[0]
    db.moments = [
      { ...sample, id: 'discoverable', ownerId: 'alex', interestIds: ['books'] },
      { ...sample, id: 'blocked', ownerId: 'nia', interestIds: ['art'] },
      { ...sample, id: 'own', ownerId: 'maya', interestIds: ['music'] },
    ]
    db.blocks.push({ blockerId: 'nia', blockedId: 'maya' })
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Books 1 moment, one of your interests', exact: true })).toBeVisible()
  await expect(page.locator('.react-flow__node-interest')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /more interests/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Browse all interests' }).click()
  await page.getByLabel('Search interests').fill('Art')
  await page.getByRole('link', { name: 'Post a moment about Art', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove Art', exact: true })).toBeVisible()
  await page.getByLabel("What's the moment?").fill('Sketching in the park')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByLabel('Search interests')).toHaveValue('Art')
  await page.getByRole('link', { name: 'Post a moment about Art', exact: true }).click()
  await expect(page.getByLabel("What's the moment?")).toHaveValue('Sketching in the park')
  await page.goto('/post')
  await expect(page.getByLabel("What's the moment?")).toHaveValue('')

  await page.goto('/?i=books,art')
  await page.getByRole('link', { name: 'Post about both' }).click()
  await expect(page.getByRole('button', { name: 'Remove Art', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Books', exact: true })).toBeVisible()
  await page.evaluate(() => {
    const db: Db = JSON.parse(localStorage.getItem('moment.db')!)
    db.moments = db.moments.filter((moment) => moment.id !== 'discoverable')
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await page.goto('/?mode=constellation')
  await expect(page.getByText('Only yours so far', { exact: true })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Post a moment', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Browse all interests' })).toBeVisible()
})

test('an overflow list has exactly the active interests missing from the map', async ({ page }, info) => {
  await page.goto('/?mode=constellation')
  await page.getByRole('button', { name: 'Browse all interests' }).waitFor()
  const limit = info.project.name === 'phone' ? 7 : 9
  await page.evaluate((limit) => {
    const db: Db = JSON.parse(localStorage.getItem('moment.db')!)
    const sample = db.moments[0]
    db.moments = []
    for (let i = 0; i < limit + 3; ++i) {
      const id = 'topic-' + i
      db.interests.push({ id, name: 'Topic ' + i, parentId: null, createdBy: null })
      db.moments.push({ ...sample, id, ownerId: 'alex', interestIds: [id] })
    }
    localStorage.setItem('moment.db', JSON.stringify(db))
  }, limit)
  await page.reload()
  await expect(page.locator('.react-flow__node-interest')).toHaveCount(limit)
  const shown = await page.locator('.react-flow__node-interest').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-id')))
  await page.getByRole('button', { name: 'See 3 more interests' }).click()
  const rows = page.getByRole('dialog').getByRole('listitem')
  await expect(rows).toHaveCount(3)
  const hidden = await rows.getByRole('button').allTextContents()
  const expected = Array.from({ length: limit + 3 }, (_, i) => i).filter((i) => !shown.includes('topic-' + i))
  expect(hidden.sort()).toEqual(expected.map((i) => 'Topic ' + i + '1 moment').sort())
  await rows.first().getByRole('button').click()
  await expect(page.getByRole('button', { name: 'See 1 moment', exact: true })).toBeVisible()

  for (const extra of [1, 0]) {
    await page.evaluate((capacity) => {
      const db: Db = JSON.parse(localStorage.getItem('moment.db')!)
      db.moments = db.moments.slice(0, capacity)
      localStorage.setItem('moment.db', JSON.stringify(db))
    }, limit + extra)
    await page.goto('/?mode=constellation')
    await expect(page.locator('.react-flow__node-interest')).toHaveCount(limit)
    await expect(page.getByRole('button', { name: 'See 1 more interest' })).toHaveCount(extra)
  }
  // An explicit selection remains meaningful if its last discoverable post has gone.
  await page.goto('/?i=topic-' + limit)
  await expect(page.getByRole('link', { name: 'Post about Topic ' + limit, exact: true })).toBeVisible()
})

test('a new topic carries into the composer and an incoming request opens in focus', async ({ page }) => {
  await page.goto('/?browse=all')
  await page.getByLabel('Search interests').fill('Urban sketching')
  await page.getByRole('dialog').getByRole('link', { name: 'Post a moment' }).click()
  await expect(page.getByLabel('Find or start an interest')).toHaveValue('Urban sketching')
  await page.goto('/?m=hana-mood')
  await page.getByRole('dialog').getByRole('link', { name: 'Respond to Hana' }).click()
  await expect(page.getByRole('article', { name: 'Request from Hana' })).toBeFocused()
})
