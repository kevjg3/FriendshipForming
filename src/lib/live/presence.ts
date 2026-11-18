import { subscribeLive } from './subscription'
import type { Signal, TransportFactory } from '../presence'
import { supabase } from './client'

/**
 * Presence, typing and live dragging between people in a space, over a private realtime channel
 * named "space:<id>". The database only lets members of that space join it.
 */
export const liveTransport: TransportFactory = (spaceId, onSignal) => {
  let ready = false
  const subscription = subscribeLive(() => supabase()
    .channel(`space:${spaceId}`, { config: { private: true, broadcast: { self: false } } })
    .on('broadcast', { event: 'signal' }, ({ payload }) => onSignal(payload as Signal)), (state) => {
    ready = state === 'SUBSCRIBED'
  })
  return {
    send: (signal) => {
      // Presence is refreshed by the heartbeat. Replaying an old drag or typing signal is misleading.
      if (ready) void subscription.channel?.send({ type: 'broadcast', event: 'signal', payload: signal })
    },
    close: () => {
      ready = false
      subscription.close()
    },
  }
}
