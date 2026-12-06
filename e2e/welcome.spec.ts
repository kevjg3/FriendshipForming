// The one-time overlays under test here, so this spec starts from Playwright's own test (nothing marked seen).
import { expect, test } from '@playwright/test'
import { settle } from './helpers'

test('the welcome shows once, steps through, and can be reopened from Profile', async ({ page }) => {
  await page.goto('/')
  const welcome = page.getByRole('dialog', { name: 'How Moment works' })
  await expect(welcome).toBeVisible()
  await expect(welcome).toContainText('Find a moment')
  await welcome.getByRole('button', { name: 'Next' }).click()
  await expect(welcome).toContainText('Connect yours to theirs')
  await welcome.getByRole('button', { name: 'Next' }).click()
  await expect(welcome).toContainText('Plan together')
  await welcome.getByRole('button', { name: 'Start exploring' }).click()
  await expect(welcome).toHaveCount(0)

  await page.reload()
  await page.locator('main#main').waitFor({ state: 'visible' })
  await expect(page.getByRole('tab', { name: 'Feed', selected: true })).toBeVisible()
  await expect(welcome).toHaveCount(0)

  await page.goto('/profile')
  await page.getByRole('button', { name: 'How Moment works' }).click()
  await expect(welcome).toBeVisible()
  // Reopened, it starts from the first step again.
  await expect(welcome).toContainText('Find a moment')
  await welcome.getByRole('button', { name: 'Skip' }).click()
  await expect(welcome).toHaveCount(0)
})

test('the feed says which of your interests it is picking for', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('dialog', { name: 'How Moment works' }).getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByText(/Your interests first:/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Edit', exact: true })).toHaveAttribute('href', '/profile?tab=interests')
})

test('the map tip shows on the first visit and stays away once dismissed', async ({ page }) => {
  await page.goto('/?mode=constellation')
  await page.getByRole('dialog', { name: 'How Moment works' }).getByRole('button', { name: 'Skip' }).click()
  const tip = page.getByRole('region', { name: 'How the map works' })
  await expect(tip).toContainText('Drag one interest onto another')
  await tip.getByRole('button', { name: 'Got it' }).click()
  await expect(tip).toHaveCount(0)
  await page.reload()
  await settle(page)
  await expect(page.getByRole('button', { name: /^Books \d+ moments?/ })).toBeVisible()
  await expect(tip).toHaveCount(0)
})

test('combining two interests also retires the map tip', async ({ page }) => {
  await page.goto('/?mode=constellation')
  await page.getByRole('dialog', { name: 'How Moment works' }).getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('region', { name: 'How the map works' })).toBeVisible()
  await page.getByRole('button', { name: /^Books \d+ moments?/ }).click()
  await page.getByLabel('Combine with').selectOption('coffee')
  await expect(page.getByRole('heading', { name: 'Books + Coffee' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'How the map works' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear combination' }).click()
  await expect(page.getByRole('region', { name: 'How the map works' })).toHaveCount(0)
})
