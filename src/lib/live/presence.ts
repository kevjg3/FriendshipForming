import type { RealtimeChannel } from '@supabase/supabase-js'
import type { Signal, TransportFactory } from '../presence'
import { supabase } from './client'

/**
 * Presence, typing and live dragging between people in a space, over a private realtime channel
 * named "space:<id>". The database only lets members of that space join it.
 */
export const liveTransport: TransportFactory = (spaceId, onSignal) => {
  const channel: RealtimeChannel = supabase().channel(`space:${spaceId}`, { config: { private: true, broadcast: { self: false } } })
  let ready = false
  const waiting: Signal[] = []
  const send = (signal: Signal) => {
    if (!ready) {
      waiting.push(signal)
      return
    }
    void channel.send({ type: 'broadcast', event: 'signal', payload: signal })
  }
  channel.on('broadcast', { event: 'signal' }, ({ payload }) => onSignal(payload as Signal))
  channel.subscribe((state) => {
    if (state !== 'SUBSCRIBED') return
    ready = true
    waiting.splice(0).forEach(send)
  })
  return {
    send,
    close: () => {
      ready = false
      void supabase().removeChannel(channel)
    },
  }
}
