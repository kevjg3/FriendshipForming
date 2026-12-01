import type { Session } from '@supabase/supabase-js'
import { dbSchema, type Db } from '../../data/types'
import type { Action } from '../actions'
import { setPresenceTransport } from '../presence'
import { EMPTY_DB, getDb, getStatus, getUserId, installBackend, newId, receive, setConnectionState, setStatus, setSyncProblem, setUserId, waitForSaves, type Backend } from '../store'
import { toast } from '../../components/ui/Toast'
import { describeError, describeLoadError, forgetDeletedLogin, isNetworkError, supabase } from './client'
import { conflictNotice, isOutOfDate, SaveConflict } from './conflicts'
import { removeAllMyPhotos } from './photos'
import { subscribeLive } from './subscription'
import { liveTransport } from './presence'
import { dbToRows, diffRows, KEYS, rowsToDb, TABLES, type Row, type Rows, type Table } from './rows'
import { WriteQueue } from './writeQueue'

/**
 * Live backend: real accounts in Supabase. Changes show at once and are saved in the background, in
 * order. Changes made by other people arrive over a realtime subscription (the database only sends
 * each person what they are allowed to see) and the data is reloaded; it is also reloaded when the
 * app comes back into view and every so often, in case a live update was missed.
 */
const NEWEST_MOMENTS = 1000
const MESSAGE_PAGE = 100
const QUERY_PAGE = 500
const RELOAD_DEBOUNCE_MS = 150
const SAFETY_RELOAD_MS = 60_000

interface Order {
  column: string
  ascending: boolean
  limit?: number
}

const ORDER: Partial<Record<Table, Order>> = {
  profiles: { column: 'created_at', ascending: true },
  moments: { column: 'created_at', ascending: false, limit: NEWEST_MOMENTS },
  saves: { column: 'created_at', ascending: true },
  spaces: { column: 'created_at', ascending: true },
  space_members: { column: 'created_at', ascending: true },
  connections: { column: 'created_at', ascending: true },
  space_links: { column: 'created_at', ascending: true },
  messages: { column: 'created_at', ascending: false },
  plan_stops: { column: 'time', ascending: true },
}

async function fetchTable(table: Table, spaceId?: string, limit?: number): Promise<Row[]> {
  const order = ORDER[table]
  const rows: Row[] = []
  const maximum = limit ?? order?.limit ?? Infinity
  for (let offset = 0; offset < maximum; offset += QUERY_PAGE) {
    let query = supabase().from(table).select('*')
    // For moments the id is a person: theirs, and the ones they are tagged in.
    if (spaceId) query = table === 'moments' ? query.or(`owner_id.eq.${spaceId},tagged_friend_ids.cs.{${spaceId}}`) : query.eq('space_id', spaceId)
    if (order) query = query.order(order.column, { ascending: order.ascending })
    for (const key of KEYS[table]) if (key !== order?.column) query = query.order(key, { ascending: order?.ascending ?? true })
    const count = Math.min(QUERY_PAGE, maximum - offset)
    const { data, error } = await query.range(offset, offset + count - 1)
    if (error) throw error
    const batch = (data ?? []) as Row[]
    rows.push(...batch)
    if (batch.length < count) break
  }
  return table === 'messages' ? rows.reverse() : rows
}

let rowCache: Rows | null = null
let sessionGeneration = 0
const messageWindows = new Map<string, number>()
const olderMessages = new Map<string, boolean>()
export function hasOlderMessages(spaceId: string): boolean { return olderMessages.get(spaceId) ?? false }
export async function loadOlderMessages(spaceId: string): Promise<void> {
  if (!await waitForSaves()) return
  const actor = getUserId()
  const generation = writeGeneration
  messageWindows.set(spaceId, (messageWindows.get(spaceId) ?? MESSAGE_PAGE) + MESSAGE_PAGE)
  const fresh = await fetchAll(['messages'], new Set([spaceId]))
  if (getUserId() !== actor) return
  if (pendingWrites === 0 && generation === writeGeneration) receive(fresh)
  else scheduleReload(0, ['messages'], spaceId)
}

async function fetchAll(tables: readonly Table[] = TABLES, messageSpaces?: Set<string>): Promise<Db> {
  const account = getUserId()
  const session = sessionGeneration
  const wanted = new Set(rowCache ? tables : TABLES)
  const rows = { ...(rowCache ?? Object.fromEntries(TABLES.map((table) => [table, []]))) } as Rows
  const reads = [...wanted].filter((table) => table !== 'messages')
  await Promise.all(reads.map(async (table) => { rows[table] = await fetchTable(table) }))
  if (wanted.has('moments') && account) {
    const personal = await fetchTable('moments', account, Infinity)
    rows.moments = [...new Map([...rows.moments, ...personal].map((moment) => [moment.id, moment])).values()]
  }
  if (wanted.has('messages') || wanted.has('space_members') || wanted.has('spaces')) {
    const memberSpaces = rows.space_members.filter((member) => member.user_id === account && member.status === 'member').map((member) => String(member.space_id))
    const selected = messageSpaces && rowCache && !wanted.has('spaces') && !wanted.has('space_members') ? memberSpaces.filter((id) => messageSpaces.has(id)) : memberSpaces
    const loaded = await Promise.all(selected.map(async (spaceId) => {
      const count = messageWindows.get(spaceId) ?? MESSAGE_PAGE
      const messages = await fetchTable('messages', spaceId, count + 1)
      if (session === sessionGeneration) olderMessages.set(spaceId, messages.length > count)
      return messages.slice(-count)
    }))
    rows.messages = [...rows.messages.filter((message) => memberSpaces.includes(String(message.space_id)) && !selected.includes(String(message.space_id))), ...loaded.flat()]
  }
  // Discovery has a bounded newest window; your own, tagged, saved, connected and attached moments remain available.
  const referenced = new Set([
    ...rows.saves.map((r) => r.moment_id), ...rows.space_nodes.map((r) => r.moment_id),
    ...rows.connections.flatMap((r) => [r.from_moment, r.to_moment]),
    ...rows.space_links.flatMap((r) => [r.a, r.b]), ...rows.messages.map((r) => r.moment_id), ...rows.plan_stops.map((r) => r.moment_id),
  ].filter((id): id is string => typeof id === 'string'))
  const present = new Set(rows.moments.map((moment) => moment.id))
  const missing = [...referenced].filter((id) => !present.has(id))
  for (let offset = 0; offset < missing.length; offset += 100) {
    const { data, error } = await supabase().from('moments').select('*').in('id', missing.slice(offset, offset + 100))
    if (error) throw error
    rows.moments = [...rows.moments, ...(data ?? []) as Row[]]
  }
  const parsed = dbSchema.safeParse(rowsToDb(rows))
  if (!parsed.success) throw new Error('The server sent data this version of the app cannot read. Try reloading the page.')
  if (session !== sessionGeneration || account !== getUserId()) throw new Error('The account changed while loading.')
  rowCache = rows
  return parsed.data
}

/* ── Saving ─────────────────────────────────────────────────────────────────────────────────────── */

async function write(prev: Db, next: Db, action: Action, requestId: string): Promise<void> {
  if (action.type === 'leaveGroup') {
    const { error } = await supabase().rpc('leave_group', { p_space: action.spaceId, p_successor: action.successorId, p_request: requestId })
    if (error) throw error
    return
  }
  // Deleting a moment or ending a connection also removes rows that belong to the other person,
  // so the server does it in one step (the table rules would refuse those rows from here).
  if (action.type === 'deleteMoment') {
    const { error } = await supabase().rpc('delete_moment', { p_moment: action.momentId, p_request: requestId })
    if (error) throw error
    return
  }
  if (action.type === 'endConnection') {
    const { error } = await supabase().rpc('end_connection', { p_space: action.spaceId, p_request: requestId })
    if (error) throw error
    return
  }
  if (action.type === 'respondConnection' && action.accept) {
    // Accepting creates rows that belong to both people, so the server does it in one step.
    const space = next.spaces.find((item) => item.id === action.spaceId)
    const opening = next.messages.find((message) => message.id === `${action.spaceId}-sys0`)?.body ?? ''
    const { error } = await supabase().rpc('accept_connection', {
      p_connection: action.connectionId,
      p_space: action.spaceId,
      p_interest_ids: space?.interestIds ?? [],
      p_opening: opening,
    })
    if (error) throw error
    return
  }
  // Event triggers produce authoritative system messages in the same transaction as the change.
  const ops = diffRows(dbToRows(prev), dbToRows(next)).filter((op) => !(op.table === 'messages' && op.kind === 'insert' && op.row.system))
  const plans = prev.plans.filter((plan) => next.plans.some((changed) => changed.id === plan.id && (changed.revision ?? 0) !== (plan.revision ?? 0))).map((plan) => ({ id: plan.id, revision: plan.revision ?? 0 }))
  if (ops.length === 0 && plans.length === 0) return
  const { error } = await supabase().rpc('apply_changes', { p_id: requestId, p_ops: ops, p_plans: plans })
  if (error) throw error
}

let pendingWrites = 0
/** Bumped by every local change, so a reload that started before it cannot overwrite it. */
let writeGeneration = 0
/** A save that failed for lack of a connection, retried by itself once the connection is back. */
let retryWhenOnline: (() => void) | null = null

function retrySaves(): void {
  retryWhenOnline = null
  setSyncProblem(null)
  queue.retry()
}

/** Every save carries the same request id on a retry, so trying again can never save twice. */
function retryPendingSaves(): void {
  retryWhenOnline?.()
}

const queue = new WriteQueue((error) => {
  const offline = isNetworkError(error)
  retryWhenOnline = offline ? retrySaves : null
  const next = offline ? ' We’ll try again when you’re back online.' : ''
  setSyncProblem(`${describeError(error)} This save could not be confirmed.${next}`, retrySaves, () => {
    retryWhenOnline = null
    setSyncProblem(null)
    setStatus('loading')
    queue.discard()
    void waitForSaves().then(() => loadEverything())
  })
}, {
  isSkippable: (error) => error instanceof SaveConflict,
  onSkip: (error) => {
    // Show what everyone else now sees; the reload waits for any saves still in the queue.
    scheduleReload(0, TABLES)
    const notice = conflictNotice(error)
    if (notice) toast.info(notice)
  },
})

const backend: Backend = {
  mode: 'live',
  latest: () => null,
  persist: (prev, next, action) => {
    if (action.type === 'reset') return false
    const actor = getUserId()
    const requestId = newId('save')
    pendingWrites += 1
    writeGeneration += 1
    const touched = new Set(diffRows(dbToRows(prev), dbToRows(next)).map((op) => op.table))
    if (prev.plans !== next.plans) touched.add('plans')
    if (['createGroup', 'respondInvite', 'respondJoin', 'leaveGroup', 'removeMember', 'proposePlan', 'reopenPlan', 'cancelPlan', 'archivePlan', 'setRsvp', 'updatePlan', 'updateStop', 'addStop', 'removeStop', 'reorderStops'].includes(action.type)) touched.add('messages')
    scheduleReload(RELOAD_DEBOUNCE_MS, action.type === 'deleteMoment' || action.type === 'endConnection' ? TABLES : [...touched])
    return queue.enqueue(async () => {
      if (actor !== getUserId()) throw new Error('Your account changed. Discard these changes and try again.')
      try { await write(prev, next, action, requestId) }
      catch (error) { throw isOutOfDate(error) ? new SaveConflict(action.type) : error }
    }).then((saved) => {
      if (saved && pendingWrites === 1) updateReadiness()
      return saved
    }).finally(() => {
        pendingWrites -= 1
        if (pendingWrites === 0) scheduleReload(0, [])
      })
  },
}

/* ── Reloading ──────────────────────────────────────────────────────────────────────────────────── */

let reloadWanted = false
let reloading = false
let reloadTimer: number | undefined
const dirtyTables = new Set<Table>()
const dirtySpaces = new Set<string>()
let allMessageSpaces = false

function scheduleReload(delay = RELOAD_DEBOUNCE_MS, tables: readonly Table[] = TABLES, spaceId?: string): void {
  if (!getUserId()) return
  tables.forEach((table) => dirtyTables.add(table))
  if (tables.includes('messages')) {
    if (spaceId) dirtySpaces.add(spaceId)
    else allMessageSpaces = true
  }
  reloadWanted = true
  window.clearTimeout(reloadTimer)
  reloadTimer = window.setTimeout(() => void reload(), delay)
}

async function reload(): Promise<void> {
  // Wait for this device's own saves to finish first, so they are not briefly undone on screen.
  if (pendingWrites > 0 || reloading || !reloadWanted) return
  reloadWanted = false
  reloading = true
  const generation = writeGeneration
  const session = sessionGeneration
  const tables = [...dirtyTables]
  const spaces = allMessageSpaces ? undefined : new Set(dirtySpaces)
  dirtyTables.clear(); dirtySpaces.clear(); allMessageSpaces = false
  try {
    const fresh = await fetchAll(tables, spaces)
    if (session !== sessionGeneration) return
    if (pendingWrites === 0 && generation === writeGeneration) receive(fresh)
    else scheduleReload()
  } catch {
    // Keep the last snapshot and retry on the next focus or safety refresh.
  } finally {
    reloading = false
    if (reloadWanted) scheduleReload(RELOAD_DEBOUNCE_MS, [])
    updateReadiness()
  }
}

/** Ready once the signed-in person has a profile; until then they finish signing up. */
function updateReadiness(): void {
  const status = getStatus().status
  if (status !== 'ready' && status !== 'needsProfile') return
  const hasProfile = getDb().profiles.some((profile) => profile.id === getUserId())
  setStatus(hasProfile ? 'ready' : 'needsProfile')
}

let subscription: ReturnType<typeof subscribeLive> | null = null

function startRealtime(): void {
  stopRealtime()
  subscription = subscribeLive(() => {
    const channel = supabase().channel('database-changes')
    for (const table of TABLES) channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
      const row = (payload.new ?? {}) as Row
      scheduleReload(RELOAD_DEBOUNCE_MS, [table], typeof row.space_id === 'string' ? row.space_id : undefined)
    })
    return channel
  }, (state) => {
    if (state === 'SUBSCRIBED') { setConnectionState('connected'); retryPendingSaves(); scheduleReload() }
    else setConnectionState('reconnecting')
  })
}

function stopRealtime(): void {
  subscription?.close()
  subscription = null
  setConnectionState('connecting')
}

/* ── Signing in and out ─────────────────────────────────────────────────────────────────────────── */

let sessionUserId = ''
let sessionEmail = ''

export function accountEmail(): string {
  return sessionEmail
}

async function loadEverything(): Promise<void> {
  const session = sessionGeneration
  setStatus('loading')
  try {
    const fresh = await fetchAll()
    if (session !== sessionGeneration) return
    receive(fresh)
    startRealtime()
    if (getStatus().status !== 'recovering') setStatus(fresh.profiles.some((profile) => profile.id === getUserId()) ? 'ready' : 'needsProfile')
  } catch (error: unknown) {
    if (session === sessionGeneration) setStatus('error', describeLoadError(error))
  }
}

async function applySession(session: Session | null): Promise<void> {
  const id = session?.user.id ?? ''
  sessionEmail = session?.user.email ?? ''
  if (!id) {
    sessionGeneration += 1
    retryWhenOnline = null
    queue.discard()
    setSyncProblem(null)
    rowCache = null; messageWindows.clear(); olderMessages.clear()
    sessionUserId = ''
    stopRealtime()
    receive(EMPTY_DB)
    setUserId('')
    setStatus('signedOut')
    return
  }
  if (id === sessionUserId) return
  sessionGeneration += 1
  retryWhenOnline = null
  queue.discard()
  setSyncProblem(null)
  rowCache = null; messageWindows.clear(); olderMessages.clear()
  sessionUserId = id
  setUserId(id)
  await loadEverything()
}

export function startLive(): void {
  setPresenceTransport(liveTransport)
  installBackend(backend, EMPTY_DB)
  setStatus('loading')
  supabase().auth.onAuthStateChange((event, session) => {
    if (event === 'TOKEN_REFRESHED') return
    // Supabase asks that its own calls not be awaited inside this callback.
    window.setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY' && session) {
        if (sessionUserId !== session.user.id) {
          sessionGeneration += 1
          retryWhenOnline = null
          queue.discard()
          setSyncProblem(null)
          rowCache = null; messageWindows.clear(); olderMessages.clear()
          receive(EMPTY_DB)
        }
        sessionUserId = session.user.id
        sessionEmail = session.user.email ?? ''
        setUserId(session.user.id)
        setStatus('recovering')
      } else void applySession(session)
    }, 0)
  })
  // Coming back to the app: catch up at once, before the first tap acts on an old screen.
  window.addEventListener('focus', () => scheduleReload(0))
  window.addEventListener('online', () => {
    // A brief network interruption can leave the same socket joined, with no new join event.
    if (subscription?.channel?.state === 'joined' && supabase().realtime.isConnected()) setConnectionState('connected')
    retryPendingSaves()
    scheduleReload(0)
  })
  window.addEventListener('offline', () => setConnectionState('reconnecting'))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    retryPendingSaves()
    scheduleReload(0)
  })
  window.setInterval(() => {
    if (document.visibilityState === 'visible') scheduleReload()
  }, SAFETY_RELOAD_MS)
}

/* ── Account actions used by the sign-in screens ────────────────────────────────────────────────── */

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase().auth.signInWithPassword({ email, password })
  return error ? (/invalid login/i.test(error.message) ? 'That email and password do not match.' : error.message) : null
}

/** Returns an error, or whether the person must confirm their email before signing in. */
export async function signUp(email: string, password: string): Promise<{ error: string | null; confirmEmail: boolean }> {
  const destination = new URL('https://friendship-forming-app.vercel.app/')
  const { pathname, search } = window.location
  if (/^\/connect\/[^/]+$/.test(pathname)) {
    destination.pathname = pathname
    destination.search = search
  }
  const { data, error } = await supabase().auth.signUp({ email, password, options: { emailRedirectTo: destination.href } })
  if (error) return { error: /registered/i.test(error.message) ? 'There is already an account with that email. Sign in instead.' : error.message, confirmEmail: false }
  return { error: null, confirmEmail: !data.session }
}

export async function sendPasswordReset(email: string): Promise<string | null> {
  const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
  return error ? error.message : null
}

export async function completePasswordRecovery(password: string): Promise<string | null> {
  try {
    const { error } = await supabase().auth.updateUser({ password })
    if (error) return error.message
    await loadEverything()
    return null
  } catch (error) { return describeError(error) }
}

export async function signOut(): Promise<void> {
  await supabase().auth.signOut()
}

/**
 * Delete the signed-in account for good. Photos go first (storage is not reached by the database's
 * cascades); a photo that cannot be removed does not stop the account from being deleted.
 * Returns a message for the person if the account itself could not be deleted.
 */
export async function deleteAccount(): Promise<string | null> {
  await waitForSaves()
  const db = getDb()
  const me = getUserId()
  const known = [...db.moments.filter((moment) => moment.ownerId === me).map((moment) => moment.photo), db.profiles.find((profile) => profile.id === me)?.avatar ?? '']
  const leftover = await removeAllMyPhotos(known)
  const { error } = await supabase().rpc('delete_my_account')
  if (error) return describeError(error)
  if (leftover > 0) toast.info('Your account is deleted. A few photos could not be removed yet; they are no longer linked to you.')
  await forgetDeletedLogin()
  return null
}
