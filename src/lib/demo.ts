import { DEFAULT_USER_ID } from '../data/people'
import { buildSeed, SEED_VERSION } from '../data/seed'
import { dbSchema, type Db, type Id } from '../data/types'
import { dispatch, getDb, installBackend, receive, setStatus, setUserId, type Backend } from './store'

/**
 * Demo backend: sample people and moments saved in this browser, shared live between its tabs.
 * Used when no Supabase project is configured (local development, tests, offline demos).
 * Anyone can step into any sample person; there are no passwords.
 */
const DB_KEY = 'moment.db'
const USER_KEY = 'moment.user'
const SYNC_CHANNEL = 'moment.sync'

/** The last copy this tab read or wrote, to notice when another tab has saved something newer. */
let lastRaw: string | null = null

function readStored(): Db | null {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (!raw) return null
    const parsed = dbSchema.safeParse(JSON.parse(raw))
    if (!parsed.success || parsed.data.version !== SEED_VERSION) return null
    lastRaw = raw
    return parsed.data
  } catch {
    // Unreadable or blocked storage: fall back to a fresh seed rather than crash on load.
    return null
  }
}

function write(next: Db): boolean {
  try {
    const raw = JSON.stringify(next)
    localStorage.setItem(DB_KEY, raw)
    lastRaw = raw
    return true
  } catch {
    return false
  }
}

const backend: Backend = {
  mode: 'demo',
  latest: () => {
    try {
      const raw = localStorage.getItem(DB_KEY)
      return raw !== null && raw !== lastRaw ? readStored() : null
    } catch {
      return null
    }
  },
  persist: (_prev, next) => {
    if (!write(next)) return false
    // The store shows the change right after this returns; other tabs pick it up from storage.
    queueMicrotask(announceChange)
    return true
  },
}

function knownUser(candidate: string | null): candidate is string {
  return candidate !== null && getDb().profiles.some((profile) => profile.id === candidate)
}

function initialUser(): Id {
  const url = new URL(window.location.href)
  const requested = url.searchParams.get('as')
  if (knownUser(requested)) {
    url.searchParams.delete('as')
    window.history.replaceState(null, '', url)
    try {
      sessionStorage.setItem(USER_KEY, requested)
    } catch {
      // Private mode without storage: the choice simply lasts until reload.
    }
    return requested
  }
  try {
    const stored = sessionStorage.getItem(USER_KEY)
    if (knownUser(stored)) return stored
  } catch {
    // Fall through to the default person.
  }
  return DEFAULT_USER_ID
}

export function startDemo(): void {
  let initial = readStored()
  if (!initial) {
    initial = buildSeed(Date.now())
    write(initial)
  }
  installBackend(backend, initial)
  setUserId(initialUser())
  setStatus('ready')

  const adopt = () => {
    const stored = readStored()
    if (stored) receive(stored)
  }
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(SYNC_CHANNEL)
    channel.addEventListener('message', adopt)
    syncChannel = channel
  }
  window.addEventListener('storage', (event) => {
    if (event.key === DB_KEY) adopt()
  })
}

let syncChannel: BroadcastChannel | null = null

/** Tell this browser's other tabs that something changed. */
export function announceChange(): void {
  syncChannel?.postMessage('changed')
}

/** Step into another sample person, in this tab only. */
export function switchUser(next: Id): void {
  if (!knownUser(next)) return
  try {
    sessionStorage.setItem(USER_KEY, next)
  } catch {
    // See above: non-persistent is acceptable here.
  }
  setUserId(next)
}

export function resetDemo(): boolean {
  return dispatch({ type: 'reset', db: buildSeed(Date.now()) }) === 'saved'
}
