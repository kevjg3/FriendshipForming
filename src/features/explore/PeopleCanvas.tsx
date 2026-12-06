import { ChevronLeft, ChevronRight, HandHeart, MessageCircle, UserRound, UserRoundPen, Users, UsersRound, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Canvas } from '../../canvas/Canvas'
import { CanvasHint } from '../../canvas/CanvasHint'
import { link, type LinkEdge } from '../../canvas/edges'
import { concentric, distance, type Point } from '../../canvas/geometry'
import type { CanvasNode } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { momentCta } from '../../components/momentCta'
import { SharedLine } from '../../components/SharedLine'
import { Avatar, AvatarStack } from '../../components/ui/Avatar'
import { Button, IconButton, buttonClass } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { InterestTag } from '../../components/ui/Chip'
import { Segmented } from '../../components/ui/Segmented'
import { toast } from '../../components/ui/Toast'
import type { Id, Profile, Space } from '../../data/types'
import { act } from '../../lib/act'
import { useIsDesktop } from '../../lib/hooks'
import { formatInterests, matchesAll, sharedInterests } from '../../lib/interests'
import { photoUrl } from '../../lib/photo'
import { matchHref, useMapMatches, useMapResults } from './useMapMatches'
import { overlapScore, personScore } from '../../lib/score'
import { friendIds, getProfile, peopleInto, relationship } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { GroupSheet } from './GroupSheet'
import { useExplore, useMomentSheet } from './useExplore'

/* Lines this map draws, for the map key. */
const LEGEND = ['accepted', 'pending', 'suggested', 'friend', 'member'] as const

const ME = 'me'
const CENTER: Point = { x: 0, y: 0 }
const SUGGESTED_EDGES = 6
const MIN_GROUP_PICKS = 2
const DESKTOP = {
  me: 80, person: 64, maxPeople: 12,
  rings: [{ radiusX: 250, radiusY: 145, capacity: 6 }, { radiusX: 390, radiusY: 245, capacity: 6 }],
  groupSlots: [{ x: -520, y: -155 }, { x: 520, y: -155 }, { x: -520, y: 155 }, { x: 520, y: 155 }, { x: -520, y: 0 }, { x: 520, y: 0 }],
}
const PHONE = {
  me: 64, person: 58, maxPeople: 5,
  rings: [{ radiusX: 116, radiusY: 122, capacity: 5 }],
  groupSlots: [{ x: -88, y: -220 }, { x: 88, y: -220 }, { x: -88, y: 220 }, { x: 88, y: 220 }],
}

type Scope = 'everyone' | 'network'
const SCOPES = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'network', label: 'My network' },
] as const

/** Where a group should sit: the free slot nearest to its members. */
function assignSlots(groups: Space[], slots: Point[], positions: Map<Id, Point>): Map<Id, Point> {
  const free = [...slots]
  const placed = new Map<Id, Point>()
  for (const group of groups) {
    if (free.length === 0) break
    const members = group.memberIds.map((id) => positions.get(id)).filter((point): point is Point => Boolean(point))
    const anchor = members.length
      ? { x: members.reduce((sum, point) => sum + point.x, 0) / members.length, y: members.reduce((sum, point) => sum + point.y, 0) / members.length }
      : free[0]
    free.sort((a, b) => distance(a, anchor) - distance(b, anchor))
    placed.set(group.id, free.shift()!)
  }
  return placed
}

/**
 * The people behind the moments. You are in the middle; your connections are placed first, then
 * possible matches, then whoever shares the most with you, and groups sit beside their members.
 * Select someone to see their corner of the network, or pick several people to start a group.
 */
export function PeopleCanvas() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const sheet = useMomentSheet()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const spec = isDesktop ? DESKTOP : PHONE
  const [selectedId, setSelectedId] = useState<Id | null>(explore.focus)
  const [scope, setScope] = useState<Scope>('everyone')
  const [pageOverride, setPageOverride] = useState<number | null>(null)
  const [picking, setPicking] = useState(false)
  const [picked, setPicked] = useState<Id[]>([])
  const [groupOpen, setGroupOpen] = useState(false)
  const interestsKey = explore.interests.join(',')
  const searching = explore.interests.length > 0
  const results = useMapResults(db, me, explore.interests)

  useEffect(() => {
    setSelectedId(explore.focus)
  }, [explore.focus, interestsKey, scope])
  useEffect(() => setPageOverride(null), [interestsKey, scope])

  const matches = useMapMatches(db, me.id)
  const matchesByPerson = useMemo(() => {
    return new Map([...results.people].flatMap(([id, posts]) => {
      const first = posts.map((post) => matches.get(post.id)).find((match) => match !== undefined)
      return first ? [[id, first] as const] : []
    }))
  }, [matches, results.people])

  const friends = useMemo(() => new Set(friendIds(db, me.id)), [db, me.id])
  const network = useMemo(() => {
    const ids = new Set<Id>(friends)
    friends.forEach((friend) => friendIds(db, friend).forEach((id) => ids.add(id)))
    db.spaces.filter((space) => space.kind === 'group' && (space.memberIds.includes(me.id) || space.invitedIds.includes(me.id))).forEach((space) => space.memberIds.forEach((id) => ids.add(id)))
    db.connections.filter((item) => item.status === 'pending' && (item.fromUserId === me.id || item.toUserId === me.id)).forEach((item) => ids.add(item.fromUserId).add(item.toUserId))
    ids.delete(me.id)
    return ids
  }, [db, friends, me.id])

  const { people, groups, count, page, pages } = useMemo(() => {
    const matching = peopleInto(db, me.id, [])
      .filter((profile) => !searching || results.people.has(profile.id))
      .filter((profile) => scope === 'everyone' || network.has(profile.id))
      .sort((a, b) => Number(friends.has(b.id)) - Number(friends.has(a.id)) ||
        Number(matchesByPerson.has(b.id)) - Number(matchesByPerson.has(a.id)) ||
        (results.people.get(b.id)?.length ?? 0) - (results.people.get(a.id)?.length ?? 0) || personScore(me, b) - personScore(me, a))
    const pages = Math.max(1, Math.ceil(matching.length / spec.maxPeople))
    const focused = explore.focus ? matching.findIndex((profile) => profile.id === explore.focus) : -1
    const page = Math.min(pages - 1, pageOverride ?? Math.max(0, Math.floor(focused / spec.maxPeople)))
    const visibleGroups = db.spaces
      .filter((space) => space.kind === 'group' && (space.isPublic || space.memberIds.includes(me.id) || space.invitedIds.includes(me.id)))
      .filter((space) => matchesAll(space.interestIds, explore.interests))
      .filter((space) => scope === 'everyone' || space.memberIds.includes(me.id) || space.invitedIds.includes(me.id) || space.memberIds.some((id) => friends.has(id)))
      .sort((a, b) => Number(b.memberIds.includes(me.id) || b.invitedIds.includes(me.id)) - Number(a.memberIds.includes(me.id) || a.invitedIds.includes(me.id)) || overlapScore(me.interestIds, b.interestIds) - overlapScore(me.interestIds, a.interestIds))
      .slice(0, spec.groupSlots.length)
    return { people: matching.slice(page * spec.maxPeople, (page + 1) * spec.maxPeople), groups: visibleGroups, count: matching.length, page, pages }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, me, interestsKey, scope, pageOverride, spec, network, friends, explore.focus, matchesByPerson, results.people, searching])

  const positions = useMemo(() => {
    const map = new Map<Id, Point>([[me.id, CENTER]])
    const slots = concentric(CENTER, people.length, spec.rings)
    people.forEach((person, index) => map.set(person.id, slots[index]))
    assignSlots(groups, spec.groupSlots, map).forEach((point, id) => map.set(id, point))
    return map
  }, [me.id, people, groups, spec])

  const selectedPerson = selectedId ? people.find((person) => person.id === selectedId) : undefined
  const selectedGroup = selectedId ? groups.find((group) => group.id === selectedId) : undefined

  /** Everyone and everything one step away from the selected node. */
  const neighbours = useMemo(() => {
    if (selectedPerson) {
      const ids = new Set<Id>([selectedPerson.id, ...friendIds(db, selectedPerson.id)])
      groups.filter((group) => group.memberIds.includes(selectedPerson.id)).forEach((group) => ids.add(group.id))
      if (relationship(db, me.id, selectedPerson.id).kind !== 'none') ids.add(me.id)
      return ids
    }
    if (selectedGroup) return new Set<Id>([selectedGroup.id, ...selectedGroup.memberIds])
    return null
  }, [db, groups, me.id, selectedGroup, selectedPerson])

  const derived = useMemo<CanvasNode[]>(() => {
    const at = (id: Id) => positions.get(id) ?? CENTER
    const dim = (id: Id) => Boolean(neighbours && !neighbours.has(id))
    const nodes: CanvasNode[] = [
      {
        id: ME, type: 'person', position: CENTER, width: spec.me, height: spec.me, className: '!cursor-pointer', draggable: false, zIndex: 4,
        data: { name: me.name, avatar: me.avatar, me: true, active: selectedId === ME, dim: dim(me.id) },
      },
      ...people.map<CanvasNode>((person) => {
        const relation = relationship(db, me.id, person.id).kind
        const moments = results.people.get(person.id)?.length ?? 0
        return {
          id: person.id, type: 'person', position: at(person.id), width: spec.person, height: spec.person, className: '!cursor-pointer', draggable: false, zIndex: 3,
          data: {
            match: matchesByPerson.has(person.id), name: person.name, avatar: person.avatar, active: selectedId === person.id, halo: explore.focus === person.id,
            relation: relation === 'friends' ? 'friend' : relation === 'none' ? 'none' : 'pending',
            detail: searching ? `${moments} ${moments === 1 ? 'moment' : 'moments'}` : undefined,
            picked: picked.includes(person.id), dim: dim(person.id),
          },
        }
      }),
      ...groups.map<CanvasNode>((group) => ({
        id: group.id, type: 'group', position: at(group.id), className: '!cursor-pointer', draggable: false, zIndex: 3,
        data: {
          name: group.name, count: group.memberIds.length, member: group.memberIds.includes(me.id),
          avatars: group.memberIds.map((id) => getProfile(db, id)?.avatar).filter((avatar): avatar is string => Boolean(avatar)),
          active: selectedId === group.id, dim: dim(group.id), labelAbove: at(group.id).y < 0,
        },
      })),
    ]
    return nodes
  }, [db, me, people, groups, positions, spec, selectedId, neighbours, picked, explore.focus, matchesByPerson, results.people, searching])

  const { nodes, onNodesChange } = useSyncedNodes(derived)

  const edges = useMemo<LinkEdge[]>(() => {
    const visible = new Set(people.map((person) => person.id))
    const nodeId = (id: Id) => (id === me.id ? ME : id)
    const faded = (a: Id, b: Id) => Boolean(neighbours && !(neighbours.has(a) && neighbours.has(b) && (selectedId === nodeId(a) || selectedId === nodeId(b) || selectedGroup)))
    const result: LinkEdge[] = []
    let suggested = 0

    for (const person of people) {
      const relation = relationship(db, me.id, person.id)
      const shared = matchesByPerson.get(person.id)?.shared ?? (searching ? [] : sharedInterests(me.interestIds, person.interestIds))
      const selected = selectedId === person.id
      if (relation.kind === 'friends') {
        result.push(link(`me-${person.id}`, ME, person.id, { kind: 'accepted', label: selected ? formatInterests(relation.space.interestIds, 1) : undefined, dim: faded(me.id, person.id) }))
      } else if (relation.kind === 'pending-in' || relation.kind === 'pending-out') {
        result.push(link(`me-${person.id}`, ME, person.id, { kind: 'pending', label: selected ? (relation.kind === 'pending-in' ? 'Waiting for you' : `Waiting for ${person.name}`) : undefined, dim: faded(me.id, person.id) }))
      } else if (suggested < SUGGESTED_EDGES && shared.length > 0) {
        result.push(link(`me-${person.id}`, ME, person.id, { kind: 'suggested', label: selected ? formatInterests(shared, 1) : undefined, dim: Boolean(neighbours) && !selected }))
        suggested += 1
      }
    }
    for (const space of db.spaces) {
      if (searching || space.kind !== 'pair' || space.memberIds.includes(me.id)) continue
      const [a, b] = space.memberIds
      if (visible.has(a) && visible.has(b)) result.push(link(`friends-${space.id}`, a, b, { kind: 'friend', dim: faded(a, b) }))
    }
    for (const group of groups) {
      if (searching && !selectedGroup) continue
      for (const memberId of group.memberIds) {
        if (memberId !== me.id && !visible.has(memberId)) continue
        result.push(link(`member-${group.id}-${memberId}`, group.id, nodeId(memberId), { kind: 'member', dim: Boolean(neighbours) && selectedId !== group.id && selectedId !== nodeId(memberId) }))
      }
    }
    return result
  }, [db, me, people, groups, neighbours, selectedId, selectedGroup, matchesByPerson, searching])

  const togglePick = useCallback((id: Id) => setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id])), [])

  const onActivate = useCallback(
    (id: string, modifiers: { shift: boolean }) => {
      const isPerson = people.some((person) => person.id === id)
      if (isPerson && (picking || modifiers.shift)) {
        setPicking(true)
        setSelectedId(null)
        togglePick(id)
        return
      }
      setSelectedId((current) => (current === id ? null : id))
    },
    [people, picking, togglePick],
  )

  const stopPicking = () => {
    setPicking(false)
    setPicked([])
  }

  const closeCard = () => {
    setSelectedId(null)
    if (explore.focus) explore.set({ focus: null }, { replace: true })
  }
  const cardKey = !picking && (selectedId === ME || selectedPerson || selectedGroup) ? selectedId : null
  /** Nobody else to show with this filter: the map still shows you, with a docked note beside you. */
  const alone = people.length === 0 && !picking
  /** Your network has people in it, but the selected interests hide them all. */
  const networkFilteredOut = explore.interests.length > 0 && peopleInto(db, me.id, []).some((profile) => network.has(profile.id))
  const invitees = picked.map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))
  const jumpToPage = (index: number) => {
    closeCard()
    setPageOverride(index)
  }

  const personCard = (person: Profile) => {
    const relation = relationship(db, me.id, person.id)
    const theirs = results.people.get(person.id) ?? []
    const match = matchesByPerson.get(person.id)
    const target = match?.target ?? theirs[0]
    const cta = target ? momentCta(db, me.id, target) : null
    return (
      <>
        <div className="flex items-center gap-3 pr-8">
          <Avatar profile={person} size={52} />
          <div className="min-w-0">
            <h2 className="truncate font-display text-2xl">{person.name}</h2>
            <p className="truncate text-sm text-ink-muted">{person.neighborhood}</p>
          </div>
        </div>
        <p className="mt-2 text-sm font-semibold text-lavender-ink">
          {relation.kind === 'friends' ? 'Connected' : relation.kind === 'pending-out' ? 'Request sent' :
            relation.kind === 'pending-in' ? 'Request waiting for you' : 'No connection yet'}
        </p>
        {searching && <p className="mt-1 text-sm text-ink-muted">
          {theirs.length} {theirs.length === 1 ? 'moment matches' : 'moments match'} {formatInterests(explore.interests, 3)}.
        </p>}
        {match ? <p className="mt-2 text-sm font-medium">You and {person.name} both posted about {formatInterests(match.shared, 2)}.</p> :
          !searching && <SharedLine mine={me.interestIds} theirs={person.interestIds} className="mt-2" />}
        {theirs.length > 0 && (
          <ul className="mt-3 grid max-h-44 grid-cols-2 gap-2 overflow-y-auto py-0.5" aria-label={`${person.name}'s ${searching ? 'matching' : 'recent'} moments`}>
            {theirs.map((moment) => (
              <li key={moment.id} className="min-w-0">
                <button type="button" onClick={() => sheet.open(moment.id)} aria-label={`Open moment at ${moment.place}: ${moment.caption}`} className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-line bg-canvas p-1.5 text-left hover:border-lavender">
                  <img src={photoUrl(moment.photo, 96, 96)} alt="" loading="lazy" className="size-10 shrink-0 rounded-lg bg-line object-cover" />
                  <span className="truncate text-sm font-semibold">{moment.place || moment.caption}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {match && cta && <Link to={matchHref(match)} className={buttonClass()}><cta.icon size={18} aria-hidden /> Connect moments</Link>}
          {relation.kind === 'friends' ? (
            <Link to={`/space/${relation.space.id}`} className={buttonClass({ variant: 'star' })}>
              <MessageCircle size={18} aria-hidden /> Open shared space
            </Link>
          ) : (
            !match && (cta?.hintAction || cta?.to) && (
              <Link to={cta.hintAction?.to ?? cta.to!} className={buttonClass({ variant: cta.variant })}>
                <cta.icon size={18} aria-hidden /> {cta.hintAction?.label ?? cta.label}
              </Link>
            )
          )}
          <Link to={`/profile/${person.id}`} className={buttonClass({ variant: 'secondary' })}>
            <UserRound size={18} aria-hidden /> Profile
          </Link>
          <Button
            variant="ghost"
            icon={UsersRound}
            onClick={() => {
              setPicking(true)
              setPicked([person.id])
              setSelectedId(null)
            }}
          >
            Start a group
          </Button>
        </div>
      </>
    )
  }

  const groupCard = (group: Space) => {
    const members = group.memberIds.map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))
    const owner = getProfile(db, group.ownerId)
    const isMember = group.memberIds.includes(me.id)
    const invited = group.invitedIds.includes(me.id)
    const asked = group.requestedIds.includes(me.id)
    return (
      <>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-muted">
          <Users size={15} aria-hidden /> Group · {members.length} people
        </p>
        <h2 className="pr-8 font-display text-2xl">{group.name}</h2>
        <div className="mt-2 flex items-center gap-3">
          <AvatarStack profiles={members} size={32} max={5} />
          <span className="min-w-0 truncate text-sm text-ink-muted">{members.map((member) => (member.id === me.id ? 'You' : member.name)).join(', ')}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {group.interestIds.map((id) => (
            <InterestTag key={id} id={id} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {isMember ? (
            <Link to={`/space/${group.id}`} className={buttonClass({ variant: 'star' })}>
              <MessageCircle size={18} aria-hidden /> Open group space
            </Link>
          ) : invited ? (
            <Button
              variant="star"
              icon={HandHeart}
              onClick={() => {
                if (!act({ type: 'respondInvite', spaceId: group.id, userId: me.id, accept: true, at: Date.now() })) return
                toast.success(`You joined ${group.name}`)
                navigate(`/space/${group.id}`)
              }}
            >
              Accept invitation
            </Button>
          ) : asked ? (
            <p className="rounded-full bg-lavender-soft px-3 py-2 text-sm font-semibold text-lavender-ink">Asked to join · waiting for {owner?.name ?? 'the organiser'}</p>
          ) : (
            <Button icon={HandHeart} onClick={() => act({ type: 'requestJoin', spaceId: group.id, userId: me.id }) && toast.success(`Asked ${owner?.name ?? 'the organiser'} to join ${group.name}`)}>
              Ask to join
            </Button>
          )}
        </div>
      </>
    )
  }

  const hint = !cardKey && !picking && people.length > 0
  const empty = scope === 'network' && networkFilteredOut
    ? { body: 'Nobody in your network matches this filter.', action: 'Show all interests', run: () => explore.set({ interests: [], focus: null }) }
    : scope === 'network'
      ? { body: 'Nobody in your network yet. Connect through a moment and they appear here.', action: 'Show everyone', run: () => setScope('everyone') }
      : searching
        ? { body: 'Nobody has posted a moment matching every selected interest yet.', action: 'Show everything', run: () => explore.set({ interests: [], focus: null }) }
        : { body: 'Nobody else has joined yet. Invite a friend, and they will appear here.' }

  return (
    <div className="absolute inset-x-0 top-[3.75rem] bottom-0 flex flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-line/70 px-3 pb-2 md:px-5">
        <Segmented label="Who to show" size="sm" value={scope} options={SCOPES} onChange={setScope} />
        {!picking && (
          <Button
            variant="secondary"
            size="sm"
            icon={UsersRound}
            className="shrink-0"
            onClick={() => {
              setPicking(true)
              setSelectedId(null)
            }}
          >
            New group
          </Button>
        )}
        <div className="flex min-h-8 w-full min-w-0 items-center justify-between gap-2 md:w-auto md:flex-1">
          <p className="text-sm font-semibold text-ink" aria-live="polite">
            {count} {count === 1 ? 'person' : 'people'}{searching ? ` with moments in ${formatInterests(explore.interests, 3)}` : ''}
          </p>
          {pages > 1 && (
            <div className="flex shrink-0 items-center gap-1" role="group" aria-label="People result pages">
              <IconButton icon={ChevronLeft} label="Previous people" disabled={page === 0} className="!size-8" onClick={() => jumpToPage(page - 1)} />
              <span className="px-1 text-xs font-semibold tabular-nums" aria-live="polite">{page + 1} / {pages}</span>
              <IconButton icon={ChevronRight} label="Next people" disabled={page === pages - 1} className="!size-8" onClick={() => jumpToPage(page + 1)} />
            </div>
          )}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative min-h-0 min-w-0 flex-1">
          <Canvas
            compact
            legend={LEGEND}
            label={searching ? 'People whose moments match your search. Select a person to see their matching moments and how you can connect.' : 'People near you. You are in the middle; people you are connected with come first, then possible matches. Select a person or group for details.'}
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onActivate={onActivate}
            onBackgroundClick={closeCard}
            fitKey={`${isDesktop}|${interestsKey}|${scope}|${page}|${people.length}|${groups.length}`}
            fitCenter={CENTER}
            inset={{ bottom: 40 }}
          />
          {hint && (
            <CanvasHint>
              {searching ? 'Select someone to see the moments they shared under these interests.' : 'Your connections come first, then possible matches. Select someone to see who they know.'}
            </CanvasHint>
          )}
        </div>
        {(cardKey || alone) && (
          <section tabIndex={-1} aria-label={cardKey ? 'People map details' : 'People results'} className="paper relative z-10 max-h-[49%] shrink-0 overflow-y-auto border-t border-line bg-surface px-4 py-3 text-ink focus-visible:outline focus-visible:outline-lavender md:max-h-none md:w-80 md:border-t-0 md:border-l md:px-5 md:py-5 xl:w-96">
            {cardKey && <button type="button" onClick={closeCard} aria-label="Close" className="absolute top-2 right-2 grid size-9 place-items-center rounded-full hover:bg-canvas"><X size={19} aria-hidden /></button>}
            {selectedId === ME ? (
              <>
                <h2 className="pr-8 font-display text-2xl">You are here</h2>
                <p className="mt-1 text-ink-muted">Solid lines are people you are connected with. Dotted lines are people you could connect with.</p>
                <Link to="/profile?tab=interests" className={`${buttonClass({ variant: 'secondary' })} mt-3`}>
                  <UserRoundPen size={18} aria-hidden /> Edit your interests
                </Link>
              </>
            ) : selectedPerson ? personCard(selectedPerson) : selectedGroup ? groupCard(selectedGroup) : (
              <EmptyState docked icon={Users} title="Just you so far" body={empty.body}
                action={empty.run && <Button variant="secondary" onClick={empty.run}>{empty.action}</Button>}
              />
            )}
          </section>
        )}
      </div>
      {picking && (
        <div className="paper z-10 flex shrink-0 flex-wrap items-center gap-3 border-t border-line bg-surface px-4 py-3 text-ink" role="region" aria-label="Start a group">
          <AvatarStack profiles={invitees} size={32} max={5} />
          <p className="min-w-40 flex-1 font-medium" aria-live="polite">
            {picked.length === 0 ? 'Tap the people you want in the group' : picked.length < MIN_GROUP_PICKS ? 'Pick at least one more person' : `${picked.length} people selected`}
          </p>
          <Button size="sm" icon={UsersRound} disabled={picked.length < MIN_GROUP_PICKS} onClick={() => setGroupOpen(true)}>Invite as a group</Button>
          <Button variant="secondary" size="sm" onClick={stopPicking}>Cancel</Button>
        </div>
      )}
      <GroupSheet open={groupOpen} onClose={() => setGroupOpen(false)} invitees={invitees} onCreated={stopPicking} />
    </div>
  )
}
