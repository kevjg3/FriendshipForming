import { afterEach, expect, it, vi } from 'vitest'
import { supabase } from '../client'
import { liveTransport } from '../presence'

vi.mock('../client', () => ({ supabase: vi.fn() }))

function fakeChannel() {
  let notify: (state: string) => void = () => {}
  return {
    on: vi.fn().mockReturnThis(),
    subscribe: (callback: typeof notify) => { notify = callback },
    send: vi.fn(),
    emit: (state: string) => notify(state),
  }
}

afterEach(() => vi.useRealTimers())

it('sends only current signals after a rejoin and replaces terminally closed channels', () => {
  vi.useFakeTimers()
  const first = fakeChannel()
  const second = fakeChannel()
  const channel = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second)
  const removeChannel = vi.fn()
  vi.mocked(supabase).mockReturnValue({ channel, removeChannel } as unknown as ReturnType<typeof supabase>)
  const transport = liveTransport('space', vi.fn())
  const typing = { kind: 'typing', spaceId: 'space', userId: 'me', tab: 'tab' } as const
  transport.send(typing)
  first.emit('SUBSCRIBED')
  expect(first.send).not.toHaveBeenCalled()
  transport.send(typing)
  first.emit('CHANNEL_ERROR')
  transport.send(typing)
  first.emit('SUBSCRIBED')
  expect(first.send).toHaveBeenCalledTimes(1)

  first.emit('CLOSED')
  vi.advanceTimersByTime(1000)
  second.emit('SUBSCRIBED')
  first.emit('TIMED_OUT')
  transport.send(typing)
  expect(second.send).toHaveBeenCalledOnce()
  second.emit('CLOSED')
  transport.close()
  vi.advanceTimersByTime(60000)
  expect(channel).toHaveBeenCalledTimes(2)
})
