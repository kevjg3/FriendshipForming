import { expect, test } from './fixtures'
import { settle, storedCount } from './helpers'

test('posting a moment validates the form, then shows it in the constellation, the profile and the feed', async ({ page }) => {
  await page.goto('/post')
  const before = await storedCount(page, 'moments')

  // Nothing is saved until the form is valid, and each problem is named.
  await page.getByRole('button', { name: 'Publish moment' }).click()
  await expect(page.getByText('Add a photo.')).toBeVisible()
  await expect(page.getByText('Tag at least one interest so the right people find it.')).toBeVisible()
  expect(await storedCount(page, 'moments')).toBe(before)

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Upload a photo' }).click()
  await (await chooser).setFiles({
    name: 'gallery-photo.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==', 'base64'),
  })
  await expect(page.getByRole('button', { name: 'Choose a different photo' })).toBeVisible()
  const nia = page.getByRole('button', { name: 'Nia', exact: true })
  await nia.click()
  await expect(nia).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(nia).toHaveAttribute('aria-pressed', 'true')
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

  const post = page.getByRole('article').filter({ hasText: 'Rainy afternoon in the poetry aisle.' })
  await expect(post.getByRole('link', { name: 'Nia' })).toHaveAttribute('href', '/profile/nia')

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
  await page.getByRole('button', { name: /^Where it belongs/ }).click()
  await page.locator('[data-id="rock-climbing"]').click()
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

test('custom interests can nest under a subtopic', async ({ page }, info) => {
  await page.goto('/post')
  await page.getByLabel('Find or start an interest').fill('Pocket poetry')
  const trigger = page.getByRole('button', { name: /^Where it belongs/ })
  await trigger.click()
  const books = page.locator('[data-id="books"]')
  const poetry = page.getByRole('button', { name: 'Poetry & zines', exact: true })
  await expect(poetry).toBeHidden()
  if (info.project.name === 'phone') {
    await books.tap()
    await page.getByRole('button', { name: 'Back', exact: true }).last().tap()
    await books.tap()
  } else {
    await books.hover()
    await expect(poetry).toBeVisible()
    await books.focus()
    await books.press('ArrowRight')
    await expect(page.getByRole('button', { name: 'Use Books' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await trigger.click()
    await books.hover()
  }
  await poetry.click()
  await expect(trigger).toContainText('Books › Poetry & zines')
  await page.getByRole('button', { name: 'Start it' }).click()
  await expect(page.getByRole('button', { name: 'Remove Books › Poetry & zines › Pocket poetry' })).toBeVisible()
})

test('a creator can delete an accidental interest after reopening the picker', async ({ page }) => {
  await page.goto('/post')
  const search = page.getByLabel('Find or start an interest')
  await search.fill('Accidental interest')
  await page.getByRole('button', { name: 'Start it' }).click()
  await page.reload()
  await search.fill('Accidental interest')
  await page.getByRole('button', { name: 'Delete interest “Accidental interest”' }).click()
  await expect(page.getByText('Start “Accidental interest”')).toBeVisible()
  await page.reload()
  await search.fill('Accidental interest')
  await expect(page.getByText('Start “Accidental interest”')).toBeVisible()
})

test('your profile lists the interests you created, and you can delete an unused one or undo that', async ({ page }) => {
  const list = page.getByRole('list', { name: 'Interests you created' })
  const openInterests = async () => {
    await page.goto('/profile')
    await page.getByRole('tab', { name: /^Interests/ }).click()
    await expect(page.getByLabel('Find or start an interest')).toBeVisible()
  }
  await openInterests()
  await expect(list).toHaveCount(0)

  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('moment.db')!)
    db.interests.push(
      { id: 'pocket-poetry', name: 'Pocket poetry', parentId: 'books', createdBy: 'maya' },
      { id: 'kite-flying', name: 'Kite flying', parentId: null, createdBy: 'alex' },
    )
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await openInterests()
  await expect(list.getByRole('listitem')).toHaveText(['Pocket poetry'])

  const remove = list.getByRole('button', { name: 'Delete interest “Pocket poetry”' })
  await remove.click()
  await expect(list).toHaveCount(0)
  await page.getByRole('status').filter({ hasText: 'Deleted “Pocket poetry”' }).getByRole('button', { name: 'Undo' }).click()
  await expect(remove).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('moment.db')!).interests.find((item: { id: string }) => item.id === 'pocket-poetry')))
    .toEqual({ id: 'pocket-poetry', name: 'Pocket poetry', parentId: 'books', createdBy: 'maya' })

  // The Post form only offers the ones being used there, so Pocket poetry is left out and a long list never gets in the way.
  await page.goto('/post')
  await page.getByLabel('Find or start an interest').fill('Urban beekeeping')
  await page.getByRole('button', { name: 'Start it' }).click()
  await expect(list.getByRole('listitem')).toHaveText(['Urban beekeeping'])
  await page.getByRole('button', { name: 'Remove Urban beekeeping' }).click()
  await expect(list).toHaveCount(0)

  // Deleting from the keyboard keeps your place, even though the button you pressed is gone.
  await openInterests()
  await expect(list.getByRole('listitem')).toHaveText(['Pocket poetry', 'Urban beekeeping'])
  await remove.press('Enter')
  await expect(list.getByRole('listitem')).toHaveText(['Urban beekeeping'])
  await expect(page.getByRole('group', { name: 'Choose interests', exact: true })).toBeFocused()
  await openInterests()
  await expect(list.getByRole('listitem')).toHaveText(['Urban beekeeping'])
})

test('an interest you created says "In use" until nothing uses it', async ({ page }) => {
  await page.goto('/profile')
  await page.getByRole('tab', { name: /^Interests/ }).click()
  await page.getByLabel('Find or start an interest').fill('Chess club')
  await page.getByRole('button', { name: 'Start it' }).click()

  const row = page.getByRole('list', { name: 'Interests you created' }).getByRole('listitem').filter({ hasText: 'Chess club' })
  const remove = row.getByRole('button', { name: 'Delete interest “Chess club”' })
  await expect(row).toContainText('In use')
  await expect(remove).toHaveCount(0)

  // Taking it off your profile frees it.
  await page.getByRole('button', { name: 'Remove Chess club' }).click()
  await expect(remove).toBeVisible()
  await expect(row).not.toContainText('In use')
})

for (const how of ['Enter', 'Start it'] as const) {
  test(`an interest that is not allowed is cleared, with a one-second message (${how})`, async ({ page }) => {
    await page.goto('/post')
    const search = page.getByLabel('Find or start an interest')
    await search.fill('Porn')
    // Timed inside the page, so a busy test machine cannot miss the message or stretch how long it shows.
    const message = page.evaluate(() => new Promise<{ shownFor: number; color: string; danger: string; role: string | null }>((resolve) => {
      let seen: { at: number; color: string; danger: string; role: string | null } | null = null
      const watch = new MutationObserver(() => {
        const element = [...document.querySelectorAll('p')].find((item) => item.textContent === 'Interest not allowed')
        if (element && !seen) {
          const probe = document.body.appendChild(document.createElement('i'))
          probe.style.color = 'var(--color-danger)'
          seen = { at: performance.now(), color: getComputedStyle(element).color, danger: getComputedStyle(probe).color, role: element.getAttribute('role') }
          probe.remove()
        } else if (!element && seen) {
          watch.disconnect()
          const { at, ...rest } = seen
          resolve({ ...rest, shownFor: performance.now() - at })
        }
      })
      watch.observe(document.body, { childList: true, subtree: true, characterData: true })
    }))
    if (how === 'Enter') await search.press('Enter')
    else await page.getByRole('button', { name: 'Start it' }).click()

    await expect(search).toHaveValue('')
    const { shownFor, color, danger, role } = await message
    expect(color).toBe(danger)
    expect(role).toBe('alert')
    expect(shownFor).toBeGreaterThan(900)
    expect(shownFor).toBeLessThan(2000)
    await expect(page.getByRole('button', { name: /^Remove Porn/ })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('moment.db') ?? '')).not.toContain('"id":"porn"')
  })
}

test('an interest that is not allowed cannot be chosen with Enter even if it already exists', async ({ page }) => {
  await page.goto('/post')
  const search = page.getByLabel('Find or start an interest')
  await search.waitFor()
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('moment.db')!)
    db.interests.push({ id: 'porn', name: 'Porn', parentId: null, createdBy: 'alex' })
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await page.reload()
  await search.fill('Porn')
  await expect(page.getByRole('list', { name: 'Matching interests' })).toContainText('Porn')
  await search.press('Enter')
  await expect(search).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Remove Porn' })).toHaveCount(0)
})

test('a tagged friend is told straight away, and finds the post in their own Tagged tab and in Stream', async ({ page, context }) => {
  const nia = await context.newPage()
  await nia.goto('/profile?tab=tagged&as=nia')
  await expect(nia.getByText('No tagged moments yet')).toBeVisible()
  await nia.goto('/connections?as=nia')
  await expect(nia.getByRole('heading', { name: 'Connections' }).first()).toBeVisible()

  await page.goto('/post')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Upload a photo' }).click()
  await (await chooser).setFiles({
    name: 'photo.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==', 'base64'),
  })
  await page.getByRole('button', { name: 'Nia', exact: true }).click()
  await page.getByLabel("What's the moment?").fill('Found the zine shelf together.')
  await page.getByLabel('Place').fill('Second Story Books')
  await page.getByLabel('Neighborhood').selectOption('Old City')
  await page.getByRole('button', { name: 'Books', exact: true }).click()
  await page.getByRole('button', { name: 'Publish moment' }).click()
  await expect(page.getByText('Your moment is live')).toBeVisible()

  // The notice opens the post over the tab it stays in, so closing it shows where to find it again.
  await expect(nia.getByText('Maya tagged you in a moment')).toBeVisible()
  // Counted once: a retrying check would pass as soon as a wrong notice timed out.
  expect(await page.getByText(/tagged you in a moment/).count()).toBe(0)
  await nia.getByRole('button', { name: 'View', exact: true }).click()
  const detail = nia.getByRole('dialog')
  await expect(detail.getByText('Found the zine shelf together.')).toBeVisible()
  await nia.keyboard.press('Escape')
  await expect(detail).toHaveCount(0)
  await expect(nia.getByRole('tab', { name: /^Tagged/ })).toHaveAttribute('aria-selected', 'true')
  await expect(nia.getByRole('button', { name: /Second Story Books/ })).toContainText('From Maya')

  // Only a new post is announced, not one that was already there.
  await nia.reload()
  await expect(nia.getByRole('button', { name: /Second Story Books/ })).toBeVisible()
  await expect(nia.getByText('Maya tagged you in a moment')).toHaveCount(0)

  await nia.goto('/?mode=stream&as=nia')
  const slide = nia.locator('section.snap-start').filter({ hasText: 'Found the zine shelf together.' })
  await expect(slide.getByRole('link', { name: 'Nia', exact: true })).toHaveAttribute('href', '/profile/nia')

  // The tab is only on your own profile: nobody else sees it.
  await page.goto('/profile/nia?tab=tagged')
  await expect(page.getByRole('tab', { name: /^Moments/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: /^Tagged/ })).toHaveCount(0)
})

test('a reader can switch reactions, remove one and leave a persistent comment', async ({ page }) => {
  const detail = page.getByRole('dialog')
  await page.goto('/?m=alex-corner')
  await detail.getByRole('button', { name: 'Like 0', exact: true }).click()
  await expect(detail.getByRole('button', { name: 'Like 1' })).toHaveAttribute('aria-pressed', 'true')
  await detail.getByRole('button', { name: 'Love 0' }).click()
  await expect(detail.getByRole('button', { name: 'Like 0' })).toHaveAttribute('aria-pressed', 'false')
  await detail.getByLabel('Add a comment').fill('Saving this for Sunday!')
  await detail.getByRole('button', { name: 'Post comment' }).click()
  await expect(detail.getByText('Saving this for Sunday!', { exact: true })).toBeVisible()
  await page.reload()
  await expect(detail.getByText('Saving this for Sunday!', { exact: true })).toBeVisible()
  await detail.getByRole('button', { name: 'Love 1' }).click()
  await expect(detail.getByRole('button', { name: 'Love 0' })).toHaveAttribute('aria-pressed', 'false')
})

test('feed and stream share reactions and a comment thread', async ({ page }) => {
  await page.goto('/?mode=feed')
  const card = page.getByRole('article').first()
  await card.getByRole('button', { name: 'Like 0', exact: true }).click()
  await card.getByRole('button', { name: 'Comments 0' }).click()
  const thread = page.getByRole('dialog')
  await thread.getByLabel('Add a comment').fill('See you there!')
  await thread.getByRole('button', { name: 'Post comment' }).click()
  await expect(thread.getByText('See you there!')).toBeVisible()
  await page.goto('/?mode=stream')
  const slide = page.getByRole('region', { name: /Stream of moments/ }).locator('section.snap-start').first()
  await expect(slide.getByRole('button', { name: 'Like 1' })).toHaveAttribute('aria-pressed', 'true')
  await slide.getByRole('button', { name: 'Love 0' }).click()
  await slide.getByRole('button', { name: 'Comments 1' }).click()
  await expect(thread.getByText('See you there!')).toBeVisible()
  await thread.getByRole('button', { name: 'Delete comment' }).click()
  await expect(thread.getByText('See you there!')).toHaveCount(0)
  await page.goto('/?mode=feed')
  await expect(card.getByRole('button', { name: 'Love 1' })).toHaveAttribute('aria-pressed', 'true')
  await expect(card.getByRole('button', { name: 'Comments 0' })).toBeVisible()
})
