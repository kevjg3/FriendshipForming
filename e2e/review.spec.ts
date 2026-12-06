import { expect, test } from './fixtures'
import { coveredPairs, settle, uploadMomentPhoto } from './helpers'

test('post and connection drafts survive refresh and stay scoped to the intended task', async ({ page }) => {
  await page.goto('/post')
  await page.getByLabel("What's the moment?").fill('A draft worth keeping.')
  await page.getByLabel('Place', { exact: true }).fill('Second Story')
  await uploadMomentPhoto(page)
  await page.reload()
  await expect(page.getByLabel("What's the moment?")).toHaveValue('A draft worth keeping.')
  await expect(page.getByLabel('Place', { exact: true })).toHaveValue('Second Story')
  await page.getByRole('button', { name: 'Discard draft' }).click()
  await page.reload()
  await expect(page.getByLabel("What's the moment?")).toHaveValue('')

  await page.goto('/connect/alex-corner?with=maya-reading')
  await page.getByPlaceholder('Say hi to Alex').fill('Are you free Saturday?')
  await page.reload()
  await expect(page.getByPlaceholder('Say hi to Alex')).toHaveValue('Are you free Saturday?')
  await page.goto('/connect/nia-studio?with=maya-gallery')
  await expect(page.getByPlaceholder('Say hi to Nia')).toHaveValue('')
  await page.goto('/connect/alex-corner?with=maya-reading')
  await expect(page.getByPlaceholder('Say hi to Alex')).toHaveValue('Are you free Saturday?')
})

test('posting a first moment returns to the person you wanted to connect with', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => localStorage.getItem('moment.db') !== null)
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('moment.db')!)
    db.moments = db.moments.filter((m: {ownerId: string}) => m.ownerId !== 'maya')
    db.connections = []
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await page.goto('/connect/alex-corner')
  await page.getByRole('link', { name: 'Post a moment about Indie bookstores', exact: true }).click()
  await expect(page).toHaveURL(/post\?connect=alex-corner/)
  await uploadMomentPhoto(page)
  await page.getByLabel("What's the moment?").fill('The poetry shelf at my local bookshop.')
  await page.getByLabel('Place', { exact: true }).fill('Second Story')
  await page.getByRole('button', { name: 'Publish moment', exact: true }).click()
  await expect(page).toHaveURL(/connect\/alex-corner\?with=/)
  await expect(page.getByRole('heading', { name: /You both like/ })).toBeVisible()
})

test('phone connection header exposes one list control and readable form fields', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/connect/alex-corner?with=maya-reading')
  await expect(page.getByRole('button', { name: 'Choose from a list', exact: true })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Choose one of your moments from a list', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Connect with Alex' })).toBeVisible()
  await settle(page)
  await page.screenshot({ path: test.info().outputPath('phone-connect.png') })
  await page.goto('/space/s-maya-nia?tab=plan')
  expect(await page.getByRole('textbox', { name: 'Place', exact: true }).evaluate((node) => getComputedStyle(node).fontSize)).toBe('16px')
})

test('tablet shared spaces use the full-width tabbed layout', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto('/space/s-maya-nia')
  await expect(page.getByRole('tab', { name: 'Moments', exact: true })).toBeVisible()
  await page.getByRole('tab', { name: /Chat/ }).click()
  await expect(page.getByRole('tab', { name: 'Chat', exact: true })).toHaveAttribute('aria-selected', 'true')
  expect((await page.getByPlaceholder('Write a message').boundingBox())!.width).toBeGreaterThan(400)
  await settle(page)
  await page.screenshot({ path: test.info().outputPath('tablet-chat.png') })
})

test('the first feed connection action fits above the phone navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?mode=feed')
  const action = page.getByRole('link', { name: 'Connect with Alex', exact: true }).first()
  await expect(action).toBeVisible()
  const box = await action.boundingBox(), main = await page.locator('main#main').boundingBox()
  expect(box!.y + box!.height).toBeLessThanOrEqual(main!.y + main!.height)
  await page.screenshot({ path: test.info().outputPath('phone-feed.png') })
})

test('zooming does not expand every interest into colliding subtopics', async ({ page }) => {
  await page.goto('/?mode=constellation')
  await settle(page)
  await page.screenshot({ path: test.info().outputPath('interests.png') })
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.waitForTimeout(500)
  await expect(page.getByTestId('rf__node-noodles-dumplings')).toHaveCount(0)
  expect(await coveredPairs(page)).toEqual([])
  await page.screenshot({ path: test.info().outputPath('zoomed-interests.png') })
})

test('read markers persist and a finished plan can be exported and archived', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=chat')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('moment.db') ?? '{"readMarkers":[]}').readMarkers.length)).toBeGreaterThan(0)
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Chat', exact: true })).toBeVisible()
  await page.goto('/space/s-maya-nia?tab=plan')
  await page.getByRole('button', { name: 'Propose plan', exact: true }).click()
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('moment.db')!)
    const plan = db.plans.find((p: {id: string}) => p.id === 'p-maya-nia')
    const group = db.spaces.find((s: {id: string}) => s.id === 's-maya-nia')
    for (const userId of group.memberIds) plan.rsvps[userId] = 'going'
    localStorage.setItem('moment.db', JSON.stringify(db))
  })
  await page.reload()
  const google = new URL((await page.getByRole('link', { name: /to Google Calendar$/ }).first().getAttribute('href'))!)
  expect(google.hostname).toBe('calendar.google.com')
  expect(google.searchParams.get('ctz')).toBe('America/New_York')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Other calendar (.ics)', exact: true }).click()
  expect((await download).suggestedFilename()).toMatch(/\.ics$/)
  await page.getByRole('button', { name: 'Archive and make another plan' }).click()
  await expect(page.getByRole('region', { name: 'Past plans' })).toBeVisible()
  await page.getByRole('button', { name: 'Start a plan', exact: true }).click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('moment.db')!).plans.filter((p: {spaceId: string}) => p.spaceId === 's-maya-nia').length)).toBe(2)
})

test('each stop of a plan has its own Google Calendar button, and long titles stay inside the panel', async ({ page }) => {
  const titles = ['Bookstore', 'A long walk along the river, then back through the old market for some dumplings'.slice(0, 80), 'W'.repeat(80)]
  await page.goto('/space/s-maya-nia?tab=plan')
  await page.getByRole('button', { name: 'Propose plan', exact: true }).click()
  await page.evaluate((names) => {
    const db = JSON.parse(localStorage.getItem('moment.db')!)
    const sample = db.planStops.find((stop: { planId: string }) => stop.planId === 'p-maya-nia')
    db.planStops = [
      ...db.planStops.filter((stop: { planId: string }) => stop.planId !== 'p-maya-nia'),
      ...names.map((title, i) => ({ ...sample, id: `stop-${i}`, title, time: `${17 + i * 2}:00`, durationMin: 60 })),
    ]
    const plan = db.plans.find((item: { id: string }) => item.id === 'p-maya-nia')
    for (const id of db.spaces.find((item: { id: string }) => item.id === 's-maya-nia').memberIds) plan.rsvps[id] = 'going'
    localStorage.setItem('moment.db', JSON.stringify(db))
  }, titles)
  await page.reload()

  const links = page.getByRole('link', { name: /to Google Calendar$/ })
  await expect(links).toHaveCount(3)
  await expect(links.first()).toHaveAccessibleName('Add Bookstore · 5:00 PM to Google Calendar')
  const events = await links.evaluateAll((items) => items.map((item) => new URL((item as HTMLAnchorElement).href).searchParams.get('text')))
  expect(events).toEqual(titles)
  // Neither the button nor the text in it may be wider than the row it sits in.
  const overflow = await links.evaluateAll((items) => items.map((item) => {
    const row = item.parentElement!.getBoundingClientRect()
    const text = document.createRange()
    text.selectNodeContents(item)
    return Math.round(Math.max(item.getBoundingClientRect().right, text.getBoundingClientRect().right) - row.right)
  }))
  expect(Math.max(...overflow)).toBeLessThanOrEqual(0)
  const cardOverflow = await page.getByText(titles[2], { exact: true }).evaluate((item) => {
    const text = document.createRange()
    text.selectNodeContents(item)
    return Math.round(text.getBoundingClientRect().right - item.closest('li')!.getBoundingClientRect().right)
  })
  expect(cardOverflow).toBeLessThanOrEqual(0)
  await links.first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: test.info().outputPath('calendar-buttons.png') })
})

test('blocking hides discovery and a report remains private to its author', async ({ page }) => {
  await page.goto('/profile/alex')
  await page.getByRole('button', { name: 'Block Alex', exact: true }).click()
  await page.getByRole('button', { name: 'Block person', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Unblock Alex', exact: true })).toBeVisible()
  await page.goto('/?view=people')
  await expect(page.getByTestId('rf__node-alex')).toHaveCount(0)
  await page.goto('/connect/alex-corner')
  await expect(page.getByRole('heading', { name: 'Connection unavailable' })).toBeVisible()
  await page.goto('/profile/alex')
  await page.getByRole('button', { name: 'Report', exact: true }).click()
  await page.getByLabel('What happened?').fill('Unwanted connection requests')
  await page.getByRole('button', { name: 'Submit report', exact: true }).click()
  await expect(page.getByText('Report recorded for review')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('moment.db')!).reports[0].reporterId)).toBe('maya')
  await page.getByRole('button', { name: 'Unblock Alex', exact: true }).click()
  await page.getByRole('button', { name: 'Unblock person', exact: true }).click()
  await page.goto('/?view=people')
  await expect(page.getByTestId('rf__node-alex')).toHaveCount(1)
})

test('a group member can leave from the Members menu', async ({ page }) => {
  await page.goto('/space/g-bookcircle')
  await page.getByRole('button', { name: 'Join group', exact: true }).click()
  await page.getByRole('button', { name: 'Members', exact: true }).click()
  await page.getByRole('button', { name: 'Leave group', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm leave group', exact: true }).click()
  await expect(page).toHaveURL(/\/chats/)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('moment.db')!).spaces.find((space: {id: string}) => space.id === 'g-bookcircle').memberIds.includes('maya'))).toBe(false)
})

test('an organiser removes a member and transfers the group before leaving', async ({ page }) => {
  await page.goto('/space/g-bookcircle?as=priya')
  await page.getByRole('button', { name: 'Members', exact: true }).click()
  await page.getByRole('button', { name: 'Remove Ben', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove Ben', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Leave group', exact: true }).click()
  await page.getByLabel('Next organiser').selectOption('ruth')
  await page.getByRole('button', { name: 'Transfer and leave group', exact: true }).click()
  await expect(page).toHaveURL(/\/chats/)
  const group = await page.evaluate(() => JSON.parse(localStorage.getItem('moment.db')!).spaces.find((space: {id: string}) => space.id === 'g-bookcircle'))
  expect(group.ownerId).toBe('ruth')
  expect(group.memberIds).not.toContain('priya')
  expect(group.memberIds).not.toContain('ben')
})

test('a proposed plan stays as proposed until someone chooses to change it', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=plan')
  await page.getByRole('button', { name: 'Propose plan', exact: true }).click()
  await expect(page.getByText('Proposed to Nia')).toBeVisible()

  // Nia answers. Nothing on the plan can be edited by accident while answers are being collected.
  await page.goto('/space/s-maya-nia?tab=plan&as=nia')
  await expect(page.getByText('Maya proposed this plan')).toBeVisible()
  const proposal = page.getByRole('region', { name: 'First Friday loop' })
  await expect(proposal.getByRole('list', { name: 'Stops, in order' })).toBeVisible()
  await expect(proposal.getByText('Plan proposed', { exact: true })).toBeVisible()
  // A chosen answer is green, yellow or red (the light-mode --color-go, --color-star, --color-danger).
  for (const [name, color] of [["I'm in", 'rgb(63, 191, 111)'], ['Maybe', 'rgb(255, 201, 60)'], ["Can't make it", 'rgb(180, 35, 24)']]) {
    const answer = proposal.getByRole('button', { name, exact: true })
    await answer.click()
    await expect(answer).toHaveAttribute('aria-pressed', 'true')
    await expect(answer).toHaveCSS('background-color', color)
    await answer.click()
    await expect(answer).toHaveAttribute('aria-pressed', 'false')
    await expect(proposal.getByText('Waiting', { exact: true })).toBeVisible()
  }
  await page.reload()
  await expect(proposal.getByText('Waiting', { exact: true })).toBeVisible()
  await proposal.getByRole('button', { name: "I'm in" }).click()
  await expect(page.getByRole('combobox', { name: /Start time for/ })).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Plan title' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add your own stop' })).toHaveCount(0)
  await expect(page.getByText('5:30 PM – 6:30 PM · 1 hr')).toBeVisible()

  // Choosing to change it is explicit: the plan reopens as a draft, and the chat says so.
  await page.getByRole('button', { name: 'Suggest a change' }).click()
  await expect(page.getByRole('combobox', { name: /Start time for/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Propose plan', exact: true })).toBeVisible()
})

test('requests and unread messages are counted separately in the navigation', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' }).filter({ visible: true })
  await expect(nav.getByRole('link', { name: /Connections/ })).toContainText(/\d+ requests?/)
  await expect(nav.getByRole('link', { name: /Chats/ })).toContainText(/\d+ unread messages?/)
  await nav.getByRole('link', { name: /Connections/ }).click()
  await expect(page.getByText('Your shared spaces')).toHaveCount(0)
  await page.getByRole('link', { name: 'Your chats' }).click()
  await expect(page).toHaveURL(/\/chats/)
})

test('on a phone, a space with unread messages opens on the chat', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/space/s-maya-nia')
  await expect(page.getByRole('tab', { name: /Chat/, selected: true })).toBeVisible()
  await expect(page.getByPlaceholder('Write a message')).toBeVisible()
})

test('reopening a read conversation from Chats shows the message composer', async ({ page }) => {
  await page.goto('/chats')
  const conversation = page.getByRole('link', { name: /You \+ Nia/ })
  const composer = page.getByPlaceholder('Write a message')
  await expect(conversation).toContainText(/\d+ unread/)
  await conversation.click()
  await expect(composer).toBeVisible()

  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(conversation).toBeVisible()
  await expect(conversation).not.toContainText('unread')
  await conversation.click()
  await expect(composer).toBeVisible()
})

test('a map key explains what the lines mean', async ({ page }) => {
  await page.goto('/?view=moments')
  await page.getByRole('button', { name: 'Map key' }).click()
  const key = page.getByRole('group', { name: 'Map key' })
  await expect(key).toContainText('Request waiting for a reply')
  await page.keyboard.press('Escape')
  await expect(key).toBeHidden()
})

test('buttons that do different things have different names for screen readers', async ({ page }) => {
  await page.goto('/space/s-maya-nia?tab=plan')
  await expect(page.getByRole('button', { name: 'Propose plan', exact: true })).toBeVisible()
  const addNames = await page.getByRole('button', { name: /^Add .+ to the plan$/ }).evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')))
  expect(addNames.length).toBeGreaterThan(1)
  expect(new Set(addNames).size).toBe(addNames.length)

  await page.goto('/?view=moments')
  // These take their name from their content (a hidden "Your moment at" line, then the caption).
  const mine = await page.getByRole('button', { name: /^Your moment at / }).evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent))
  expect(new Set(mine).size).toBe(mine.length)
})

test('the old moments library link opens your profile, where those tabs now live', async ({ page }) => {
  await page.goto('/moments')
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByRole('heading', { name: 'Maya' })).toBeVisible()
})

test('an empty bio on your own profile reads as a prompt and opens Edit', async ({ page }) => {
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit profile' })
  await edit.getByRole('textbox', { name: 'About you' }).fill('')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toHaveCount(0)

  const prompt = page.getByRole('button', { name: 'Add a line about yourself' })
  await expect(prompt).toHaveCSS('font-style', 'italic')
  await prompt.click()
  await expect(page.getByRole('dialog', { name: 'Edit profile' })).toBeVisible()
})
