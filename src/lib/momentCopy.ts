import { formatInterests, interestName } from './interests'

/** "Books", or "Books and Coffee" for a pair. */
function named(interests: readonly string[]): string {
  return formatInterests(interests).replace(' + ', ' and ')
}

/** "Books, Coffee and Art": interests as a sentence list. Past `max`, the rest become "+2 more". */
export function likedList(ids: readonly string[], max = 3): string {
  const names = ids.map(interestName)
  if (names.length > max) return `${names.slice(0, max).join(', ')} +${names.length - max} more`
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * The line above Explore's results. `count` is other people's moments; `yours` is how many of your
 * own match, so a filter only you have posted in reads "Only yours…" rather than "0 moments".
 */
export function filterSummary(count: number, interests: readonly string[], yours = 0): string {
  if (count === 0 && yours > 0) {
    if (interests.length === 0) return 'Only yours so far'
    if (interests.length === 1) return `Only yours in ${named(interests)} so far`
    return `Only yours where ${named(interests)} overlap so far`
  }
  const noun = count === 1 ? 'moment' : 'moments'
  if (interests.length === 0) return `${count} ${noun}, closest match first`
  if (interests.length === 1) return `${count} ${noun} in ${formatInterests(interests)}`
  return `${count} ${noun} where ${named(interests)} overlap`
}

export interface NoMomentsCopy {
  title: string
  body: string
  /** True when a narrower filter is the reason, so the screen offers to show everything. */
  widen: boolean
}

interface NoMomentsInput {
  interests: readonly string[]
  /** Your own moments that match the filter. */
  yours: number
  /** Who is missing: other people's moments in general, or people you have not met yet. */
  subject?: 'moments' | 'new people'
}

/** What to say when nobody else has posted: never asks you to "be the first" where you already have. */
export function noMomentsCopy({ interests, yours, subject = 'moments' }: NoMomentsInput): NoMomentsCopy {
  const others = subject === 'moments' ? 'Other people’s moments' : 'Moments from people you have not met'
  if (interests.length > 0) {
    if (yours > 0) return { title: 'Only yours so far', body: `${others} under ${named(interests)} show up here when they post.`, widen: true }
    return {
      title: 'Nothing here yet',
      body: `No ${subject === 'moments' ? 'moments' : 'moments from new people'} under ${named(interests)} yet. Be the first to post one, or widen the filter.`,
      widen: true,
    }
  }
  if (subject === 'new people') {
    return { title: 'No new people yet', body: 'You have seen everyone so far. New moments from people you have not met will show up here.', widen: false }
  }
  const body = 'When other people post moments, they show up here.'
  if (yours > 0) return { title: 'Only yours so far', body, widen: false }
  return { title: 'No moments yet', body: `${body} Share one of yours to get things started.`, widen: false }
}
