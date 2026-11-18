import { Plus, SearchX } from 'lucide-react'
import { Link } from 'react-router'
import { postInterestHref } from '../features/explore/useExplore'
import { matchesAll } from '../lib/interests'
import { noMomentsCopy } from '../lib/momentCopy'
import { momentsBy } from '../lib/selectors'
import { useDb, useMe } from '../lib/store'
import { Button, buttonClass } from './ui/Button'
import { EmptyState } from './ui/EmptyState'

interface NoMomentsStateProps {
  interests: readonly string[]
  onClear: () => void
  /** Who is missing: other people's moments in general, or people you have not met yet. */
  subject?: 'moments' | 'new people'
  /** Inside a card docked over a map. */
  docked?: boolean
}

/**
 * What to say when nobody else has posted: either the filter is too narrow, or nobody has posted yet.
 * It counts your own matching moments, so it never asks you to "be the first" where you already are.
 */
export function NoMomentsState({ interests, onClear, subject = 'moments', docked = false }: NoMomentsStateProps) {
  const db = useDb()
  const me = useMe()
  const yours = momentsBy(db, me.id).filter((moment) => matchesAll(moment.interestIds, interests)).length
  const copy = noMomentsCopy({ interests, yours, subject })
  return (
    <EmptyState
      docked={docked}
      icon={copy.widen ? SearchX : Plus}
      title={copy.title}
      body={copy.body}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {(subject === 'moments' || !copy.widen) && (
            <Link to={interests.length ? postInterestHref(interests) : '/post'} className={buttonClass()}>
              <Plus size={18} aria-hidden /> Post a moment
            </Link>
          )}
          {copy.widen && <Button variant="secondary" onClick={onClear}>{subject === 'moments' ? 'Browse all moments' : 'Show everything'}</Button>}
        </div>
      }
    />
  )
}
