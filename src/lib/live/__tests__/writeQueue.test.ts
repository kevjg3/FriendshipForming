import { expect, it, vi } from 'vitest'
import { WriteQueue } from '../writeQueue'

it('pauses dependent saves until retry and resolves confirmations only after success', async () => {
  const calls: string[] = []
  let offline = true
  const error = vi.fn()
  const queue = new WriteQueue(error)
  let confirmed = false
  const first = queue.enqueue(async () => { calls.push('parent'); if (offline) throw new Error('offline') }).then((saved) => { confirmed = saved; return saved })
  const second = queue.enqueue(async () => { calls.push('child') })
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(calls).toEqual(['parent'])
  expect(confirmed).toBe(false)
  expect(error).toHaveBeenCalledOnce()
  offline = false
  queue.retry()
  expect(await first).toBe(true)
  expect(await second).toBe(true)
  expect(calls).toEqual(['parent', 'parent', 'child'])
})

it('discard settles waiting forms without executing their dependent writes', async () => {
  const child = vi.fn()
  const queue = new WriteQueue(() => undefined)
  const first = queue.enqueue(async () => { throw new Error('denied') })
  const second = queue.enqueue(child)
  await new Promise((resolve) => setTimeout(resolve, 0))
  queue.discard()
  expect(await Promise.all([first, second])).toEqual([false, false])
  expect(child).not.toHaveBeenCalled()
  expect(await queue.enqueue(async () => undefined)).toBe(true)
})

it('drops a save the server says is out of date and carries on with the rest', async () => {
  const calls: string[] = []
  const paused = vi.fn()
  const skipped = vi.fn()
  const conflict = new Error('out of date')
  const queue = new WriteQueue(paused, { isSkippable: (error) => error === conflict, onSkip: skipped })
  const stale = queue.enqueue(async () => { calls.push('stale plan edit'); throw conflict })
  const chat = queue.enqueue(async () => { calls.push('chat message') })
  expect(await stale).toBe(false)
  expect(await chat).toBe(true)
  expect(calls).toEqual(['stale plan edit', 'chat message'])
  expect(skipped).toHaveBeenCalledWith(conflict)
  expect(paused).not.toHaveBeenCalled()
})
