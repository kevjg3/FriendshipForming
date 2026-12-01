import { afterEach, describe, expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import { INTERESTS } from '../../data/taxonomy'
import { interestInUse, reduce } from '../actions'
import {
  allRoots,
  childrenOf,
  interestName,
  interestNameProblem,
  interestPath,
  isBlockedInterest,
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

describe('interests that are not allowed', () => {
  it.each(['porn', 'PORN', '  Porn!! ', 'pórn', 'Amateur porn', 'Nazis', 'Cocaine', 'Casual sex', 'casual-sex', 'School shootings', 'Sex videos', 'Sex stories', 'XXX', 'Pedo', 'Nude pics'])('blocks %j wherever the word appears', (name) => {
    expect(isBlockedInterest(name)).toBe(true)
  })

  it.each(['Murder', 'sex', 'Drugs', 'Suicide', 'self-harm', 'Racism', 'White supremacy', 'Getting high'])('blocks %j when it is the whole name', (name) => {
    expect(isBlockedInterest(name)).toBe(true)
  })

  it.each([
    'Cocktails', 'Classical music', 'Analog photography', 'Grape picking', 'Basset hounds', 'Shiitake foraging', 'Essex history', 'Heroines in fiction',
    'Murder mysteries', 'Kill Bill', 'To Kill a Mockingbird', 'Moby Dick', 'Philip K. Dick', 'John Lee Hooker', 'Maine Coon cats', "Guns N' Roses",
    'Suicide prevention', 'Anti-racism', 'Drug policy', 'Weed identification', 'Sex and the City', 'Same-sex ballroom dancing', 'Dyke March',
    'Pussy Riot', 'Pussy willow', 'Fighting white supremacy', 'Holocaust denial awareness', 'Getting high altitude hiking', 'One night stand-up comedy', 'Nude figure drawing',
    'Gay book club', 'Queer cinema', 'Trans poetry', 'Film photography', '',
  ])('allows %j', (name) => {
    expect(isBlockedInterest(name)).toBe(false)
  })

  it('allows every built-in interest', () => {
    expect(INTERESTS.length).toBeGreaterThan(0)
    expect(INTERESTS.filter((interest) => isBlockedInterest(interest.name)).map((interest) => interest.name)).toEqual([])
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

describe('deleteInterest', () => {
  const chess = { id: 'chess', name: 'Chess', parentId: null, createdBy: 'maya' }
  const started = reduce(buildSeed(NOW), { type: 'createInterest', interest: chess })
  const tick = (db: typeof started, userId: string) =>
    ({ ...db, profiles: db.profiles.map((profile) => (profile.id === userId ? { ...profile, interestIds: [...profile.interestIds, 'chess'] } : profile)) })
  const remove = (db: typeof started, userId = 'maya') => reduce(db, { type: 'deleteInterest', interestId: 'chess', userId })
  const interestsOf = (db: typeof started, userId: string) => db.profiles.find((profile) => profile.id === userId)?.interestIds

  it('also takes it off your own profile, and changes nothing else', () => {
    const before = tick(started, 'maya')
    const after = remove(before)
    expect(after.interests.some((interest) => interest.id === 'chess')).toBe(false)
    expect(interestsOf(after, 'maya')).toEqual(interestsOf(started, 'maya'))
    expect(after.profiles.filter((profile) => profile.id !== 'maya')).toEqual(started.profiles.filter((profile) => profile.id !== 'maya'))
    expect(interestsOf(before, 'maya')).toContain('chess')
  })

  it('is refused while anything besides your own profile uses it', () => {
    const own = tick(started, 'maya')
    const inUse = [
      tick(own, 'alex'),
      reduce(own, { type: 'postMoment', moment: { ...own.moments[0], id: 'maya-chess', ownerId: 'maya', interestIds: ['chess'] } }),
      reduce(own, { type: 'createInterest', interest: { id: 'blitz', name: 'Blitz', parentId: 'chess', createdBy: 'maya' } }),
    ]
    for (const db of inUse) {
      expect(interestInUse(db, 'chess', 'maya')).toBe(true)
      expect(remove(db)).toBe(db)
    }
    expect(interestInUse(own, 'chess', 'maya')).toBe(false)
  })

  it('is refused for anyone but its creator', () => {
    const own = tick(started, 'alex')
    expect(remove(own, 'alex')).toBe(own)
    expect(remove(started, '')).toBe(started)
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
