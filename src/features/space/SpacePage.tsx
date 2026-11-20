import { CalendarDays, HandHeart, Lock, MessageCircle, Network, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { JourneyGuide } from '../../components/JourneyGuide'
import { PageHeader } from '../../components/PageHeader'
import { Avatar } from '../../components/ui/Avatar'
import { Button, buttonClass } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Segmented } from '../../components/ui/Segmented'
import { toast } from '../../components/ui/Toast'
import type { Profile, Space } from '../../data/types'
import { act } from '../../lib/act'
import { useSplitSpace } from '../../lib/hooks'
import { formatInterests } from '../../lib/interests'
import { usePresence } from '../../lib/presence'
import { getProfile, planFor, spaceTitle, stopsFor, unreadMessages } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { ChatPanel } from './ChatPanel'
import { ConnectedMoment } from './ConnectedMoment'
import { ConnectionSheet } from './ConnectionSheet'
import { PlanPanel } from './PlanPanel'
import { SpaceCanvas } from './SpaceCanvas'
import { MembersSheet } from './MembersSheet'

type Tab = 'graph' | 'chat' | 'plan'
const TABS: Tab[] = ['graph', 'chat', 'plan']

function SpaceView({ space }: { space: Space }) {
  const db = useDb()
  const me = useMe()
  const isDesktop = useSplitSpace()
  const [params, setParams] = useSearchParams()
  const presence = usePresence(space.id, me.id)
  const requested = params.get('tab') as Tab | null
  // On a phone the space opens on its map, unless messages are waiting: then on the chat. Decided
  // once on arrival, so reading the messages doesn't move you off the chat.
  const [arrivedUnread] = useState(() => unreadMessages(db, space.id, me.id) > 0)
  const tab: Tab = requested && TABS.includes(requested) ? requested : isDesktop || arrivedUnread ? 'chat' : 'graph'
  const side: 'chat' | 'plan' = tab === 'plan' ? 'plan' : 'chat'
  const others = space.memberIds.filter((id) => id !== me.id).map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))
  const plan = planFor(db, space.id)
  const stopCount = plan ? stopsFor(db, plan.id).length : 0
  const messageCount = unreadMessages(db, space.id, me.id)
  const hereNames = others.filter((person) => presence.here.includes(person.id)).map((person) => person.name)
  const waitingOn = space.invitedIds.map((id) => getProfile(db, id)?.name).filter((name): name is string => Boolean(name))
  /** Bumped by "Say hi" to put the cursor in the message box. */
  const [composerFocus, setComposerFocus] = useState(0)
  const [managingMembers, setManagingMembers] = useState(false)
  const [showingDetails, setShowingDetails] = useState(false)

  const setTab = (next: Tab) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        updated.set('tab', next)
        return updated
      },
      { replace: true },
    )

  const options = [
    { value: 'chat' as const, label: 'Chat', icon: MessageCircle, badge: messageCount || undefined },
    { value: 'plan' as const, label: 'Plan', icon: CalendarDays, badge: stopCount || undefined },
  ]

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title={spaceTitle(db, space, me.id)}
        subtitle={`${space.kind === 'group' ? `${space.memberIds.length} people · ` : 'Private space · '}You share ${formatInterests(space.interestIds, 3)}`}
        backTo="/chats"
        action={
          <div className="flex items-center gap-2">
            {space.kind === 'group' && <Button size="sm" variant="secondary" onClick={() => setManagingMembers(true)}>Members</Button>}
            {space.kind === 'pair' && <Button size="sm" variant="secondary" aria-label={`Details for your connection with ${others[0]?.name ?? 'them'}`} onClick={() => setShowingDetails(true)}>Details</Button>}
            {hereNames.length > 0 && (
              <span className="hidden text-sm font-medium text-star-ink sm:inline" aria-live="polite">
                {hereNames.join(', ')} {hereNames.length === 1 ? 'is' : 'are'} here now
              </span>
            )}
            <span className="flex">
              {others.slice(0, 4).map((person, index) => (
                <Link key={person.id} to={`/profile/${person.id}`} className={`relative rounded-full ${index > 0 ? '-ml-2' : ''}`} aria-label={`${person.name}${presence.here.includes(person.id) ? ', here now' : ''}`}>
                  <Avatar profile={person} size={36} className="border-2 border-canvas" />
                  {presence.here.includes(person.id) && <span className="absolute right-0 bottom-0 size-3 rounded-full border-2 border-canvas bg-star-ink" aria-hidden />}
                </Link>
              ))}
            </span>
          </div>
        }
      />

      {waitingOn.length > 0 && (
        <p className="shrink-0 border-b border-line bg-lavender-soft px-4 py-2 text-sm font-medium text-lavender-ink md:px-6" aria-live="polite">
          Invited, waiting to join: {waitingOn.join(', ')}
        </p>
      )}

      <div className="shrink-0 px-3 pt-2 empty:hidden md:px-6">
        <JourneyGuide only={['hello', 'plan']} spaceId={space.id} here={side === 'plan' ? 'plan' : tab === 'chat' || isDesktop ? 'hello' : undefined} />
      </div>

      {isDesktop ? (
        <div className="flex min-h-0 flex-1">
          <div className="relative min-w-0 flex-1">
            <SpaceCanvas space={space} presence={presence} planOpen={side === 'plan'} onOpenPlan={() => setTab('plan')} />
          </div>
          <aside className="flex w-[420px] shrink-0 flex-col border-l border-line bg-canvas">
            <div className="shrink-0 px-4 pt-3">
              <Segmented label="Space panel" value={side} options={options} onChange={setTab} full />
            </div>
            <div className="min-h-0 flex-1">{side === 'plan' ? <PlanPanel space={space} /> : <ChatPanel space={space} presence={presence} focusKey={composerFocus} />}</div>
          </aside>
        </div>
      ) : (
        <>
          <div className="shrink-0 px-3 py-2">
            <Segmented label="Space view" value={tab} size="sm" full onChange={setTab} options={[{ value: 'graph' as const, label: 'Moments', icon: Network }, ...options]} />
          </div>
          <div className="relative min-h-0 flex-1">
            {tab === 'graph' && <SpaceCanvas space={space} presence={presence} onOpenPlan={() => setTab('plan')} />}
            {tab === 'chat' && <ChatPanel space={space} presence={presence} focusKey={composerFocus} />}
            {tab === 'plan' && <PlanPanel space={space} />}
          </div>
        </>
      )}

      <ConnectedMoment
        space={space}
        onSayHi={() => {
          setTab('chat')
          setComposerFocus((count) => count + 1)
        }}
      />
      {space.kind === 'group' && <MembersSheet space={space} open={managingMembers} onClose={() => setManagingMembers(false)} />}
      {space.kind === 'pair' && <ConnectionSheet space={space} open={showingDetails} onClose={() => setShowingDetails(false)} />}
    </div>
  )
}

/** A shared space: the constellation two people or a group build together, with chat and a plan. */
export default function SpacePage() {
  const { spaceId = '' } = useParams()
  const db = useDb()
  const me = useMe()
  const navigate = useNavigate()
  const space = db.spaces.find((item) => item.id === spaceId)

  if (!space) {
    return (
      <div className="flex h-full flex-col">
        <PageHeader title="Space not found" backTo="/chats" />
        <div className="flex flex-1 items-center p-4">
          <EmptyState icon={Lock} title="This space is closed" body="It was ended by one of its members, or it belonged to demo data that was reset." action={<Link to="/chats" className={buttonClass({ variant: 'secondary' })}>Back to chats</Link>} />
        </div>
      </div>
    )
  }

  if (space.memberIds.includes(me.id)) return <SpaceView key={`${space.id}-${me.id}`} space={space} />

  const invited = space.invitedIds.includes(me.id)
  const asked = space.requestedIds.includes(me.id)
  const owner = getProfile(db, space.ownerId)
  return (
    <div className="flex h-full flex-col">
      <PageHeader title={space.kind === 'group' ? space.name : 'Private space'} backTo="/chats" />
      <div className="flex flex-1 items-center p-4">
        {invited ? (
          <EmptyState
            icon={Users}
            title={`${owner?.name ?? 'Someone'} invited you`}
            body={`Join ${space.name} to see its moments, chat and plans.`}
            action={
              <Button
                variant="star"
                icon={HandHeart}
                onClick={() => act({ type: 'respondInvite', spaceId: space.id, userId: me.id, accept: true, at: Date.now() }) && toast.success(`You joined ${space.name}`)}
              >
                Join group
              </Button>
            }
          />
        ) : asked ? (
          <EmptyState icon={Users} title="Request sent" body={`${owner?.name ?? 'The organiser'} will see your request to join ${space.name}.`} />
        ) : space.kind === 'group' && space.isPublic ? (
          <EmptyState
            icon={Users}
            title={space.name}
            body={`${space.memberIds.length} people who share ${formatInterests(space.interestIds, 2)}. Ask to join to see their moments and plans.`}
            action={
              <Button icon={HandHeart} onClick={() => act({ type: 'requestJoin', spaceId: space.id, userId: me.id }) && toast.success(`Asked ${owner?.name ?? 'the organiser'} to join`)}>
                Ask to join
              </Button>
            }
          />
        ) : (
          <EmptyState icon={Lock} title="This space is private" body="Only the people in it can see what is inside." action={<Button variant="secondary" onClick={() => navigate('/chats')}>Your chats</Button>} />
        )}
      </div>
    </div>
  )
}
