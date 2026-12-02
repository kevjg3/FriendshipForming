import { afterEach, expect, it } from 'vitest'
import { buildSeed } from '../../data/seed'
import { PLAN_TEMPLATES } from '../../data/templates'
import { registerInterests } from '../interests'
import { suggestPlanIdeas } from '../suggest'

afterEach(() => registerInterests([]))

function setup(name: string, parentId: string | null = null) {
  const db = buildSeed(Date.UTC(2026, 10, 29))
  const interest = { id: 'custom-interest', name, parentId, createdBy: 'maya' }
  db.interests.push(interest)
  registerInterests(db.interests)
  const space = { ...db.spaces[0], interestIds: [interest.id] }
  const ideas = (offered: string[] = []) => suggestPlanIdeas(db, space, db.profiles.filter(p => space.memberIds.includes(p.id)), [], PLAN_TEMPLATES, offered)
  return { db, space, ideas }
}

it('offers an editable activity and leaves the venue open for an unseen interest', () => {
  expect(setup('Fountain pens').ideas()).toMatchObject([
    { source: 'activity', template: { title: 'Meet up for Fountain pens', place: '' } },
  ])
})

it('words an idea for an interest started under a built-in one like its parent', () => {
  expect(setup('Sushi', 'food').ideas()[0]).toMatchObject({ source: 'activity', template: { title: 'Share a bite: Sushi', place: '' } })
})

it('keeps parent catalog matches alongside a custom activity', () => {
  const ideas = setup('Film photography club', 'art').ideas()
  expect(ideas[0].template.title).toContain('photo walk')
  expect(ideas.some(idea => idea.source === 'catalog' && idea.because.includes('art'))).toBe(true)
})

it('uses a posted activity and skips shared places and blocked authors', () => {
  const { db, space, ideas } = setup('Bouldering')
  db.moments.push({ ...db.moments[0], ownerId: 'poster', interestIds: space.interestIds, place: 'The Wall', activity: 'Practice easy routes' })
  expect(ideas()).toMatchObject([{ source: 'moment', template: { title: 'Practice easy routes', place: 'The Wall' } }])
  expect(ideas([' the wall '])[0].source).toBe('activity')
  db.blocks.push({ blockerId: 'poster', blockedId: space.memberIds[0] })
  expect(ideas()[0].source).toBe('activity')
})

it('only reuses archived plan stops from this space', () => {
  const { db, space, ideas } = setup('Chess')
  const past = { ...db.plans[0], id: 'past', spaceId: 'another-space', status: 'archived' as const }
  db.plans.push(past)
  db.planStops.push({ ...db.planStops[0], planId: past.id, place: 'Club room', momentId: null })
  expect(ideas()[0].source).toBe('activity')
  past.spaceId = space.id
  expect(ideas()[0]).toMatchObject({ source: 'history', template: { place: 'Club room' } })
})
