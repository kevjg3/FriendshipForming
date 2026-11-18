import type { RealtimeChannel, REALTIME_SUBSCRIBE_STATES } from '@supabase/supabase-js'
import { supabase } from './client'

/** The SDK retries socket errors and timeouts itself. A CLOSED channel has been removed. */
export function subscribeLive(create: () => RealtimeChannel, onState: (state: REALTIME_SUBSCRIBE_STATES) => void) {
  let current: RealtimeChannel | null = null
  let retry: ReturnType<typeof setTimeout> | undefined
  let delay = 1000

  function join() {
    const channel = create()
    current = channel
    channel.subscribe((state) => {
      if (current !== channel) return
      if (state === 'SUBSCRIBED') delay = 1000
      if (state === 'CLOSED') {
        current = null
        retry = setTimeout(join, delay)
        delay = Math.min(30000, delay * 2)
      }
      onState(state)
    })
  }
  join()
  return {
    get channel() { return current },
    close() {
      clearTimeout(retry)
      const channel = current
      current = null
      if (channel) void supabase().removeChannel(channel)
    },
  }
}
