import { Link } from 'react-router'
import { formatInterests } from '../lib/interests'
import { getMoment, getProfile, isBlocked } from '../lib/selectors'
import { useDb, useMe } from '../lib/store'
import { buttonClass } from './ui/Button'

export function MomentConnections({ momentId, mapMomentIds, replaceOnNavigate }: { momentId: string; mapMomentIds?: readonly string[]; replaceOnNavigate?: boolean }) {
  const db = useDb()
  const me = useMe()
  const selected = getMoment(db, momentId)
  if (!selected) return null

  return db.spaceLinks.map((link) => {
    if (link.a !== momentId && link.b !== momentId) return null
    const counterpart = getMoment(db, link.a === momentId ? link.b : link.a)
    if (!counterpart || counterpart.ownerId === selected.ownerId) return null
    if (selected.ownerId !== me.id && counterpart.ownerId !== me.id) return null
    const space = db.spaces.find((item) => item.id === link.spaceId && item.memberIds.includes(me.id))
    const otherId = selected.ownerId === me.id ? counterpart.ownerId : selected.ownerId
    const other = getProfile(db, otherId)
    if (!space || !other || isBlocked(db, me.id, otherId)) return null
    const whose = counterpart.ownerId === me.id ? 'your' : `${other.name}’s`
    return (
      <div key={link.id} className="mt-2 rounded-xl bg-star-soft p-3 text-sm">
        <p>This moment is linked to {whose} post at {counterpart.place}{counterpart.caption ? ` (“${counterpart.caption}”)` : ''}.</p>
        {link.reasonIds.length > 0 && <p className="mt-1">Connected through {formatInterests(link.reasonIds, 2)}.</p>}
        {mapMomentIds && !mapMomentIds.includes(counterpart.id) && <p className="mt-1">That linked post is outside this map view.</p>}
        <Link replace={replaceOnNavigate} to={`/space/${space.id}`} className={`${buttonClass({ size: 'sm', variant: 'star' })} mt-2`}>Open shared space</Link>
      </div>
    )
  })
}
