import type { Db, PlanStop, Profile, Space } from '../data/types'
import { INTERESTS } from '../data/taxonomy'
import type { PlanTemplate } from '../data/templates'
import { ancestorsOf, expand, interestName, rootOf, sharedInterests } from './interests'
import { overlapScore } from './score'
import { getMoment, isBlocked, planHistory } from './selectors'

type IdeaSource = 'catalog' | 'moment' | 'history' | 'activity'
type Candidate = PlanTemplate & { source?: IdeaSource }

export interface Suggestion {
  source: IdeaSource
  template: PlanTemplate
  /** The shared interests that earned this idea its place: shown to the user as the reason. */
  because: string[]
}

const STARTER_IDS = new Set(INTERESTS.map(interest => interest.id))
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
  templates: readonly Candidate[],
  offeredPlaces: readonly string[] = [],
  customIds: readonly string[] = [],
): Suggestion[] {
  const usedPlaces = new Set([...offeredPlaces, ...existing.map(stop => stop.place)].map(placeKey).filter(Boolean))
  const usedTitles = new Set(existing.map(stop => placeKey(stop.title)))
  const neighborhoods = new Set(members.map(member => member.neighborhood))
  const ranked = templates.map(template => {
    const because = sharedInterests(space.interestIds, template.interestIds)
    const specific = because.some(id => customIds.includes(id))
    const score = overlapScore(space.interestIds, template.interestIds)
      + (neighborhoods.has(template.neighborhood) ? NEIGHBORHOOD_BONUS : 0)
    return { template, because, specific, score, source: template.source ?? 'catalog' }
  }).filter(idea => idea.because.length > 0)
    .sort((a, b) => Number(b.specific) - Number(a.specific)
      || Number(a.source === 'activity') - Number(b.source === 'activity')
      || b.score - a.score || a.template.title.localeCompare(b.template.title)
      || a.template.id.localeCompare(b.template.id))

  const ideas: Suggestion[] = []
  for (const idea of ranked) {
    const place = placeKey(idea.template.place)
    if (place && usedPlaces.has(place)) continue
    if (!place && usedTitles.has(placeKey(idea.template.title))) continue
    if (idea.source === 'activity' && ideas.some(other => other.because.includes(idea.because[0]))) continue
    ideas.push(idea)
    usedPlaces.add(place)
    usedTitles.add(placeKey(idea.template.title))
    if (ideas.length === MAX_SUGGESTIONS) break
  }
  return ideas
}

const ACTIVITY_RULES: ReadonlyArray<[RegExp, string, number]> = [
  [/\b(bouldering|rock climbing)\b/i, 'Try a beginner climbing session together', 60],
  [/\b(chess|board games?)\b/i, 'Play a practice round together', 30],
  [/\b(photography|photowalks?)\b/i, 'Take a photo walk and compare favorite shots', 45],
  [/\b(birding|birdwatching)\b/i, 'Take a walk and keep a shared bird list', 45],
]

function starterActivity(id: string): Candidate {
  const names = ancestorsOf(id).map(interestName)
  const rule = names.map(name => ACTIVITY_RULES.find(([pattern]) => pattern.test(name))).find(Boolean)
  return {
    id: `activity-${id}`, source: 'activity', interestIds: [id], place: '', neighborhood: '',
    title: rule?.[1] ?? fromParent(id) ?? `Meet up for ${interestName(id)}`, durationMin: rule?.[2] ?? 30,
  }
}

/** Tagged moments can help other spaces. Archived stops are suggestions only inside their own space. */
export function suggestPlanIdeas(db: Db, space: Space, members: Profile[], existing: PlanStop[], catalog: PlanTemplate[], offeredPlaces: string[]) {
  const customIds = sharedInterests(space.interestIds, space.interestIds).filter(id => !STARTER_IDS.has(id))
  if (!customIds.length) return suggestStops(space, members, existing, catalog, offeredPlaces)

  const candidates: Candidate[] = [...catalog, ...customIds.map(starterActivity)]
  for (const moment of db.moments) {
    const tags = expand(moment.interestIds)
    const matched = customIds.find(id => tags.has(id))
    if (!matched || !moment.place.trim() || space.memberIds.some(id => isBlocked(db, id, moment.ownerId))) continue
    candidates.push({
      id: `moment-${moment.id}`, source: 'moment', title: moment.activity.trim() || `Meet for ${interestName(matched)}`,
      place: moment.place, neighborhood: moment.neighborhood, interestIds: moment.interestIds, durationMin: 60,
    })
  }

  const archived = new Set(planHistory(db, space.id).map(plan => plan.id))
  for (const stop of db.planStops) {
    if (!archived.has(stop.planId) || !stop.place.trim() || stop.title === 'New stop') continue
    const moment = stop.momentId ? getMoment(db, stop.momentId) : undefined
    candidates.push({
      id: `history-${stop.id}`, source: 'history', title: stop.title, place: stop.place, neighborhood: '',
      interestIds: moment?.interestIds ?? space.interestIds, durationMin: stop.durationMin,
    })
  }
  return suggestStops(space, members, existing, candidates, offeredPlaces, customIds)
}

const FALLBACK_ACTIVITY: Record<string, string> = {
  books: 'Browse the shelves',
  coffee: 'Grab a coffee',
  food: 'Share a bite',
  music: 'Listen together',
  art: 'Wander the gallery',
}

/** An interest started under a built-in one borrows its wording: "Share a bite: Sushi". */
function fromParent(id: string): string | undefined {
  const root = rootOf(id)
  return root && root !== id && FALLBACK_ACTIVITY[root] ? `${FALLBACK_ACTIVITY[root]}: ${interestName(id)}` : undefined
}

/** What to call a stop made from a moment that has no activity of its own. */
export function fallbackActivity(interestIds: readonly string[]): string {
  const root = interestIds.map(rootOf).find(Boolean)
  if (root && FALLBACK_ACTIVITY[root]) return FALLBACK_ACTIVITY[root]
  // An interest someone started: "Bouldering", "Film photography".
  return interestIds[0] ? interestName(interestIds[0]) : 'Meet up'
}
