import type { SpaceLink } from '../data/types'
import { act } from '../lib/act'
import { toast } from './ui/Toast'

/** Removes the link between two posts for everyone in their space, with Undo. The posts, space and chat stay. */
export function unlinkMoments(link: SpaceLink): void {
  if (!act({ type: 'removeLink', linkId: link.id })) return
  toast.info('Link removed', {
    label: 'Undo',
    run: () => act({ type: 'linkMoments', linkId: link.id, spaceId: link.spaceId, a: link.a, b: link.b, createdBy: link.createdBy, reasonIds: link.reasonIds }),
  })
}
