import { useMemo } from 'react'
import { useIsDesktop } from '../../lib/hooks'
import { rootsOf } from '../../lib/interests'
import { canDiscoverMoment, rankedRoots } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'

/** Keep an explicitly selected interest reachable, including a quiet one opened from the directory. */
export function useInterestOverview(selected: readonly string[]) {
  const db = useDb()
  const me = useMe()
  const isDesktop = useIsDesktop()
  const moments = useMemo(() => db.moments.filter((moment) => canDiscoverMoment(db, me.id, moment)), [db, me.id])
  const active = useMemo(() => {
    const used = new Set(rootsOf(moments.flatMap((moment) => moment.interestIds)))
    return rankedRoots(db, me).filter((id) => used.has(id))
  }, [db, me, moments])
  return useMemo(() => {
    const limit = isDesktop ? 9 : 7
    const ids = [...new Set([...rootsOf(selected), ...active])].slice(0, limit).sort()
    return { ids, moments, hidden: active.filter((id) => !ids.includes(id)) }
  }, [active, isDesktop, moments, selected])
}
