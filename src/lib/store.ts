import { useSyncExternalStore } from 'react'
import type { Db, Id, Profile } from '../data/types'
import { reduce, type Action } from './actions'
import { registerInterests } from './interests'

/**
 * The app's data, whichever backend holds it. Screens read with the hooks below and change things
 * only with `dispatch` (through `act`). A backend decides where changes are saved:
 *   - demo (`demo.ts`): this browser only, shared between its tabs, with sample people;
 *   - live (`live/backend.ts`): real accounts in Supabase, updating live for everyone involved.
 */
export type Mode = 'demo' | 'live'
export type DispatchResult = 'saved' | 'pending' | 'noop' | 'failed'
export type AppStatus = 'loading' | 'signedOut' | 'needsProfile' | 'recovering' | 'ready' | 'error'

export interface Backend {
  readonly mode: Mode
  /** A newer copy saved elsewhere (another tab), to apply before a change is made on top of it. */
  latest: () => Db | null
  /**
   * Save one change. The demo backend saves synchronously and returns false if it could not, so the
   * change is never shown. The live backend shows it at once, saves in the background, and if the
   * server refuses, says why and reloads the true state.
   */
  persist: (prev: Db, next: Db, action: Action) => boolean | Promise<boolean>
}

type Listener = () => void

export const EMPTY_DB: Db = {
  version: 0, profiles: [], interests: [], moments: [], reactions: [], comments: [], saves: [], connections: [], spaces: [], spaceNodes: [],
  spaceLinks: [], messages: [], plans: [], planStops: [], readMarkers: [], blocks: [], reports: [],
}

let db: Db = EMPTY_DB
let backend: Backend | null = null
let userId: Id = ''
let status: { status: AppStatus; error: string | null } = { status: 'loading', error: null }
const dbListeners = new Set<Listener>()
const userListeners = new Set<Listener>()
const statusListeners = new Set<Listener>()
const syncListeners = new Set<Listener>()
const saves = new Set<Promise<boolean>>()
let sync = { pending: 0, connection: 'connecting' as 'connecting' | 'connected' | 'reconnecting', problem: null as string | null, retry: null as (() => void) | null, discard: null as (() => void) | null }

export function setConnectionState(connection: typeof sync.connection): void {
  if (sync.connection === connection) return
  sync = { ...sync, connection }
  emit(syncListeners)
}

export function setSyncProblem(problem: string | null, retry: (() => void) | null = null, discard: (() => void) | null = null): void {
  sync = { ...sync, problem, retry, discard }
  emit(syncListeners)
}

/** Success notices wait for the writes they describe, including a retry after a network failure. */
export async function waitForSaves(): Promise<boolean> {
  return (await Promise.all(saves)).every(Boolean)
}

const emit = (listeners: Set<Listener>) => listeners.forEach((listener) => listener())

/* ── Used by backends ──────────────────────────────────────────────────────────────────────────── */

export function installBackend(next: Backend, initial: Db): void {
  backend = next
  receive(initial)
}

/** Replace the data with a newer copy (another tab, another person, or the server's truth). */
export function receive(next: Db): void {
  if (next === db) return
  if (next.interests !== db.interests) registerInterests(next.interests)
  db = next
  emit(dbListeners)
}

export function setUserId(next: Id): void {
  if (next === userId) return
  userId = next
  emit(userListeners)
}

export function setStatus(next: AppStatus, error: string | null = null): void {
  if (status.status === next && status.error === error) return
  status = { status: next, error }
  emit(statusListeners)
}

/* ── Used by screens ───────────────────────────────────────────────────────────────────────────── */

export function getMode(): Mode {
  return backend?.mode ?? 'demo'
}

export function getStatus(): { status: AppStatus; error: string | null } {
  return status
}

export function getDb(): Db {
  return db
}

export function getUserId(): Id {
  return userId
}

/** Apply one change. 'noop' means the change no longer applies (for example a request already answered). */
function apply(action: Action): { result: DispatchResult; saved: Promise<boolean> } {
  const immediate = (result: DispatchResult) => ({ result, saved: Promise.resolve(result === 'saved') })
  if (!backend || sync.problem) return immediate('failed')
  const newer = backend.latest()
  if (newer) receive(newer)
  const prev = db
  const next = reduce(prev, action)
  if (next === prev) return immediate('noop')
  if (backend.mode === 'demo') {
    if (!backend.persist(prev, next, action)) return immediate('failed')
    receive(next)
    return immediate('saved')
  }
  receive(next)
  let operation: boolean | Promise<boolean>
  try { operation = backend.persist(prev, next, action) }
  catch { receive(prev); return immediate('failed') }
  const saved = Promise.resolve(operation).catch(() => false)
  saves.add(saved)
  sync = { ...sync, pending: saves.size }
  emit(syncListeners)
  void saved.then(() => {
    saves.delete(saved)
    sync = { ...sync, pending: saves.size }
    emit(syncListeners)
  })
  return { result: 'pending', saved }
}

export function dispatch(action: Action): DispatchResult { return apply(action).result }

export async function dispatchConfirmed(action: Action): Promise<DispatchResult> {
  const change = apply(action)
  return change.result === 'pending' ? await change.saved ? 'saved' : 'failed' : change.result
}

const subscribe = (listeners: Set<Listener>) => (listener: Listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const subscribeDb = subscribe(dbListeners)
const subscribeUser = subscribe(userListeners)
const subscribeStatus = subscribe(statusListeners)

export function useDb(): Db {
  return useSyncExternalStore(subscribeDb, getDb)
}

export function useUserId(): Id {
  return useSyncExternalStore(subscribeUser, getUserId)
}

export function useAppStatus(): { status: AppStatus; error: string | null } {
  return useSyncExternalStore(subscribeStatus, () => status)
}

export function useSyncState() { return useSyncExternalStore(subscribe(syncListeners), () => sync) }
export function getSyncState() { return sync }

const NOBODY: Profile = { id: '', name: '', avatar: '', neighborhood: '', bio: '', interestIds: [] }

/** The person using the app. Screens that need it render only once the app is ready, so this is always someone real. */
export function useMe(): Profile {
  const snapshot = useDb()
  const id = useUserId()
  return snapshot.profiles.find((profile) => profile.id === id) ?? NOBODY
}

let counter = 0

/** Unique id for records created on this device. */
export function newId(prefix: string): Id {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}${Math.random().toString(36).slice(2, 8)}`
}
