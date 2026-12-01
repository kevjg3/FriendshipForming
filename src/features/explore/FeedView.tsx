import { Link } from 'react-router'
import { NoMomentsState } from '../../components/NoMomentsState'
import { MomentCard } from '../../components/MomentCard'
import { matchesAll, rootsOf } from '../../lib/interests'
import { filterSummary, likedList } from '../../lib/momentCopy'
import { discoverMoments, momentsBy } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { useExplore } from './useExplore'

const EAGER_CARDS = 3

/** Scrollable feed of other people's moments, most relevant to the viewer first. */
export function FeedView() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const moments = discoverMoments(db, me, explore.interests)
  // The feed is ranked by your interests; saying so answers "did the interests I picked do anything?"
  const liked = likedList(rootsOf(me.interestIds))
  const forYou = moments.length > 0 && explore.interests.length === 0

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 pt-4 pb-10 md:px-6">
        <p className="mb-4 text-sm font-medium text-ink-muted" aria-live="polite">
          {forYou && liked ? (
            <>
              Your interests first: <strong className="font-semibold text-ink">{liked}</strong> ·{' '}
              <Link to="/profile?tab=interests" className="font-semibold text-lavender-ink underline-offset-2 hover:underline">
                Edit
              </Link>
            </>
          ) : forYou ? (
            `${moments.length} ${moments.length === 1 ? 'moment' : 'moments'} picked for you`
          ) : (
            filterSummary(moments.length, explore.interests, momentsBy(db, me.id).filter((moment) => matchesAll(moment.interestIds, explore.interests)).length)
          )}
        </p>
        {moments.length === 0 ? (
          <NoMomentsState interests={explore.interests} onClear={() => explore.set({ interests: [] })} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {moments.map((moment, index) => (
              <MomentCard key={moment.id} moment={moment} eager={index < EAGER_CARDS} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
