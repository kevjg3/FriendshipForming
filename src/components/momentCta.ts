import { Clock, HandHeart, Link2, type LucideIcon } from 'lucide-react'
import type { Db, Id, Moment } from '../data/types'
import { getProfile, isBlocked, relationship } from '../lib/selectors'
import { interestName } from '../lib/interests'
import type { ButtonVariant } from './ui/Button'

export function requestHref(id: Id): string {
  return `/connections?${new URLSearchParams({ request: id })}`
}

export interface MomentCta {
  label: string
  hint?: string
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
    case 'none':
      return {
        label: `Connect with ${ownerName}`,
        hint: moment.interestIds.length
          ? `Send a moment of your own that shares an interest with this one, like ${interestName(moment.interestIds[0])}.`
          : 'Choose one of your moments to send with your request.',
        icon: Link2,
        to: `/connect/${moment.id}`,
        variant: 'primary',
      }
  }
}
