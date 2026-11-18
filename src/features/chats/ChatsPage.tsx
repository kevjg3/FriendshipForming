import { Compass, MessageCircle } from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { SpaceRow } from '../../components/SpaceRow'
import { buttonClass } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { spacesFor, unreadMessages } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'

/** Every shared space you are in, the ones with unread messages first, then the most recent. */
export default function ChatsPage() {
  const db = useDb()
  const me = useMe()
  const spaces = spacesFor(db, me.id)
  const unread = spaces.filter((space) => unreadMessages(db, space.id, me.id) > 0)
  const read = spaces.filter((space) => !unread.includes(space))

  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Chats" subtitle="Your shared spaces and groups" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-6 md:px-6">
          {spaces.length === 0 ? (
            <EmptyState
              icon={MessageCircle}
              title="No chats yet"
              body="When someone accepts a connection, the two of you get a private space to chat and plan."
              action={
                <Link to="/" className={buttonClass()}>
                  <Compass size={18} aria-hidden /> Explore moments
                </Link>
              }
            />
          ) : (
            <ul className="grid gap-3" aria-label="Your chats">
              {[...unread, ...read].map((space) => (
                <li key={space.id}>
                  <SpaceRow space={space} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
