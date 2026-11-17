import { describe, expect, it } from 'vitest'
import { ancestorsOf, expand, formatInterests, matchesAll, rootOf, rootsOf, sharedInterests } from '../interests'
import { overlapScore } from '../score'

describe('interest taxonomy', () => {
  it('walks from a preference up to its root', () => {
    expect(ancestorsOf('used-rare')).toEqual(['used-rare', 'indie-bookstores', 'books'])
    expect(rootOf('light-roasts')).toBe('coffee')
    expect(rootOf('nope')).toBeNull()
  })

  it('expands ids with every ancestor', () => {
    expect([...expand(['pour-over'])].sort()).toEqual(['coffee', 'pour-over'])
  })

  it('keeps only the most specific shared interests', () => {
    expect(sharedInterests(['indie-bookstores', 'work-cafes'], ['indie-bookstores', 'used-rare'])).toEqual(['indie-bookstores'])
    expect(sharedInterests(['used-rare'], ['staff-picks'])).toEqual(['indie-bookstores'])
    expect(sharedInterests(['vinyl'], ['galleries'])).toEqual([])
  })

  it('orders shared interests deepest first', () => {
    expect(sharedInterests(['used-rare', 'coffee'], ['used-rare', 'pour-over'])).toEqual(['used-rare', 'coffee'])
  })

  it('filters by intersection of selected interests', () => {
    expect(matchesAll(['pour-over', 'books'], ['books', 'coffee'])).toBe(true)
    expect(matchesAll(['pour-over'], ['books', 'coffee'])).toBe(false)
    expect(matchesAll(['pour-over'], [])).toBe(true)
  })

  it('lists roots in canonical order and formats names', () => {
    expect(rootsOf(['vinyl', 'used-rare', 'books'])).toEqual(['books', 'music'])
    expect(formatInterests(['indie-bookstores', 'pour-over', 'vinyl'])).toBe('Indie bookstores + Pour-over +1 more')
  })
})

describe('overlap score', () => {
  it('weights deeper matches more heavily', () => {
    expect(overlapScore(['books'], ['books'])).toBe(1)
    expect(overlapScore(['indie-bookstores'], ['indie-bookstores'])).toBe(4)
    expect(overlapScore(['used-rare'], ['used-rare'])).toBe(8)
    expect(overlapScore(['used-rare'], ['staff-picks'])).toBe(4)
    expect(overlapScore(['vinyl'], ['galleries'])).toBe(0)
  })
})

describe('interests shared by a whole group', () => {
  it('finds what every list has in common', async () => {
    const { commonInterests } = await import('../interests')
    // "Dollar bins" sits under Vinyl digging, so vinyl is common to all three.
    expect(commonInterests([['used-rare', 'vinyl'], ['staff-picks', 'vinyl'], ['indie-bookstores', 'dollar-bins']])).toEqual(['indie-bookstores', 'vinyl'])
    expect(commonInterests([['used-rare', 'soul-70s'], ['staff-picks', 'live-jazz']])).toEqual(['indie-bookstores', 'music'])
    expect(commonInterests([['vinyl'], ['galleries']])).toEqual([])
    expect(commonInterests([])).toEqual([])
  })
})
