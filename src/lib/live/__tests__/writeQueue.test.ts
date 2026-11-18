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
