import { liveConfigured } from '../lib/live/config'

/** Real accounts when a Supabase project is configured; otherwise the offline demo with sample people. */
export async function boot(): Promise<void> {
  if (!liveConfigured) {
    const { startDemo } = await import('../lib/demo')
    startDemo()
    return
  }
  const live = await import('../lib/live/backend')
  live.startLive()
}
