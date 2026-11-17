import { beforeEach, describe, expect, it, vi } from 'vitest'

/** Minimal stand-ins for the browser, so the storage layer can be tested without a DOM. */
class FakeStorage {
  private items = new Map<string, string>()
  failWrites = false
  getItem(key: string): string | null {
    return this.items.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('QuotaExceededError')
    this.items.set(key, value)
  }
  removeItem(key: string): void {
    this.items.delete(key)
  }
}

let local: FakeStorage
let session: FakeStorage
let replaced: string[]

async function boot(href = 'http://localhost/') {
  replaced = []
  vi.stubGlobal('localStorage', local)
  vi.stubGlobal('sessionStorage', session)
  vi.stubGlobal('window', {
    location: { href },
    history: { replaceState: (_state: unknown, _title: string, url: URL) => replaced.push(String(url)) },
    addEventListener: () => undefined,
  })
  vi.resetModules()
  const demo = await import('../demo')
  demo.startDemo()
  const store = await import('../store')
  return { ...store, switchUser: demo.switchUser, resetDemo: demo.resetDemo }
}

beforeEach(() => {
  local = new FakeStorage()
  session = new FakeStorage()
})

describe('store', () => {
  it('seeds the demo data on first load and saves it', async () => {
    const store = await boot()
    expect(store.getDb().profiles.length).toBeGreaterThanOrEqual(18)
    expect(local.getItem('moment.db')).not.toBeNull()
    expect(store.getUserId()).toBe('maya')
  })

  it('reloads what was saved, including changes', async () => {
    const first = await boot()
    expect(first.dispatch({ type: 'toggleSave', userId: 'maya', momentId: 'alex-corner' })).toBe('saved')
    const second = await boot()
    expect(second.getDb().saves.some((save) => save.momentId === 'alex-corner')).toBe(true)
  })

  it('falls back to fresh demo data when storage holds something unreadable', async () => {
    local.setItem('moment.db', '{"version":1,"profiles":"not a list"}')
    const store = await boot()
    expect(store.getDb().moments.length).toBeGreaterThanOrEqual(60)
    local.setItem('moment.db', 'not json at all')
    expect((await boot()).getDb().moments.length).toBeGreaterThanOrEqual(60)
  })

  it('changes nothing when a save fails, so the screen never shows unsaved data', async () => {
    const store = await boot()
    const before = store.getDb()
    local.failWrites = true
    expect(store.dispatch({ type: 'toggleSave', userId: 'maya', momentId: 'alex-corner' })).toBe('failed')
    expect(store.getDb()).toBe(before)
    expect(store.resetDemo()).toBe(false)
  })

  it('opens as the person named in ?as= and remembers them for this tab', async () => {
    const store = await boot('http://localhost/connections?as=alex')
    expect(store.getUserId()).toBe('alex')
    expect(replaced[0]).toBe('http://localhost/connections')
    expect(session.getItem('moment.user')).toBe('alex')
    expect((await boot()).getUserId()).toBe('alex')
  })

  it('ignores people who do not exist', async () => {
    const store = await boot('http://localhost/?as=nobody')
    expect(store.getUserId()).toBe('maya')
    store.switchUser('ghost')
    expect(store.getUserId()).toBe('maya')
    store.switchUser('nia')
    expect(store.getUserId()).toBe('nia')
  })

  it('resets to the starting point', async () => {
    const store = await boot()
    store.dispatch({ type: 'toggleSave', userId: 'maya', momentId: 'alex-corner' })
    expect(store.resetDemo()).toBe(true)
    expect(store.getDb().saves.some((save) => save.momentId === 'alex-corner')).toBe(false)
  })

  it('makes unique ids', async () => {
    const store = await boot()
    const ids = new Set(Array.from({ length: 200 }, () => store.newId('x')))
    expect(ids.size).toBe(200)
  })
})
