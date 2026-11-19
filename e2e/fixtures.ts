import { test as base, expect } from '@playwright/test'
import { PEOPLE } from '../src/data/people'
import { seenKey, type SeenName } from '../src/lib/seen'

const ONE_TIME: readonly SeenName[] = ['welcome', 'map-coach']

/** Every demo person has already seen the welcome and the map tip (each has its own spec). */
export const SEEN_KEYS: readonly string[] = PEOPLE.flatMap((person) => ONE_TIME.map((name) => seenKey(name, person.id)))

/**
 * The standard test: same as Playwright's, except the one-time welcome and map tip are marked seen
 * in every page of the context, so they never sit over the screen a scenario is testing.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript((keys: readonly string[]) => {
      for (const key of keys) localStorage.setItem(key, 'yes')
    }, SEEN_KEYS)
    await use(context)
  },
})

export { expect }
