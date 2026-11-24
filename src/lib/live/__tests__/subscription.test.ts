import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../client'
import { subscribeLive } from '../subscription'

vi.mock('../client', () => ({ supabase: vi.fn() }))

function fakeChannel() {
  let notify: (state: string) => void = () => {}
  const channel = { subscribe: (callback: typeof notify) => { notify = callback; return channel }, emit: (state: string) => notify(state) }
  return channel
}

type Fake = ReturnType<typeof fakeChannel>

/** Hands out a new fake channel on every join, and remembers them in order. */
function joins() {
  const made: Fake[] = []
  const create = vi.fn(() => {
    const channel = fakeChannel()
    made.push(channel)
    return channel as unknown as RealtimeChannel
  })
  return { made, create, latest: () => made[made.length - 1] }
}

const removeChannel = vi.fn()
beforeEach(() => {
  vi.useFakeTimers()
  removeChannel.mockReset()
  vi.mocked(supabase).mockReturnValue({ removeChannel } as unknown as ReturnType<typeof supabase>)
})
afterEach(() => vi.useRealTimers())

it('rejoins a closed channel after 1s, 2s, 4s… and never waits longer than 30s', () => {
  const { made, create, latest } = joins()
  const states: string[] = []
  subscribeLive(create, (state) => states.push(state))
  const waits = [1000, 2000, 4000, 8000, 16000, 30000, 30000]
  for (const wait of waits) {
    const before = made.length
    latest().emit('CLOSED')
    vi.advanceTimersByTime(wait - 1)
    expect(made).toHaveLength(before)
    vi.advanceTimersByTime(1)
    expect(made).toHaveLength(before + 1)
  }
  expect(states.every((state) => state === 'CLOSED')).toBe(true)
})

it('starts the wait over at 1s once a rejoin succeeds', () => {
  const { made, create, latest } = joins()
  subscribeLive(create, () => undefined)
  latest().emit('CLOSED')
  vi.advanceTimersByTime(1000)
  latest().emit('CLOSED')
  vi.advanceTimersByTime(2000)
  latest().emit('SUBSCRIBED')
  latest().emit('CLOSED')
  vi.advanceTimersByTime(1000)
  expect(made).toHaveLength(4)
})

it('ignores news from a channel that has already been replaced', () => {
  const { made, create, latest } = joins()
  const states: string[] = []
  subscribeLive(create, (state) => states.push(state))
  const first = latest()
  first.emit('CLOSED')
  vi.advanceTimersByTime(1000)
  first.emit('SUBSCRIBED')
  first.emit('CLOSED')
  vi.advanceTimersByTime(60000)
  expect(made).toHaveLength(2)
  expect(states).toEqual(['CLOSED'])
})

it('close() cancels a waiting rejoin and removes the current channel', () => {
  const { made, create, latest } = joins()
  const live = subscribeLive(create, () => undefined)
  latest().emit('SUBSCRIBED')
  expect(live.channel).toBe(made[0])
  live.close()
  expect(removeChannel).toHaveBeenCalledWith(made[0])
  expect(live.channel).toBeNull()

  const again = subscribeLive(create, () => undefined)
  latest().emit('CLOSED')
  again.close()
  vi.advanceTimersByTime(60000)
  expect(made).toHaveLength(2)
})
