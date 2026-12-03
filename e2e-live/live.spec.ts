import { expect, test, type Page } from '@playwright/test'

const ME = '00000000-0000-4000-8000-00000000000a'
const OTHER = '00000000-0000-4000-8000-00000000000b'
const now = new Date().toISOString()
const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'maya@example.test', created_at: now, app_metadata: {}, user_metadata: {}, identities: [] }
const jwt = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: ME, exp: Math.floor(Date.now() / 1000) + 3600, iat: Math.floor(Date.now() / 1000), aud: 'authenticated', role: 'authenticated' })).toString('base64url')}.test-signature`
const session = { access_token: jwt, refresh_token: 'test-refresh', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user }
type Row = Record<string, unknown>

async function backend(page: Page, signedIn = true) {
  const tables: Record<string, Row[]> = {
    profiles: [{ id: ME, name: 'Maya', avatar: '', neighborhood: 'Old City', interest_ids: ['books'] }, { id: OTHER, name: 'Alex', avatar: '', neighborhood: 'Old City', interest_ids: ['books'] }],
    profile_bios: [{ id: ME, bio: '' }], interests: [{ id: 'books', name: 'Books', parent_id: null, created_by: null }],
    moments: [], saves: [], connections: [], space_nodes: [], space_links: [], plans: [], plan_stops: [], plan_rsvps: [], space_reads: [],
    spaces: [{ id: 'shared', name: '', kind: 'pair', owner_id: ME, interest_ids: ['books'], is_public: false, created_at: now }],
    space_members: [{ space_id: 'shared', user_id: ME, status: 'member' }, { space_id: 'shared', user_id: OTHER, status: 'member' }], messages: [],
  }
  const requests: string[] = []
  const attempts: Array<{ p_id: string; p_ops: Array<{ kind: string; table: string; row?: Row; key?: Row; changes?: Row }> }> = []
  let fail = false
  let deny = false
  let passwordUpdates = 0
  await page.routeWebSocket('wss://mock.supabase.test/**', () => { /* No real realtime service in these transport tests. */ })
  await page.route('https://mock.supabase.test/**', async (route) => {
    const request = route.request(), url = new URL(request.url())
    requests.push(url.pathname + url.search)
    const respond = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/auth/v1/user') {
      if (request.method() === 'PUT') passwordUpdates++
      return respond(user)
    }
    if (url.pathname === '/auth/v1/token') return respond(session)
    if (url.pathname.startsWith('/auth/')) return respond({})
    if (url.pathname === '/rest/v1/rpc/apply_changes') {
      const payload = request.postDataJSON()
      attempts.push(payload)
      if (fail) return respond({ message: 'Network unavailable for this test' }, 503)
      if (deny) return respond({ code: '42501', message: 'new row violates row-level security policy' }, 403)
      for (const op of payload.p_ops) {
        if (op.kind === 'insert') {
          const existing = tables[op.table].some((row) => row.id && row.id === op.row.id)
          if (!existing) tables[op.table].push({ created_at: now, revision: 0, ...op.row })
        } else {
          const matches = (row: Row) => Object.entries(op.key).every(([key, value]) => row[key] === value)
          if (op.kind === 'delete') tables[op.table] = tables[op.table].filter((row) => !matches(row))
          else Object.assign(tables[op.table].find(matches)!, op.changes)
        }
      }
      return route.fulfill({ status: 204, body: '' })
    }
    if (url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.split('/').at(-1)!
      let rows = [...(tables[table] ?? [])]
      for (const [column, value] of url.searchParams) {
        if (value.startsWith('eq.')) rows = rows.filter((row) => String(row[column]) === value.slice(3))
        const mine = column === 'or' && /^\(owner_id\.eq\.([^,]+),tagged_friend_ids\.cs\.\{([^}]+)\}\)$/.exec(value)
        if (mine) rows = rows.filter((row) => row.owner_id === mine[1] || (row.tagged_friend_ids as string[] | undefined)?.includes(mine[2]))
        if (value.startsWith('in.(')) { const ids = value.slice(4, -1).split(',').map((id) => id.replaceAll('"', '')); rows = rows.filter((row) => ids.includes(String(row[column]))) }
      }
      const orders = (url.searchParams.get('order') ?? '').split(',').filter(Boolean)
      rows.sort((a, b) => {
        for (const order of orders) { const [key, direction] = order.split('.'); const comparison = String(a[key] ?? '').localeCompare(String(b[key] ?? '')); if (comparison) return direction === 'desc' ? -comparison : comparison }
        return 0
      })
      const offset = Number(url.searchParams.get('offset') ?? 0), count = Number(url.searchParams.get('limit') ?? rows.length)
      return respond(rows.slice(offset, offset + count))
    }
    return respond({})
  })
  if (signedIn) await page.addInitScript((value) => localStorage.setItem('sb-mock-auth-token', JSON.stringify(value)), session)
  return { tables, requests, attempts, fail: (value: boolean) => { fail = value }, deny: (value: boolean) => { deny = value }, passwordUpdates: () => passwordUpdates }
}

test('onboarding saves independently chosen interests and creates a standalone interest', async ({ page }) => {
  const api = await backend(page)
  api.tables.profiles = api.tables.profiles.filter((row) => row.id !== ME)
  api.tables.profile_bios = []
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByLabel('First name').fill('Maya')
  await page.getByLabel('Neighborhood').selectOption('Old City')

  const choices = page.getByRole('list', { name: 'Available interests' })
  const before = await choices.getByRole('button').count()
  await choices.getByRole('button', { name: 'Art', exact: true }).click()
  await expect(choices.getByRole('button')).toHaveCount(before)
  const search = page.getByLabel('Find or start an interest')
  await search.fill('Pottery')
  await expect(page.getByRole('button', { name: /Where it belongs/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Start it' }).click()
  await expect.poll(() => api.tables.interests.find((row) => row.id === 'pottery')).toMatchObject({ parent_id: null, created_by: ME })
  await page.locator('fieldset').screenshot({ path: test.info().outputPath('signup-interests.png') })
  await choices.getByRole('button', { name: 'Art', exact: true }).click()
  await search.fill('Galleries')
  await search.press('Enter')
  await expect(choices.getByRole('button', { name: 'Art', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Start exploring' }).click()
  await expect.poll(() => api.tables.profiles.find((row) => row.id === ME)?.interest_ids).toEqual(['pottery', 'galleries'])
})

test('a missing migration explains setup and retry opens the app after the schema is updated', async ({ page }) => {
  await backend(page)
  let unavailable = true
  await page.route(/\/rest\/v1\/reports(?:\?|$)/, async (route) => {
    if (!unavailable) return route.fallback()
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST205', message: "Could not find the table 'public.reports' in the schema cache" }) })
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toHaveText('This app needs a database update before it can open. Ask the project owner to finish setup, then try again.')
  await expect(page.getByText(/Couldn't save that/)).toHaveCount(0)
  unavailable = false
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Explore', exact: true })).toBeVisible()
})

test('failed chat remains a draft until the same request is retried successfully', async ({ page }) => {
  const api = await backend(page)
  await page.goto('/space/shared?tab=chat')
  await page.getByPlaceholder('Write a message').fill('Can we meet on Saturday?')
  api.fail(true)
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Retry saving' })).toBeVisible()
  await expect(page.getByPlaceholder('Write a message')).toHaveValue('Can we meet on Saturday?')
  expect(api.tables.messages).toHaveLength(0)
  const firstId = api.attempts[0].p_id
  api.fail(false)
  await page.getByRole('button', { name: 'Retry saving' }).click()
  await expect(page.getByPlaceholder('Write a message')).toHaveValue('')
  expect(api.attempts[1].p_id).toBe(firstId)
  expect(api.tables.messages.filter((message) => message.body === 'Can we meet on Saturday?')).toHaveLength(1)
})

test('a chat that failed offline is sent by itself once the connection is back', async ({ page }) => {
  const api = await backend(page)
  await page.goto('/space/shared?tab=chat')
  await page.getByPlaceholder('Write a message').fill('Sent from the train')
  api.fail(true)
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('We’ll try again when you’re back online.')
  api.fail(false)
  await page.context().setOffline(true)
  await page.context().setOffline(false)
  await expect(page.getByPlaceholder('Write a message')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Retry saving' })).toHaveCount(0)
  expect(api.attempts[1].p_id).toBe(api.attempts[0].p_id)
  expect(api.tables.messages.filter((message) => message.body === 'Sent from the train')).toHaveLength(1)
})

test('a save the server refused is not retried by itself when the connection comes back', async ({ page }) => {
  const api = await backend(page)
  await page.goto('/space/shared?tab=chat')
  await page.getByPlaceholder('Write a message').fill('Not allowed')
  api.deny(true)
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Retry saving' })).toBeVisible()
  await expect(page.getByRole('alert')).not.toContainText('back online')
  await page.context().setOffline(true)
  await page.context().setOffline(false)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByRole('button', { name: 'Retry saving' })).toBeVisible()
  expect(api.attempts).toHaveLength(1)
})

test('discarding a failed chat restores server state and keeps the composer draft', async ({ page }) => {
  const api = await backend(page)
  await page.goto('/space/shared?tab=chat')
  api.fail(true)
  await page.getByPlaceholder('Write a message').fill('Keep this draft for later')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await page.getByRole('button', { name: 'Reload server state' }).click()
  await expect(page.getByPlaceholder('Write a message')).toHaveValue('Keep this draft for later')
  await expect(page.getByRole('log').getByText('Keep this draft for later')).toHaveCount(0)
})

test('recovery links open the new-password form and complete the auth update', async ({ page }) => {
  const api = await backend(page, false)
  await page.goto(`/reset-password#access_token=${jwt}&refresh_token=test-refresh&expires_in=3600&token_type=bearer&type=recovery`)
  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible()
  await page.getByLabel('New password', { exact: true }).fill('temporary-test-password')
  await page.getByLabel('Confirm new password').fill('different-test-password')
  await page.getByRole('button', { name: 'Save new password' }).click()
  await expect(page.getByRole('alert')).toHaveText('The passwords do not match.')
  expect(api.passwordUpdates()).toBe(0)
  await page.getByLabel('Confirm new password').fill('temporary-test-password')
  await page.getByRole('button', { name: 'Save new password' }).click()
  await expect(page.getByRole('heading', { name: 'Explore', exact: true })).toBeVisible()
  expect(api.passwordUpdates()).toBe(1)
})

test('each space loads its own history and saved old moments survive the discovery window', async ({ page }) => {
  const api = await backend(page)
  for (let index = 0; index < 150; index++) api.tables.messages.push({ id: `message-${index}`, space_id: 'shared', author_id: OTHER, body: `History message ${index}`, moment_id: null, system: false, created_at: new Date(Date.now() - (150 - index) * 60_000).toISOString() })
  for (let index = 0; index < 1000; index++) api.tables.moments.push({ id: `recent-${index}`, owner_id: OTHER, photo: 'test-photo', caption: 'Recent', place: 'Bookshop', neighborhood: 'Old City', date: '2026-11-17', interest_ids: ['books'], activity: '', created_at: now })
  api.tables.moments.push({ id: 'old-saved', owner_id: OTHER, photo: 'test-photo', caption: 'An older saved moment', place: 'Old Bookshop', neighborhood: 'Old City', date: '2025-01-01', interest_ids: ['books'], activity: '', created_at: '2025-01-01T12:00:00Z' })
  api.tables.saves.push({ user_id: ME, moment_id: 'old-saved' })
  await page.goto('/space/shared?tab=chat')
  await expect(page.getByText('History message 149', { exact: true })).toBeVisible()
  await expect(page.getByText('History message 0', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Load older messages' }).click()
  await expect(page.getByText('History message 0', { exact: true })).toHaveCount(1)
  await page.goto('/profile?tab=saved')
  await expect(page.getByRole('button', { name: /Old Bookshop/ }).first()).toBeVisible()
  expect(api.requests.some((path) => path.includes('moments?') && path.includes('in.'))).toBe(true)
})

test('old posts of yours, and ones you are tagged in, survive the discovery window without a new notice', async ({ page }) => {
  const api = await backend(page)
  const post = (id: string, owner: string, place: string, created: string, tagged: string[] = []) => ({ id, owner_id: owner, photo: 'test-photo', caption: id, place, neighborhood: 'Old City', date: '2025-01-01', interest_ids: ['books'], activity: '', created_at: created, tagged_friend_ids: tagged })
  for (let index = 0; index < 1000; index++) api.tables.moments.push(post(`recent-${index}`, OTHER, 'Bookshop', now))
  api.tables.moments.push(post('old-mine', ME, 'My Old Corner', '2025-01-01T12:00:00Z'), post('old-tagged', OTHER, 'Our Old Bookshop', '2025-01-01T12:00:00Z', [ME]))
  await page.goto('/profile?tab=tagged')
  await expect(page.getByRole('button', { name: /Our Old Bookshop/ })).toBeVisible()

  // Deleting a newer post brings the old one into the window; it was already here, so it is not news.
  api.tables.moments.splice(0, 5)
  const before = api.requests.length
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(() => api.requests.slice(before).some((path) => path.includes('/moments?'))).toBe(true)
  await page.waitForTimeout(500)
  // Counted once: a retrying check would pass as soon as a wrong notice timed out.
  expect(await page.getByText(/tagged you in a moment/).count()).toBe(0)
  await page.getByRole('tab', { name: /^Moments/ }).click()
  await expect(page.getByRole('button', { name: /My Old Corner/ })).toBeVisible()
})

test('deleting an account signs out here without asking the server to sign out a login it just removed', async ({ page }) => {
  const api = await backend(page)
  // As the hosted server answers once the account is gone.
  await page.route('**/auth/v1/logout**', (route) => {
    api.requests.push('/auth/v1/logout')
    return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: 403, error_code: 'user_not_found', msg: 'User from sub claim in JWT does not exist' }) })
  })
  await page.route('**/storage/v1/object/list/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  await page.getByRole('button', { name: 'Delete account…' }).click()
  const confirm = page.getByRole('group', { name: 'Delete your account?' })
  await confirm.getByLabel('Type DELETE to confirm').fill('DELETE')
  await confirm.getByRole('button', { name: 'Delete account', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Meet people through the things you both love.' }).filter({ visible: true })).toBeVisible()
  expect(api.requests.some((path) => path.startsWith('/rest/v1/rpc/delete_my_account'))).toBe(true)
  expect(await page.evaluate(() => localStorage.getItem('sb-mock-auth-token'))).toBeNull()
  expect(api.requests.filter((path) => path.startsWith('/auth/v1/logout'))).toEqual([])
})

test('a missing space or profile never mentions the demo to someone with a real account', async ({ page }) => {
  await backend(page)
  await page.goto('/space/ended')
  await expect(page.getByText('This space is closed')).toBeVisible()
  await expect(page.locator('main#main')).not.toContainText(/demo/i)
  await page.goto('/profile/00000000-0000-4000-8000-00000000000f')
  await expect(page.getByText('Nobody here')).toBeVisible()
  await expect(page.locator('main#main')).not.toContainText(/demo/i)
})

const SAVE = 'https://mock.supabase.test/rest/v1/rpc/apply_changes'

/** Chess is yours; Film is someone else's. */
async function interestsBackend(page: Page, mine: string[]) {
  const api = await backend(page)
  api.tables.interests.push({ id: 'chess', name: 'Chess', parent_id: null, created_by: ME }, { id: 'film', name: 'Film', parent_id: null, created_by: OTHER })
  api.tables.profiles[0].interest_ids = mine
  const chip = (name: string) => page.getByRole('button', { name, exact: true })
  return { api, chip, remove: chip('Delete interest “Chess”') }
}

for (const where of ['Profile', 'Post'] as const) {
  test(`an interest picked on ${where} while another is being deleted is kept`, async ({ page }) => {
    const { api, chip, remove } = await interestsBackend(page, where === 'Profile' ? ['books', 'chess'] : ['books'])
    let release = () => {}
    const held = new Promise<void>((resolve) => { release = resolve })
    await page.route(SAVE, async (route) => { await held; await route.fallback() })
    await page.goto(where === 'Profile' ? '/profile?tab=interests' : '/post')
    if (where === 'Post') await chip('Chess').click()
    await expect(chip('Chess')).toHaveAttribute('aria-pressed', 'true')

    await remove.click()
    await expect(chip('Chess')).toHaveCount(0)
    await chip('Film').click()
    release()
    await expect(page.getByText('Deleted “Chess”')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Chess' })).toHaveCount(0)
    await expect(chip('Film')).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => api.tables.profiles[0].interest_ids).toEqual(where === 'Profile' ? ['books', 'film'] : ['books'])
    expect(api.tables.interests.map((row) => row.id)).toEqual(['books', 'film'])
    // One save deletes it (and unticks it on Profile); on Profile, the other saves Film.
    expect(api.attempts.map((attempt) => attempt.p_ops.map((op) => `${op.kind} ${op.table}`))).toEqual(
      where === 'Profile' ? [['update profiles', 'delete interests'], ['update profiles']] : [['delete interests']],
    )
  })
}

test('when the server refuses to delete an interest, it comes back still ticked, with a reason', async ({ page }) => {
  const { api, chip, remove } = await interestsBackend(page, ['books', 'chess'])
  await page.route(SAVE, (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: '40001', message: 'Interest is in use' }) }))
  await page.goto('/profile?tab=interests')
  await remove.click()
  await expect(page.getByText('That interest wasn’t deleted. It may be in use, or your profile may have changed.')).toBeVisible()
  await expect(chip('Chess')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Deleted “Chess”')).toHaveCount(0)
  expect(api.tables.profiles[0].interest_ids).toEqual(['books', 'chess'])
})
