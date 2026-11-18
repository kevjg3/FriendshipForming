import { CalendarCheck, Clock, Compass, HandHeart, MessageCircle, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Avatar, AvatarStack } from '../../components/ui/Avatar'
import { Button, buttonClass } from '../../components/ui/Button'
import { InterestTag } from '../../components/ui/Chip'
import { EmptyState } from '../../components/ui/EmptyState'
import { toast } from '../../components/ui/Toast'
import type { Connection, Moment, Profile, Space } from '../../data/types'
import { act, actConfirmed } from '../../lib/act'
import { useNow } from '../../lib/hooks'
import { formatInterests } from '../../lib/interests'
import { photoUrl } from '../../lib/photo'
import { getMoment, getProfile, groupInvites, incomingRequests, joinRequests, outgoingRequests, planFor, planIsSet, spaceMessages, spacesFor, spaceTitle, unreadMessages } from '../../lib/selectors'
import { newId, useDb, useMe } from '../../lib/store'
import { timeAgo } from '../../lib/time'
import type { ConnectedState } from '../space/ConnectedMoment'

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-muted">
        {title}
        {count ? <span className="rounded-full bg-lavender-soft px-2 text-lavender-ink">{count}</span> : null}
      </h2>
      <div className="grid gap-3 lg:grid-cols-2">{children}</div>
    </section>
  )
}

/** Two moments joined by a line: the same picture the constellation draws, in miniature. */
function PairPreview({ left, right, pending }: { left: Moment; right: Moment; pending: boolean }) {
  return (
    <div className="flex items-center" aria-hidden>
      <img src={photoUrl(left.photo, 128, 128)} alt="" className="size-16 rounded-full border-[3px] border-surface object-cover shadow-soft" />
      <svg width="44" height="8" className="-mx-1">
        <line x1="0" y1="4" x2="44" y2="4" stroke={pending ? 'var(--color-lavender)' : 'var(--color-star)'} strokeWidth="3" strokeDasharray={pending ? '7 6' : undefined} strokeLinecap="round" className={pending ? 'edge-pending' : undefined} />
      </svg>
      <img src={photoUrl(right.photo, 128, 128)} alt="" className="size-16 rounded-full border-[3px] border-surface object-cover shadow-soft" />
    </div>
  )
}

function RequestCard({ request, from, theirs, mine }: { request: Connection; from: Profile; theirs: Moment; mine: Moment }) {
  const navigate = useNavigate()
  const now = useNow()
  const [accepting, setAccepting] = useState(false)
  const accept = async () => {
    if (accepting) return
    setAccepting(true)
    const spaceId = newId('s')
    try {
    if (!await actConfirmed({ type: 'respondConnection', connectionId: request.id, accept: true, spaceId, at: Date.now() })) return
    // The new space opens with the connection moment (it also announces the connection).
    navigate(`/space/${spaceId}`, { state: { connected: request.id } satisfies ConnectedState })
    } finally { setAccepting(false) }
  }
  return (
    <article className="rounded-card border border-line bg-surface p-4 shadow-soft">
      <div className="flex items-center gap-3">
        <Link to={`/profile/${from.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-full">
          <Avatar profile={from} size={40} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{from.name}</span>
            <span className="block truncate text-sm text-ink-muted">connected a moment to yours · {timeAgo(request.createdAt, now)}</span>
          </span>
        </Link>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <PairPreview left={theirs} right={mine} pending />
        <p className="min-w-0 text-sm text-ink-muted">
          {theirs.place} <span aria-hidden>→</span> <span className="sr-only">connected to</span> your moment at {mine.place}
        </p>
      </div>
      <p className="mt-3 font-medium text-lavender-ink">You both like {formatInterests(request.sharedInterestIds, 2)}</p>
      {request.note && <p className="mt-1 rounded-xl bg-canvas px-3 py-2">“{request.note}”</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="star" icon={HandHeart} disabled={accepting} onClick={() => void accept()}>
          {accepting ? 'Accepting…' : 'Accept'}
        </Button>
        <Button variant="secondary" onClick={() => act({ type: 'respondConnection', connectionId: request.id, accept: false, spaceId: '', at: Date.now() }) && toast.info(`Passed on ${from.name}'s request`)}>
          Decline
        </Button>
      </div>
    </article>
  )
}

function SpaceRow({ space }: { space: Space }) {
  const db = useDb()
  const me = useMe()
  const now = useNow()
  const others = space.memberIds.filter((id) => id !== me.id).map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))
  const messages = spaceMessages(db, space.id)
  const last = messages[messages.length - 1]
  const plan = planFor(db, space.id)
  const unread = unreadMessages(db, space.id, me.id)
  const planLabel = plan ? (planIsSet(plan, space) ? 'Plan set' : plan.status === 'proposed' ? 'Plan proposed' : plan.status === 'cancelled' ? 'Plan cancelled' : 'Plan in draft') : null
  return (
    <Link to={`/space/${space.id}`} className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-soft hover:border-ink/25">
      {space.kind === 'pair' && others[0] ? <Avatar profile={others[0]} size={52} /> : <AvatarStack profiles={others} size={36} max={3} />}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-semibold">{spaceTitle(db, space, me.id)}</span>
          {unread > 0 && <span className="shrink-0 rounded-full bg-lavender-soft px-2 text-sm font-semibold text-lavender-ink">{unread} unread</span>}
          {space.kind === 'group' && <span className="shrink-0 rounded-full bg-canvas px-2 text-[13px] font-semibold text-ink-muted">{space.memberIds.length} people</span>}
        </span>
        <span className="block truncate text-sm text-lavender-ink">{formatInterests(space.interestIds, 2)}</span>
        {last && (
          <span className="block truncate text-sm text-ink-muted">
            {last.system ? '' : `${last.authorId === me.id ? 'You' : (getProfile(db, last.authorId)?.name ?? '')}: `}
            {last.body || 'Shared a moment'} · {timeAgo(last.createdAt, now)}
          </span>
        )}
      </span>
      {planLabel && (
        <span className={`hidden shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold sm:flex ${planLabel === 'Plan set' ? 'bg-star-soft text-star-ink' : 'bg-lavender-soft text-lavender-ink'}`}>
          <CalendarCheck size={14} aria-hidden /> {planLabel}
        </span>
      )}
    </Link>
  )
}

/** Everything between you and other people: requests waiting on you, your shared spaces, and what you sent. */
export default function ConnectionsPage() {
  const db = useDb()
  const me = useMe()
  const now = useNow()
  const navigate = useNavigate()
  const incoming = incomingRequests(db, me.id)
  const invites = groupInvites(db, me.id)
  const joins = joinRequests(db, me.id)
  const outgoing = outgoingRequests(db, me.id)
  const spaces = spacesFor(db, me.id)
  const waiting = incoming.length + invites.length + joins.length

  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Connections" subtitle="Requests, shared spaces and groups" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-4 py-6 md:px-6">
          {waiting > 0 && (
            <Section title="Waiting on you" count={waiting}>
              {incoming.map((request) => {
                const from = getProfile(db, request.fromUserId)
                const theirs = getMoment(db, request.fromMomentId)
                const mine = getMoment(db, request.toMomentId)
                return from && theirs && mine ? <RequestCard key={request.id} request={request} from={from} theirs={theirs} mine={mine} /> : null
              })}
              {invites.map((space) => {
                const owner = getProfile(db, space.ownerId)
                const members = space.memberIds.map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))
                return (
                  <article key={space.id} className="rounded-card border border-line bg-surface p-4 shadow-soft">
                    <p className="flex items-center gap-1.5 text-sm text-ink-muted">
                      <Users size={16} aria-hidden /> {owner?.name ?? 'Someone'} invited you to a group
                    </p>
                    <h3 className="mt-1 font-display text-xl">{space.name}</h3>
                    <div className="mt-2 flex items-center gap-3">
                      <AvatarStack profiles={members} size={32} max={5} />
                      <span className="text-sm text-ink-muted">{members.map((member) => member.name).join(', ')}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {space.interestIds.map((id) => (
                        <InterestTag key={id} id={id} />
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="star"
                        icon={HandHeart}
                        onClick={() => {
                          if (!act({ type: 'respondInvite', spaceId: space.id, userId: me.id, accept: true, at: Date.now() })) return
                          toast.success(`You joined ${space.name}`)
                          navigate(`/space/${space.id}`)
                        }}
                      >
                        Join group
                      </Button>
                      <Button variant="secondary" onClick={() => act({ type: 'respondInvite', spaceId: space.id, userId: me.id, accept: false, at: Date.now() }) && toast.info('Invitation declined')}>
                        Decline
                      </Button>
                    </div>
                  </article>
                )
              })}
              {joins.map(({ space, userId }) => {
                const person = getProfile(db, userId)
                if (!person) return null
                return (
                  <article key={`${space.id}-${userId}`} className="rounded-card border border-line bg-surface p-4 shadow-soft">
                    <div className="flex items-center gap-3">
                      <Avatar profile={person} size={40} />
                      <p>
                        <span className="font-semibold">{person.name}</span> asked to join <span className="font-semibold">{space.name}</span>
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="star" icon={HandHeart} onClick={() => act({ type: 'respondJoin', spaceId: space.id, userId, accept: true, at: Date.now() }) && toast.success(`${person.name} joined ${space.name}`)}>
                        Approve
                      </Button>
                      <Button variant="secondary" onClick={() => act({ type: 'respondJoin', spaceId: space.id, userId, accept: false, at: Date.now() })}>
                        Decline
                      </Button>
                    </div>
                  </article>
                )
              })}
            </Section>
          )}

          <Section title="Your shared spaces">
            {spaces.length === 0 ? (
              <div className="lg:col-span-2">
                <EmptyState
                  icon={MessageCircle}
                  title="No shared spaces yet"
                  body="When someone accepts a connection, the two of you get a private space to chat and plan."
                  action={
                    <Link to="/" className={buttonClass()}>
                      <Compass size={18} aria-hidden /> Explore moments
                    </Link>
                  }
                />
              </div>
            ) : (
              spaces.map((space) => <SpaceRow key={space.id} space={space} />)
            )}
          </Section>

          {outgoing.length > 0 && (
            <Section title="Sent, waiting for a reply">
              {outgoing.map((request) => {
                const to = getProfile(db, request.toUserId)
                const mine = getMoment(db, request.fromMomentId)
                const theirs = getMoment(db, request.toMomentId)
                if (!to || !mine || !theirs) return null
                return (
                  <article key={request.id} className="rounded-card border border-line bg-surface p-4 shadow-soft">
                    <div className="flex items-center gap-4">
                      <PairPreview left={mine} right={theirs} pending />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-semibold">
                          <Clock size={16} className="text-lavender-ink" aria-hidden /> Waiting for {to.name}
                        </p>
                        <p className="text-sm text-ink-muted">
                          {formatInterests(request.sharedInterestIds, 2)} · sent {timeAgo(request.createdAt, now)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link to={`/connect/${theirs.id}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                        View
                      </Link>
                      <Button variant="ghost" size="sm" onClick={() => act({ type: 'cancelConnection', connectionId: request.id }) && toast.info('Request cancelled')}>
                        Cancel request
                      </Button>
                    </div>
                  </article>
                )
              })}
            </Section>
          )}
        </div>
      </div>
    </div>
  )
}
