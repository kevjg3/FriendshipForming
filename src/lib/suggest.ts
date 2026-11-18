import type { PlanStop, Profile, Space } from '../data/types'
import type { PlanTemplate } from '../data/templates'
import { interestName, rootOf, sharedInterests } from './interests'
import { overlapScore } from './score'

export interface Suggestion {
  template: PlanTemplate
  /** The shared interests that earned this idea its place: shown to the user as the reason. */
  because: string[]
}

const MAX_SUGGESTIONS = 3

const placeKey = (place: string): string => place.trim().toLowerCase()
const NEIGHBORHOOD_BONUS = 1

/**
 * Rule-based plan ideas: templates are ranked by how specifically they match what the members of a
 * space share, with a small bonus for being in a member's neighbourhood. No AI involved.
 * `offeredPlaces` are places already suggested another way (the space's own moments), so the same
 * spot is never offered twice.
 */
export function suggestStops(
  space: Space,
  members: readonly Profile[],
  existing: readonly PlanStop[],
  templates: readonly PlanTemplate[],
  offeredPlaces: readonly string[] = [],
): Suggestion[] {
  const taken = new Set(existing.map((stop) => `${stop.title}|${stop.place}`))
  const offered = new Set(offeredPlaces.map(placeKey))
  const neighborhoods = new Set(members.map((member) => member.neighborhood))
  return templates
    .filter((template) => !taken.has(`${template.title}|${template.place}`) && !offered.has(placeKey(template.place)))
    .map((template) => ({
      template,
      because: sharedInterests(space.interestIds, template.interestIds),
      score: overlapScore(space.interestIds, template.interestIds) + (neighborhoods.has(template.neighborhood) ? NEIGHBORHOOD_BONUS : 0),
    }))
    .filter((entry) => entry.because.length > 0)
    .sort((a, b) => b.score - a.score || a.template.title.localeCompare(b.template.title))
    .slice(0, MAX_SUGGESTIONS)
    .map(({ template, because }) => ({ template, because }))
}

const FALLBACK_ACTIVITY: Record<string, string> = {
  books: 'Browse the shelves',
  coffee: 'Grab a coffee',
  food: 'Share a bite',
  music: 'Listen together',
  art: 'Wander the gallery',
}

/** What to call a stop made from a moment that has no activity of its own. */
export function fallbackActivity(interestIds: readonly string[]): string {
  const root = interestIds.map(rootOf).find(Boolean)
  if (root && FALLBACK_ACTIVITY[root]) return FALLBACK_ACTIVITY[root]
  // An interest someone started: "Bouldering", "Film photography".
  return interestIds[0] ? interestName(interestIds[0]) : 'Meet up'
}
