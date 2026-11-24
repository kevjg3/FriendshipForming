import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { SUPABASE_KEY as key, SUPABASE_URL as url } from './config'

/** Connection to the hosted backend (Supabase). */

let client: SupabaseClient | null = null

export function supabase(): SupabaseClient {
  if (!client) {
    if (!url || !key) throw new Error('Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.')
    client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  }
  return client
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
