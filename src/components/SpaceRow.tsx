import { CalendarCheck } from 'lucide-react'
import { Link } from 'react-router'
import type { Profile, Space } from '../data/types'
import { useNow } from '../lib/hooks'
import { formatInterests } from '../lib/interests'
import { getProfile, planFor, planIsSet, spaceMessages, spaceTitle, unreadMessages } from '../lib/selectors'
import { useDb, useMe } from '../lib/store'
import { timeAgo } from '../lib/time'
import { Avatar, AvatarStack } from './ui/Avatar'

/** One shared space in a list: who is in it, what it is about, the latest message and the plan. */
export function SpaceRow({ space }: { space: Space }) {
  const db = useDb()
  const me = useMe()
  const now = useNow()
  const others = space.memberIds.filter((id) => id !== me.id).map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))
  const messages = spaceMessages(db, space.id)
  const last = messages[messages.length - 1]
  const plan = planFor(db, space.id)
  const unread = unreadMessages(db, space.id, me.id)
  const planLabel = plan ? (planIsSet(plan, space) ? 'Plan set' : plan.status === 'proposed' ? 'Plan proposed' : plan.status === 'cancelled' ? 'Plan cancelled' : 'Plan in draft') : null
  return (
    <Link to={`/space/${space.id}?tab=chat`} className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-soft hover:border-ink/25">
      {space.kind === 'pair' && others[0] ? <Avatar profile={others[0]} size={52} /> : <AvatarStack profiles={others} size={36} max={3} />}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-semibold">{spaceTitle(db, space, me.id)}</span>
          {unread > 0 && <span className="shrink-0 rounded-full bg-lavender-soft px-2 text-sm font-semibold text-lavender-ink">{unread} unread</span>}
          {space.kind === 'group' && <span className="shrink-0 rounded-full bg-canvas px-2 text-xs font-semibold text-ink-muted">{space.memberIds.length} people</span>}
        </span>
        <span className="block truncate text-sm text-lavender-ink">{formatInterests(space.interestIds, 2)}</span>
        {last && (
          <span className="block truncate text-sm text-ink-muted">
            {last.system ? '' : `${last.authorId === me.id ? 'You' : (getProfile(db, last.authorId)?.name ?? '')}: `}
            {last.body || 'Shared a moment'} · {timeAgo(last.createdAt, now)}
          </span>
        )}
      </span>
      {planLabel && (
        <span className={`hidden shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold sm:flex ${planLabel === 'Plan set' ? 'bg-star-soft text-star-ink' : 'bg-lavender-soft text-lavender-ink'}`}>
          <CalendarCheck size={14} aria-hidden /> {planLabel}
        </span>
      )}
    </Link>
  )
}
