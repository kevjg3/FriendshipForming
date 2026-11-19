import { describe, expect, it } from 'vitest'
import { filterSummary, likedList, noMomentsCopy } from '../momentCopy'

describe('filterSummary', () => {
  it('counts other people’s moments', () => {
    expect(filterSummary(58, [])).toBe('58 moments, closest match first')
    expect(filterSummary(1, ['books'])).toBe('1 moment in Books')
    expect(filterSummary(3, ['books', 'coffee'])).toBe('3 moments where Books and Coffee overlap')
  })

  it('says the only moments are yours instead of "0 moments" when you have posted there', () => {
    expect(filterSummary(0, ['books'], 1)).toBe('Only yours in Books so far')
    expect(filterSummary(0, ['books', 'coffee'], 2)).toBe('Only yours where Books and Coffee overlap so far')
    expect(filterSummary(0, [], 4)).toBe('Only yours so far')
  })

  it('still says 0 when neither you nor anyone else has posted there', () => {
    expect(filterSummary(0, ['books'], 0)).toBe('0 moments in Books')
  })
})

describe('noMomentsCopy', () => {
  it('never asks you to be the first when you already posted under the filter', () => {
    const copy = noMomentsCopy({ interests: ['books'], yours: 1 })
    expect(copy.title).toBe('Only yours so far')
    expect(copy.body).toBe('Other people’s moments under Books show up here when they post.')
    expect(copy.body).not.toMatch(/first/i)
    expect(copy.widen).toBe(true)
  })

  it('invites you to be first when nobody has posted under the filter', () => {
    const copy = noMomentsCopy({ interests: ['books', 'coffee'], yours: 0 })
    expect(copy.title).toBe('Nothing here yet')
    expect(copy.body).toBe('No moments under Books and Coffee yet. Be the first to post one, or widen the filter.')
    expect(copy.widen).toBe(true)
  })

  it('without a filter, does not ask you to share when you already have', () => {
    expect(noMomentsCopy({ interests: [], yours: 2 })).toEqual({
      title: 'Only yours so far',
      body: 'When other people post moments, they show up here.',
      widen: false,
    })
    expect(noMomentsCopy({ interests: [], yours: 0 }).body).toBe(
      'When other people post moments, they show up here. Share one of yours to get things started.',
    )
  })

  it('talks about new people in the stream', () => {
    expect(noMomentsCopy({ interests: ['books'], yours: 1, subject: 'new people' }).body).toBe(
      'Moments from people you have not met under Books show up here when they post.',
    )
    expect(noMomentsCopy({ interests: [], yours: 3, subject: 'new people' }).title).toBe('No new people yet')
  })
})

describe('likedList', () => {
  it('reads like a sentence: commas, then "and" before the last', () => {
    expect(likedList(['books'])).toBe('Books')
    expect(likedList(['books', 'coffee'])).toBe('Books and Coffee')
    expect(likedList(['books', 'coffee', 'art'])).toBe('Books, Coffee and Art')
  })

  it('names the first few and counts the rest', () => {
    expect(likedList(['books', 'coffee', 'art', 'music', 'food'])).toBe('Books, Coffee, Art +2 more')
  })

  it('is empty when there is nothing to name', () => {
    expect(likedList([])).toBe('')
  })
})
