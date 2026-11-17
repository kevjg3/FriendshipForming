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

/** A server or network error, in words a person can act on. */
export function describeError(error: unknown): string {
  const { message = '', code = '' } = (typeof error === 'object' && error !== null ? error : {}) as ErrorLike
  if (code === '42501' || /row-level security|permission denied/i.test(message)) return "You can't do that here. The page has been refreshed."
  if (code === 'P0001' || /no longer pending/i.test(message)) return 'That request was already answered or withdrawn.'
  if (code === 'P0002') return 'That request is no longer there.'
  if (code === '23505') return 'That already exists.'
  if (code === '23514') return 'Some of that is too long or not allowed.'
  if (/fetch|network|Failed to fetch|NetworkError/i.test(message)) return "Couldn't reach the server. Check your connection and try again."
  return message ? `Couldn't save that: ${message}` : "Couldn't save that. Please try again."
}
