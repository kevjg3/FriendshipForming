import { expect, test } from '@playwright/test'
import { coveredPairs, settle } from './helpers'

/* The busiest maps in the sample data: nothing on them may sit on top of anything else. */
const MAPS = [
  ['interests', '/'],
  ['one interest selected', '/?i=books'],
  ['two interests combined', '/?i=books,coffee'],
  ['moments', '/?view=moments'],
  ['moments under Books', '/?view=moments&i=books'],
  ['people', '/?view=people'],
  ['shared space', '/space/s-maya-nia'],
  ['connect', '/connect/nia-studio'],
] as const

for (const [name, path] of MAPS) {
  test(`nothing covers anything else on the ${name} map`, async ({ page }) => {
    await page.goto(path)
    await settle(page)
    expect(await coveredPairs(page)).toEqual([])
  })
}
