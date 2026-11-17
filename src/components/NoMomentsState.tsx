import { Plus, SearchX } from 'lucide-react'
import { Link } from 'react-router'
import { formatInterests } from '../lib/interests'
import { Button, buttonClass } from './ui/Button'
import { EmptyState } from './ui/EmptyState'

interface NoMomentsStateProps {
  interests: readonly string[]
  onClear: () => void
  /** Who is missing: other people's moments in general, or people you have not met yet. */
  subject?: 'moments' | 'new people'
}

/** What to say when there is nothing to show: either the filter is too narrow, or nobody has posted yet. */
export function NoMomentsState({ interests, onClear, subject = 'moments' }: NoMomentsStateProps) {
  if (interests.length > 0) {
    const pair = formatInterests(interests).replace(' + ', ' and ')
    return (
      <EmptyState
        icon={SearchX}
        title="Nothing here yet"
        body={`No ${subject === 'moments' ? 'moments' : 'moments from new people'} under ${pair} yet. Be the first to post one, or widen the filter.`}
        action={
          <Button variant="secondary" onClick={onClear}>
            Show everything
          </Button>
        }
      />
    )
  }
  return (
    <EmptyState
      icon={Plus}
      title={subject === 'moments' ? 'No moments yet' : 'No new people yet'}
      body={
        subject === 'moments'
          ? 'When people near you post moments, they show up here. Share one of yours to get things started.'
          : 'You have seen everyone so far. New moments from people you have not met will show up here.'
      }
      action={
        <Link to="/post" className={buttonClass()}>
          <Plus size={18} aria-hidden /> Post a moment
        </Link>
      }
    />
  )
}
