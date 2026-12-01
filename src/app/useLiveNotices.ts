import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { toast } from '../components/ui/Toast'
import type { Db, Id } from '../data/types'
import { getMoment, getProfile, planFor, taggedMoments } from '../lib/selectors'
import { useDb, useUserId } from '../lib/store'
import type { ConnectedState } from '../features/space/ConnectedMoment'

/**
 * Tells you when something happens that you did not do yourself: a request arrives or is accepted,
 * someone tags or invites you, proposes a plan, or writes in a space you are not looking at. With two tabs
 * open as two people, this is what makes the other person's action show up straight away.
 */
export function useLiveNotices(): void {
  const db = useDb()
  const meId = useUserId()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const previous = useRef<{ db: Db; meId: Id } | null>(null)
  const path = useRef(pathname)
  path.current = pathname

  useEffect(() => {
    const before = previous.current
    previous.current = { db, meId }
    // No notices on first load, after switching person, or after a reset (history shrinks).
    if (!before || before.meId !== meId || before.db === db || db.messages.length < before.db.messages.length) return
    const name = (id: Id) => getProfile(db, id)?.name ?? 'Someone'
    const go = (to: string, state?: unknown) => () => navigate(to, { state })

    for (const connection of db.connections) {
      const old = before.db.connections.find((item) => item.id === connection.id)
      if (connection.toUserId === meId && connection.status === 'pending' && !old) {
        toast.info(`${name(connection.fromUserId)} connected a moment to yours`, { label: 'View', run: go('/connections') })
      }
      if (connection.fromUserId === meId && connection.status === 'accepted' && old?.status === 'pending' && connection.spaceId) {
        // Opening it plays the same connection moment the other person saw.
        const state: ConnectedState = { connected: connection.id }
        toast.success(`${name(connection.toUserId)} accepted. Your shared space is open`, { label: 'Open', run: go(`/space/${connection.spaceId}`, state) })
      }
    }

    for (const moment of taggedMoments(db, meId)) {
      if (getMoment(before.db, moment.id)) continue
      toast.info(`${name(moment.ownerId)} tagged you in a moment`, { label: 'View', run: go(`/profile?tab=tagged&m=${encodeURIComponent(moment.id)}`) })
    }

    for (const space of db.spaces) {
      const old = before.db.spaces.find((item) => item.id === space.id)
      if (space.invitedIds.includes(meId) && !old?.invitedIds.includes(meId)) {
        toast.info(`${name(space.ownerId)} invited you to ${space.name}`, { label: 'View', run: go('/connections') })
      }
      if (space.ownerId === meId) {
        const asked = space.requestedIds.find((id) => !old?.requestedIds.includes(id))
        if (asked) toast.info(`${name(asked)} asked to join ${space.name}`, { label: 'View', run: go('/connections') })
      }
      if (!space.memberIds.includes(meId)) continue
      const joined = space.memberIds.find((id) => id !== meId && old && !old.memberIds.includes(id))
      if (joined && space.kind === 'group') toast.success(`${name(joined)} joined ${space.name}`)

      const plan = planFor(db, space.id)
      const oldPlan = planFor(before.db, space.id)
      const viewing = path.current === `/space/${space.id}`
      if (plan && plan.status === 'proposed' && oldPlan?.status !== 'proposed' && plan.proposedBy && plan.proposedBy !== meId) {
        toast.info(`${name(plan.proposedBy)} proposed “${plan.title}”`, { label: 'See plan', run: go(`/space/${space.id}?tab=plan`) })
      }
      // A space that did not exist a moment ago arrives with its first messages (the request's note):
      // they are part of connecting, which has its own moment, not someone writing now.
      if (viewing || !old) continue
      const known = new Set(before.db.messages.map((message) => message.id))
      const fresh = db.messages.filter((message) => message.spaceId === space.id && !known.has(message.id) && message.authorId !== meId && !message.system)
      const latest = fresh[fresh.length - 1]
      if (latest) {
        toast.info(`${name(latest.authorId)}: ${latest.body ? latest.body.slice(0, 60) : 'shared a moment'}`, { label: 'Reply', run: go(`/space/${space.id}?tab=chat`) })
      }
    }
  }, [db, meId, navigate])
}
