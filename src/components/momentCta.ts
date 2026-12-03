import { Clock, HandHeart, Link2, type LucideIcon } from 'lucide-react'
import type { Db, Id, Moment } from '../data/types'
import { connectVerdict } from '../lib/rules'
import { getProfile, isBlocked, momentsBy, relationship } from '../lib/selectors'
import { interestName } from '../lib/interests'
import type { ButtonVariant } from './ui/Button'

export function requestHref(id: Id): string {
  return `/connections?${new URLSearchParams({ request: id })}`
}

export interface MomentCta {
  label: string
  hint?: string
  /** A step the hint asks for, such as posting a moment about their interest first. */
  hintAction?: { label: string; to: string }
  icon: LucideIcon
  to: string | null
  variant: ButtonVariant
}

/**
 * The one main action for a moment, given how the viewer relates to its owner. Every place a
 * moment appears (feed, stream, detail, graph) uses this, so the answer is always the same.
 */
export function momentCta(db: Db, meId: Id, moment: Moment): MomentCta | null {
  if (isBlocked(db, meId, moment.ownerId)) return null
  const relation = relationship(db, meId, moment.ownerId)
  const ownerName = getProfile(db, moment.ownerId)?.name ?? 'them'
  switch (relation.kind) {
    case 'self':
      return null
    case 'pending-out':
      return { label: 'Request sent', icon: Clock, to: requestHref(relation.connection.id), variant: 'secondary' }
    case 'pending-in':
      return { label: `Respond to ${ownerName}`, icon: HandHeart, to: requestHref(relation.connection.id), variant: 'primary' }
    case 'friends':
      // Already connected: their chat is a tap away (the "Connected" link); this adds to the space.
      return { label: 'Add to our space', icon: Link2, to: `/connect/${moment.id}`, variant: 'secondary' }
    case 'none': {
      // Connecting needs one of your moments that shares an interest with theirs: name it, or ask for one.
      const ready = momentsBy(db, meId).map((mine) => ({ mine, verdict: connectVerdict(db, meId, mine.id, moment.id) })).find(({ verdict }) => verdict.ok)
      const topic = moment.interestIds.length ? interestName(moment.interestIds[0]) : null
      return {
        label: `Connect with ${ownerName}`,
        hint: ready?.verdict.ok
          ? `Your moment at ${ready.mine.place} shares ${interestName(ready.verdict.shared[0])}. Send it with your request.`
          : topic ? `Post a moment about ${topic} to connect with ${ownerName}.` : 'Choose one of your moments to send with your request.',
        hintAction: !ready && topic ? { label: `Post about ${topic}`, to: `/post?${new URLSearchParams({ connect: moment.id })}` } : undefined,
        icon: Link2,
        to: `/connect/${moment.id}`,
        variant: 'primary',
      }
    }
  }
}
