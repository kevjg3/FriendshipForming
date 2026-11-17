import type { RealtimeChannel, Session } from '@supabase/supabase-js'
import { toast } from '../../components/ui/Toast'
import { dbSchema, type Db } from '../../data/types'
import type { Action } from '../actions'
import { setPresenceTransport } from '../presence'
import { EMPTY_DB, getDb, getStatus, getUserId, installBackend, receive, setStatus, setUserId, type Backend } from '../store'
import { describeError, supabase } from './client'
import { liveTransport } from './presence'
import { dbToRows, diffRows, rowsToDb, TABLES, type Op, type Row, type Rows, type Table } from './rows'

/**
 * Live backend: real accounts in Supabase. Changes show at once and are saved in the background, in
 * order. Changes made by other people arrive over a realtime subscription (the database only sends
 * each person what they are allowed to see) and the data is reloaded; it is also reloaded when the
 * app comes back into view and every so often, in case a live update was missed.
 */
const NEWEST_MOMENTS = 1000
const NEWEST_MESSAGES = 2000
const RELOAD_DEBOUNCE_MS = 150
const SAFETY_RELOAD_MS = 20_000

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
  messages: { column: 'created_at', ascending: false, limit: NEWEST_MESSAGES },
  plan_stops: { column: 'time', ascending: true },
}

async function fetchTable(table: Table): Promise<Row[]> {
  const order = ORDER[table]
  const base = supabase().from(table).select('*')
  const ordered = order ? base.order(order.column, { ascending: order.ascending }) : base
  const { data, error } = await (order?.limit ? ordered.limit(order.limit) : ordered)
  if (error) throw error
  const rows = (data ?? []) as Row[]
  // The newest messages were fetched; the chat reads oldest first.
  return table === 'messages' ? rows.reverse() : rows
}

async function fetchAll(): Promise<Db> {
  const results = await Promise.all(TABLES.map(fetchTable))
  const rows = Object.fromEntries(TABLES.map((table, index) => [table, results[index]])) as Rows
  const parsed = dbSchema.safeParse(rowsToDb(rows))
  if (!parsed.success) throw new Error('The server sent data this version of the app cannot read. Try reloading the page.')
  return parsed.data
}

/* ── Saving ─────────────────────────────────────────────────────────────────────────────────────── */

async function run(op: Op): Promise<void> {
  const table = supabase().from(op.table)
  if (op.kind === 'insert') {
    // Two people can start the same interest at once; the second one simply uses the first.
    const { error } = op.table === 'interests' ? await table.upsert(op.row, { onConflict: 'id', ignoreDuplicates: true }) : await table.insert(op.row)
    if (error) throw error
    return
  }
  const { error } = op.kind === 'update' ? await table.update(op.changes).match(op.key) : await table.delete().match(op.key)
  if (error) throw error
}

async function write(prev: Db, next: Db, action: Action): Promise<void> {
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
  for (const op of diffRows(dbToRows(prev), dbToRows(next))) await run(op)
}

let chain: Promise<void> = Promise.resolve()
let pendingWrites = 0
/** Bumped by every local change, so a reload that started before it cannot overwrite it. */
let writeGeneration = 0

const backend: Backend = {
  mode: 'live',
  latest: () => null,
  persist: (prev, next, action) => {
    if (action.type === 'reset') return false
    pendingWrites += 1
    writeGeneration += 1
    chain = chain
      .then(() => write(prev, next, action))
      .catch((error: unknown) => {
        toast.error(describeError(error))
        reloadWanted = true
      })
      .finally(() => {
        pendingWrites -= 1
        if (pendingWrites === 0 && reloadWanted) scheduleReload(0)
        updateReadiness()
      })
    updateReadiness()
    return true
  },
}

/* ── Reloading ──────────────────────────────────────────────────────────────────────────────────── */

let reloadWanted = false
let reloading = false
let reloadTimer: number | undefined

function scheduleReload(delay = RELOAD_DEBOUNCE_MS): void {
  if (!getUserId()) return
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
  try {
    const fresh = await fetchAll()
    if (pendingWrites === 0 && generation === writeGeneration) receive(fresh)
    else reloadWanted = true
  } catch {
    // Keep showing what we have; the next reload will try again.
  } finally {
    reloading = false
    if (reloadWanted) scheduleReload()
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

let channel: RealtimeChannel | null = null

function startRealtime(): void {
  stopRealtime()
  let next = supabase().channel('database-changes')
  for (const table of TABLES) next = next.on('postgres_changes', { event: '*', schema: 'public', table }, () => scheduleReload())
  channel = next.subscribe((state) => {
    if (state === 'SUBSCRIBED') scheduleReload()
  })
}

function stopRealtime(): void {
  if (channel) void supabase().removeChannel(channel)
  channel = null
}

/* ── Signing in and out ─────────────────────────────────────────────────────────────────────────── */

let sessionUserId = ''
let sessionEmail = ''

export function accountEmail(): string {
  return sessionEmail
}

export async function loadEverything(): Promise<void> {
  setStatus('loading')
  try {
    const fresh = await fetchAll()
    receive(fresh)
    startRealtime()
    setStatus(fresh.profiles.some((profile) => profile.id === getUserId()) ? 'ready' : 'needsProfile')
  } catch (error: unknown) {
    setStatus('error', describeError(error))
  }
}

async function applySession(session: Session | null): Promise<void> {
  const id = session?.user.id ?? ''
  sessionEmail = session?.user.email ?? ''
  if (!id) {
    sessionUserId = ''
    stopRealtime()
    receive(EMPTY_DB)
    setUserId('')
    setStatus('signedOut')
    return
  }
  if (id === sessionUserId) return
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
    window.setTimeout(() => void applySession(session), 0)
  })
  window.addEventListener('focus', () => scheduleReload())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleReload()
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
  const { data, error } = await supabase().auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
  if (error) return { error: /registered/i.test(error.message) ? 'There is already an account with that email. Sign in instead.' : error.message, confirmEmail: false }
  return { error: null, confirmEmail: !data.session }
}

export async function sendPasswordReset(email: string): Promise<string | null> {
  const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` })
  return error ? error.message : null
}

export async function signOut(): Promise<void> {
  await supabase().auth.signOut()
}
