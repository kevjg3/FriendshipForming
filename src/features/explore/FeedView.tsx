import { NoMomentsState } from '../../components/NoMomentsState'
import { MomentCard } from '../../components/MomentCard'
import { matchesAll } from '../../lib/interests'
import { filterSummary } from '../../lib/momentCopy'
import { discoverMoments, momentsBy } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { useExplore } from './useExplore'

const EAGER_CARDS = 3
/** Your own post stays at the top of your feed this long after publishing. */
const FRESH_POST_MS = 60 * 60 * 1000

/** Scrollable feed of other people's moments, most relevant to the viewer first. */
export function FeedView() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const discovered = discoverMoments(db, me, explore.interests)
  const justPosted = momentsBy(db, me.id).filter((moment) => Date.now() - moment.createdAt < FRESH_POST_MS && matchesAll(moment.interestIds, explore.interests))
  const moments = [...justPosted, ...discovered]

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 pt-4 pb-10 md:px-6">
        <p className="mb-4 text-sm font-medium text-ink-muted" aria-live="polite">
          {discovered.length > 0 && !explore.interests.length
            ? `${discovered.length} ${discovered.length === 1 ? 'moment' : 'moments'} picked for you · Tap a photo to open it`
            : filterSummary(discovered.length, explore.interests, momentsBy(db, me.id).filter((moment) => matchesAll(moment.interestIds, explore.interests)).length)}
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
