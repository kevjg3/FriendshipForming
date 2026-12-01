import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { SUPABASE_KEY as key, SUPABASE_URL as url } from './config'

/** Connection to the hosted backend (Supabase). */

let client: SupabaseClient | null = null

/** Where the login is kept. The same name Supabase uses by default: a different one would sign everyone out. */
const sessionKey = (projectUrl: string): string => `sb-${new URL(projectUrl).hostname.split('.')[0]}-auth-token`

export function supabase(): SupabaseClient {
  if (!client) {
    if (!url || !key) throw new Error('Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.')
    client = createClient(url, key, { auth: { storageKey: sessionKey(url), persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  }
  return client
}

/**
 * Sign out here after the account is deleted. Even a local sign-out asks the server to end the login,
 * which fails (403) once the login is gone. With nothing stored, Supabase skips that request and still
 * tells every open tab.
 */
export async function forgetDeletedLogin(): Promise<void> {
  const auth = supabase().auth
  try {
    if (url) localStorage.removeItem(sessionKey(url))
  } catch {
    // Site data is blocked, so the login is only in memory: signing out below still clears it.
  }
  await auth.signOut({ scope: 'local' })
}

interface ErrorLike {
  message?: string
  code?: string
}

/** The request never reached the server (or it was unreachable), so trying again later can succeed. */
export function isNetworkError(error: unknown): boolean {
  const { message = '' } = (typeof error === 'object' && error !== null ? error : {}) as ErrorLike
  return /fetch|network/i.test(message)
}

/** Loading needs a setup explanation when the frontend is ahead of the database schema. */
export function describeLoadError(error: unknown): string {
  const { message = '', code = '' } = (typeof error === 'object' && error !== null ? error : {}) as ErrorLike
  if (['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42703'].includes(code) || /could not find.*schema cache|relation .* does not exist/i.test(message)) {
    return 'This app needs a database update before it can open. Ask the project owner to finish setup, then try again.'
  }
  if (isNetworkError(error)) return "Couldn't load the app. Check your connection and try again."
  return message ? `Couldn't load the app: ${message}` : "Couldn't load the app. Please try again."
}

/** A server or network error, in words a person can act on. */
export function describeError(error: unknown): string {
  const { message = '', code = '' } = (typeof error === 'object' && error !== null ? error : {}) as ErrorLike
  if (code === '42501' || /row-level security|permission denied/i.test(message)) return "You can't do that here. The page has been refreshed."
  if (code === 'P0001' || /no longer pending/i.test(message)) return 'That request was already answered or withdrawn.'
  if (code === 'P0002') return 'That request is no longer there.'
  if (code === '23505') return 'That already exists.'
  if (code === '23514') return 'Some of that is too long or not allowed.'
  if (code === '40001') return 'Someone changed this while you were editing. Discard this save, then try your edit again.'
  if (isNetworkError(error)) return "Couldn't reach the server. Check your connection and try again."
  return message ? `Couldn't save that: ${message}` : "Couldn't save that. Please try again."
}
