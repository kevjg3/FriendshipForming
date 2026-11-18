import { useMemo } from 'react'
import { useIsDesktop } from '../../lib/hooks'
import { rootsOf, expand } from '../../lib/interests'
import { canDiscoverMoment, rankedRoots } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'

const STARTER_RING = ['books', 'coffee', 'art', 'music', 'food']

/** Keep an explicitly selected interest reachable, including a quiet one opened from the directory. */
export function useInterestRing(selected: readonly string[]) {
  const db = useDb()
  const me = useMe()
  const isDesktop = useIsDesktop()
  const active = useMemo(() => {
    const used = new Set<string>()
    for (const moment of db.moments) {
      if (!canDiscoverMoment(db, me.id, moment)) continue
      for (const id of expand(moment.interestIds)) used.add(id)
    }
    return rankedRoots(db, me).filter((id) => used.has(id))
  }, [db, me])
  return useMemo(() => {
    const limit = isDesktop ? 9 : 7
    const visible = [...new Set([...rootsOf(selected), ...active])].slice(0, limit)
    const ringIds = [...STARTER_RING.filter((id) => visible.includes(id)), ...visible.filter((id) => !STARTER_RING.includes(id))]
    return { ringIds, hidden: active.filter((id) => !visible.includes(id)) }
  }, [active, isDesktop, selected])
}
