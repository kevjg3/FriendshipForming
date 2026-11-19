import { describe, expect, it } from 'vitest'
import { readFlag, seenKey, writeFlag, type FlagStore } from '../seen'

function memoryStore(): FlagStore {
  const items = new Map<string, string>()
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) }
}

const blocked = (): FlagStore => {
  throw new Error('SecurityError: storage is disabled')
}

describe('seen flags', () => {
  it('keeps a separate flag for each person', () => {
    expect(seenKey('welcome', 'maya')).not.toBe(seenKey('welcome', 'nia'))
    expect(seenKey('welcome', 'maya')).not.toBe(seenKey('map-coach', 'maya'))
  })

  it('reads false until the flag is written, then true', () => {
    const store = memoryStore()
    const key = seenKey('welcome', 'maya')
    expect(readFlag(key, () => store)).toBe(false)
    expect(writeFlag(key, () => store)).toBe(true)
    expect(readFlag(key, () => store)).toBe(true)
    expect(readFlag(seenKey('welcome', 'nia'), () => store)).toBe(false)
  })

  it('treats any other stored value as not seen', () => {
    const store = memoryStore()
    store.setItem('flag', 'no')
    expect(readFlag('flag', () => store)).toBe(false)
  })

  it('never throws when storage is blocked', () => {
    expect(readFlag('flag', blocked)).toBe(false)
    expect(writeFlag('flag', blocked)).toBe(false)
  })
})
