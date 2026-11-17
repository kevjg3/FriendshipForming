/**
 * The two values that switch the app from the demo to real accounts, from the Supabase project's
 * settings (see SETUP.md). Kept apart from the Supabase library so the demo never downloads it.
 */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
export const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

export const liveConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY)
