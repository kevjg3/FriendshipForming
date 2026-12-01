import { BLOCKED_ALONE, BLOCKED_ANYWHERE } from '../data/blockedInterests'
import { INTERESTS as BUILT_IN, ROOT_IDS as STARTER_ROOTS } from '../data/taxonomy'

/**
 * Interests are shared, user-made data: anyone can start a new one while posting, and it becomes its
 * own cluster in the constellation. A handful of starter interests exist so a new community is not
 * blank. All lookups go through this registry, which the store refreshes whenever interests change.
 */
export interface InterestEntry {
  id: string
  name: string
  parentId: string | null
}

export interface Interest extends InterestEntry {
  /** 0 for a top-level interest, 1 for something under it, and so on. */
  level: number
}

const MAX_DEPTH = 6
const STARTER_ORDER = new Map<string, number>(STARTER_ROOTS.map((id, index) => [id, index]))

let byId = new Map<string, Interest>()
let childrenById = new Map<string, Interest[]>()
let roots: Interest[] = []

function byStarterThenName(a: Interest, b: Interest): number {
  const rankA = STARTER_ORDER.get(a.id) ?? Number.MAX_SAFE_INTEGER
  const rankB = STARTER_ORDER.get(b.id) ?? Number.MAX_SAFE_INTEGER
  return rankA - rankB || a.name.localeCompare(b.name)
}

/** Replace the known interests: the starters plus everything people have created. */
export function registerInterests(created: readonly InterestEntry[]): void {
  const entries = new Map<string, InterestEntry>()
  for (const entry of [...BUILT_IN, ...created]) if (!entries.has(entry.id)) entries.set(entry.id, entry)
  const levelOf = (id: string): number => {
    let level = 0
    let current = entries.get(id)
    while (current?.parentId && entries.has(current.parentId) && level < MAX_DEPTH) {
      level += 1
      current = entries.get(current.parentId)
    }
    return level
  }
  byId = new Map(
    [...entries.values()].map((entry) => [
      entry.id,
      { id: entry.id, name: entry.name, parentId: entry.parentId && entries.has(entry.parentId) ? entry.parentId : null, level: levelOf(entry.id) },
    ]),
  )
  childrenById = new Map()
  for (const interest of byId.values()) {
    if (!interest.parentId) continue
    childrenById.set(interest.parentId, [...(childrenById.get(interest.parentId) ?? []), interest])
  }
  childrenById.forEach((list) => list.sort(byStarterThenName))
  roots = [...byId.values()].filter((interest) => interest.parentId === null).sort(byStarterThenName)
}

registerInterests([])

export function getInterest(id: string): Interest | undefined {
  return byId.get(id)
}

/** The interest's name, or a readable version of its id while it is still loading. */
export function interestName(id: string): string {
  const known = byId.get(id)?.name
  if (known) return known
  const words = id.replace(/-/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function childrenOf(id: string): Interest[] {
  return childrenById.get(id) ?? []
}

/** Every top-level interest: starters first, then the rest alphabetically. */
export function allRoots(): Interest[] {
  return roots
}

/** The id itself followed by its parents, most specific first. */
export function ancestorsOf(id: string): string[] {
  const chain: string[] = []
  let current = byId.get(id)
  while (current && chain.length <= MAX_DEPTH) {
    chain.push(current.id)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return chain
}

export function rootOf(id: string): string | null {
  const chain = ancestorsOf(id)
  return chain.length > 0 ? chain[chain.length - 1] : null
}

/** "Books › Indie bookstores" */
export function interestPath(id: string): string {
  return ancestorsOf(id).reverse().map(interestName).join(' › ')
}

/** Ids plus every ancestor, so "Used & rare finds" also counts as Indie bookstores and Books. */
export function expand(ids: readonly string[]): Set<string> {
  return new Set(ids.flatMap((id) => (byId.has(id) ? ancestorsOf(id) : [id])))
}

/** Most specific interests two tag lists have in common (ancestors implied by a deeper match are dropped). */
export function sharedInterests(a: readonly string[], b: readonly string[]): string[] {
  const expandedB = expand(b)
  const common = [...expand(a)].filter((id) => expandedB.has(id))
  const implied = new Set(common.flatMap((id) => ancestorsOf(id).slice(1)))
  return common
    .filter((id) => !implied.has(id))
    .sort((x, y) => (byId.get(y)?.level ?? 0) - (byId.get(x)?.level ?? 0) || interestName(x).localeCompare(interestName(y)))
}

/** Most specific interests that every one of the given tag lists has in common. */
export function commonInterests(lists: ReadonlyArray<readonly string[]>): string[] {
  if (lists.length === 0) return []
  return lists.slice(1).reduce<string[]>((shared, list) => sharedInterests(shared, list), sharedInterests(lists[0], lists[0]))
}

/** Unique top-level interests, starters first. */
export function rootsOf(ids: readonly string[]): string[] {
  const wanted = new Set(ids.map(rootOf).filter((id): id is string => id !== null))
  return roots.filter((root) => wanted.has(root.id)).map((root) => root.id)
}

/** True when the tags fall under every selected interest (intersection filter). */
export function matchesAll(tagIds: readonly string[], selected: readonly string[]): boolean {
  const expanded = expand(tagIds)
  return selected.every((id) => expanded.has(id))
}

export function formatInterests(ids: readonly string[], max = 2): string {
  const names = ids.slice(0, max).map(interestName)
  const extra = ids.length - names.length
  return names.join(' + ') + (extra > 0 ? ` +${extra} more` : '')
}

/* ── Creating interests ─────────────────────────────────────────────────────────────────────────── */

const INTEREST_NAME_MIN = 2
export const INTEREST_NAME_MAX = 32
const SLUG_MAX = 48

/** The id an interest name gets. Same words, same id: "Rock Climbing" and "rock climbing" are one interest. */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '')
}

/** Why a name cannot be used for a new interest, or null if it can. */
export function interestNameProblem(name: string): string | null {
  const trimmed = name.trim()
  if (trimmed.length < INTEREST_NAME_MIN) return `Use at least ${INTEREST_NAME_MIN} characters.`
  if (trimmed.length > INTEREST_NAME_MAX) return `Keep it under ${INTEREST_NAME_MAX} characters.`
  if (!slugify(trimmed)) return 'Use letters or numbers.'
  return null
}

const anyOf = (words: readonly string[]): string => `(?:${words.map(slugify).join('|')})s?`
// Slugs join words with "-", so matching between dashes matches whole words only.
// shortcut: look-alike spellings ("p0rn", "sh!t") are not caught, and the database does not check names. Add both if people get around this.
const BLOCKED = new RegExp(`(?:^|-)${anyOf(BLOCKED_ANYWHERE)}(?:-|$)|^${anyOf(BLOCKED_ALONE)}$`)

/** Whether a name is in the word bank of interests that are not allowed. */
export function isBlockedInterest(name: string): boolean {
  return BLOCKED.test(slugify(name))
}

/** Interests whose name contains the query, best matches first. */
export function searchInterests(query: string, limit = 12): Interest[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  const slug = slugify(needle)
  return [...byId.values()]
    .map((interest) => {
      const name = interest.name.toLowerCase()
      const rank = interest.id === slug || name === needle ? 0 : name.startsWith(needle) ? 1 : name.includes(needle) ? 2 : -1
      return { interest, rank }
    })
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.interest.level - b.interest.level || a.interest.name.localeCompare(b.interest.name))
    .slice(0, limit)
    .map((entry) => entry.interest)
}
