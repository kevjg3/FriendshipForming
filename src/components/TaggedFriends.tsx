import { Link } from 'react-router'
import type { Moment } from '../data/types'
import { isBlocked } from '../lib/selectors'
import { useDb, useUserId } from '../lib/store'

export function TaggedFriends({ moment }: { moment: Moment }) {
  const db = useDb()
  const viewer = useUserId()
  const people = db.profiles.filter(person =>
    moment.taggedFriendIds?.includes(person.id) && !isBlocked(db, viewer, person.id))
  if (!people.length) return null
  return <p className="text-sm text-ink-muted">With {people.map((person, index) =>
    <span key={person.id}>{index > 0 && ', '}
      <Link className="font-semibold text-lavender-ink hover:underline" to={`/profile/${person.id}`}>{person.name}</Link>
    </span>)}</p>
}
