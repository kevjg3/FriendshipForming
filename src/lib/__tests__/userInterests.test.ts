import { afterEach, describe, expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import { reduce } from '../actions'
import {
  allRoots,
  childrenOf,
  interestName,
  interestNameProblem,
  interestPath,
  matchesAll,
  registerInterests,
  rootOf,
  searchInterests,
  sharedInterests,
  slugify,
} from '../interests'
import { styleFor } from '../interestStyle'
import { fallbackActivity } from '../suggest'
import { rankedRoots } from '../selectors'

const NOW = new Date(2026, 10, 18, 12).getTime()

const CLIMBING = [
  { id: 'rock-climbing', name: 'Rock climbing', parentId: null },
  { id: 'bouldering', name: 'Bouldering', parentId: 'rock-climbing' },
]

afterEach(() => registerInterests([]))

describe('interests people start', () => {
  it('gives the same id to the same words', () => {
    expect(slugify('Rock Climbing')).toBe('rock-climbing')
    expect(slugify('  rock   climbing!! ')).toBe('rock-climbing')
    expect(slugify('Café & Crêpes')).toBe('cafe-and-crepes')
    expect(slugify(String.fromCodePoint(0x1f3b8))).toBe('')
  })

  it('explains names that cannot be used', () => {
    expect(interestNameProblem('a')).toMatch(/at least/)
    expect(interestNameProblem('x'.repeat(40))).toMatch(/under/)
    expect(interestNameProblem(String.fromCodePoint(0x1f3b8, 0x1f3b8))).toMatch(/letters or numbers/)
    expect(interestNameProblem('Film photography')).toBeNull()
  })

  it('become top-level clusters with their own subtopics', () => {
    registerInterests(CLIMBING)
    expect(allRoots().map((root) => root.id)).toContain('rock-climbing')
    expect(childrenOf('rock-climbing').map((child) => child.id)).toEqual(['bouldering'])
    expect(rootOf('bouldering')).toBe('rock-climbing')
    expect(interestPath('bouldering')).toBe('Rock climbing › Bouldering')
  })

  it('keep the starter interests first, then the rest by name', () => {
    registerInterests([{ id: 'chess', name: 'Chess', parentId: null }, ...CLIMBING])
    expect(allRoots().map((root) => root.id)).toEqual(['books', 'coffee', 'food', 'music', 'art', 'chess', 'rock-climbing'])
  })

  it('match and overlap like the starters', () => {
    registerInterests(CLIMBING)
    expect(matchesAll(['bouldering'], ['rock-climbing'])).toBe(true)
    expect(sharedInterests(['bouldering', 'pour-over'], ['bouldering'])).toEqual(['bouldering'])
  })

  it('are found by search, exact name first', () => {
    registerInterests(CLIMBING)
    expect(searchInterests('boulder').map((interest) => interest.id)).toEqual(['bouldering'])
    expect(searchInterests('Rock climbing')[0]?.id).toBe('rock-climbing')
    expect(searchInterests('   ')).toEqual([])
  })

  it('read sensibly before they have loaded', () => {
    expect(interestName('film-photography')).toBe('Film photography')
  })

  it('get a stable colour and a plan stop named after them', () => {
    registerInterests(CLIMBING)
    expect(styleFor('bouldering')).toBe(styleFor('rock-climbing'))
    expect(styleFor('books').color).toBe('var(--color-books)')
    expect(fallbackActivity(['bouldering'])).toBe('Bouldering')
    expect(fallbackActivity(['indie-bookstores'])).toBe('Browse the shelves')
  })
})

describe('createInterest', () => {
  const seed = buildSeed(NOW)

  it('adds a new interest, at the top level or under one that exists', () => {
    const withRoot = reduce(seed, { type: 'createInterest', interest: { id: 'rock-climbing', name: 'Rock climbing', parentId: null, createdBy: 'maya' } })
    const withChild = reduce(withRoot, { type: 'createInterest', interest: { id: 'bouldering', name: 'Bouldering', parentId: 'rock-climbing', createdBy: 'maya' } })
    expect(withChild.interests.slice(-2).map((interest) => interest.id)).toEqual(['rock-climbing', 'bouldering'])
  })

  it('uses the existing interest when someone already started it', () => {
    expect(reduce(seed, { type: 'createInterest', interest: { id: 'books', name: 'Books!', parentId: null, createdBy: 'maya' } })).toBe(seed)
  })

  it('refuses a parent that does not exist', () => {
    expect(reduce(seed, { type: 'createInterest', interest: { id: 'x-y', name: 'X y', parentId: 'nope', createdBy: 'maya' } })).toBe(seed)
  })
})

describe('rankedRoots', () => {
  it('puts your interests first, then the busiest, and leaves out unused ones', () => {
    const seed = buildSeed(NOW)
    registerInterests([...seed.interests, { id: 'chess', name: 'Chess', parentId: null }])
    const maya = seed.profiles.find((profile) => profile.id === 'maya')
    if (!maya) throw new Error('seed is missing Maya')
    const ranked = rankedRoots(seed, maya)
    expect(ranked).not.toContain('chess')
    const mine = new Set(maya.interestIds.map(rootOf))
    const firstOther = ranked.findIndex((id) => !mine.has(id))
    expect(ranked.slice(0, firstOther === -1 ? ranked.length : firstOther).every((id) => mine.has(id))).toBe(true)
    expect(ranked.slice(firstOther === -1 ? ranked.length : firstOther).some((id) => mine.has(id))).toBe(false)
  })

  it('shows an interest as soon as someone posts in it', () => {
    const seed = buildSeed(NOW)
    const started = reduce(seed, { type: 'createInterest', interest: { id: 'chess', name: 'Chess', parentId: null, createdBy: 'sam' } })
    registerInterests(started.interests)
    const posted = reduce(started, { type: 'postMoment', moment: { ...seed.moments[0], id: 'sam-chess', ownerId: 'sam', interestIds: ['chess'] } })
    const maya = seed.profiles.find((profile) => profile.id === 'maya')
    if (!maya) throw new Error('seed is missing Maya')
    expect(rankedRoots(posted, maya)).toContain('chess')
  })
})
