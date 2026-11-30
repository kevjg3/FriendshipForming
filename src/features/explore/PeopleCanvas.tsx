import { HandHeart, MessageCircle, UserRound, UserRoundPen, Users, UsersRound } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Canvas, FOCUS_ZOOM, type CanvasFocus } from '../../canvas/Canvas'
import { DOCK_WIDTH, DockCard } from '../../canvas/DockCard'
import { CanvasHint } from '../../canvas/CanvasHint'
import { link, type LinkEdge } from '../../canvas/edges'
import { concentric, distance, type Point } from '../../canvas/geometry'
import type { CanvasNode } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { momentCta } from '../../components/momentCta'
import { SharedLine } from '../../components/SharedLine'
import { Avatar, AvatarStack } from '../../components/ui/Avatar'
import { Button, buttonClass } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { InterestTag } from '../../components/ui/Chip'
import { Segmented } from '../../components/ui/Segmented'
import { toast } from '../../components/ui/Toast'
import type { Id, Profile, Space } from '../../data/types'
import { act } from '../../lib/act'
import { useIsDesktop } from '../../lib/hooks'
import { formatInterests, matchesAll, sharedInterests } from '../../lib/interests'
import { photoUrl } from '../../lib/photo'
import { matchHref, useMapMatches } from './useMapMatches'
import { overlapScore, personScore } from '../../lib/score'
import { friendIds, getProfile, momentsBy, peopleInto, relationship } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { GroupSheet } from './GroupSheet'
import { useExplore, useMomentSheet } from './useExplore'

/* Lines this map draws, for the map key. */
const LEGEND = ['accepted', 'pending', 'suggested', 'friend', 'member'] as const

const ME = 'me'
const MORE = 'more'
const CENTER: Point = { x: 0, y: 0 }
const SUGGESTED_EDGES = 6
const MIN_GROUP_PICKS = 2
/** Height of the controls row that floats under the level switch. */
const SECOND_ROW = 48
/** How far up (px) a selected node is moved on a phone so the docked card does not cover it. */
const PHONE_CARD_LIFT = 130

const DESKTOP = {
  me: 80, person: 62, maxPeople: 17,
  rings: [{ radiusX: 250, radiusY: 185, capacity: 7 }, { radiusX: 420, radiusY: 300, capacity: 12 }],
  groupSlots: [{ x: -630, y: -170 }, { x: 630, y: -170 }, { x: -630, y: 170 }, { x: 630, y: 170 }, { x: -640, y: 0 }, { x: 640, y: 0 }],
}
const PHONE = {
  me: 64, person: 52, maxPeople: 6,
  rings: [{ radiusX: 132, radiusY: 148, capacity: 7 }, { radiusX: 150, radiusY: 290, capacity: 12 }],
  groupSlots: [{ x: -92, y: -246 }, { x: 92, y: -246 }, { x: -92, y: 250 }, { x: 92, y: 250 }],
}
const PHONE_GROUP_SLOTS_EXPANDED = [{ x: -92, y: -390 }, { x: 92, y: -390 }, { x: -92, y: 392 }, { x: 92, y: 392 }]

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
  const [showAll, setShowAll] = useState(false)
  const [picking, setPicking] = useState(false)
  const [picked, setPicked] = useState<Id[]>([])
  const [groupOpen, setGroupOpen] = useState(false)
  const interestsKey = explore.interests.join(',')

  useEffect(() => {
    setSelectedId(explore.focus)
    setShowAll(false)
  }, [explore.focus, interestsKey, scope])

  const matches = useMapMatches(db, me.id)
  const matchesByPerson = useMemo(() => {
    const inView = Array.from(matches.values()).filter(({ target }) => matchesAll(target.interestIds, explore.interests))
    return new Map(inView.map((match) => [match.target.ownerId, match]))
  }, [matches, explore.interests])

  const friends = useMemo(() => new Set(friendIds(db, me.id)), [db, me.id])
  const network = useMemo(() => {
    const ids = new Set<Id>(friends)
    friends.forEach((friend) => friendIds(db, friend).forEach((id) => ids.add(id)))
    db.spaces.filter((space) => space.kind === 'group' && (space.memberIds.includes(me.id) || space.invitedIds.includes(me.id))).forEach((space) => space.memberIds.forEach((id) => ids.add(id)))
    db.connections.filter((item) => item.status === 'pending' && (item.fromUserId === me.id || item.toUserId === me.id)).forEach((item) => ids.add(item.fromUserId).add(item.toUserId))
    ids.delete(me.id)
    return ids
  }, [db, friends, me.id])

  const { people, hiddenCount, groups } = useMemo(() => {
    const matching = peopleInto(db, me.id, explore.interests)
      .filter((profile) => scope === 'everyone' || network.has(profile.id))
      .sort((a, b) => Number(friends.has(b.id)) - Number(friends.has(a.id)) || Number(matchesByPerson.has(b.id)) - Number(matchesByPerson.has(a.id)) || personScore(me, b) - personScore(me, a))
    const limit = showAll ? matching.length : spec.maxPeople
    const focused = explore.focus ? matching.find((profile) => profile.id === explore.focus) : undefined
    const top = matching.slice(0, limit)
    const shown = focused && !top.includes(focused) ? [...top.slice(0, -1), focused] : top
    const visibleGroups = db.spaces
      .filter((space) => space.kind === 'group' && (space.isPublic || space.memberIds.includes(me.id) || space.invitedIds.includes(me.id)))
      .filter((space) => matchesAll(space.interestIds, explore.interests))
      .filter((space) => scope === 'everyone' || space.memberIds.includes(me.id) || space.invitedIds.includes(me.id) || space.memberIds.some((id) => friends.has(id)))
      .sort((a, b) => Number(b.memberIds.includes(me.id) || b.invitedIds.includes(me.id)) - Number(a.memberIds.includes(me.id) || a.invitedIds.includes(me.id)) || overlapScore(me.interestIds, b.interestIds) - overlapScore(me.interestIds, a.interestIds))
      .slice(0, spec.groupSlots.length)
    return { people: shown, hiddenCount: matching.length - shown.length, groups: visibleGroups }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, me, interestsKey, scope, showAll, spec, network, friends, explore.focus, matchesByPerson])

  const positions = useMemo(() => {
    const map = new Map<Id, Point>([[me.id, CENTER]])
    const slots = concentric(CENTER, people.length + (hiddenCount > 0 ? 1 : 0), spec.rings)
    people.forEach((person, index) => map.set(person.id, slots[index]))
    if (hiddenCount > 0) map.set(MORE, slots[people.length])
    const groupSlots = !isDesktop && showAll ? PHONE_GROUP_SLOTS_EXPANDED : spec.groupSlots
    assignSlots(groups, groupSlots, map).forEach((point, id) => map.set(id, point))
    return map
  }, [me.id, people, hiddenCount, groups, spec, isDesktop, showAll])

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
        id: ME, type: 'person', position: CENTER, width: spec.me, height: spec.me, className: '', draggable: false, zIndex: 4,
        data: { name: me.name, avatar: me.avatar, me: true, active: selectedId === ME, dim: dim(me.id) },
      },
      ...people.map<CanvasNode>((person) => {
        const relation = relationship(db, me.id, person.id).kind
        return {
          id: person.id, type: 'person', position: at(person.id), width: spec.person, height: spec.person, className: '', draggable: false, zIndex: 3,
          data: {
            match: matchesByPerson.has(person.id), name: person.name, avatar: person.avatar, active: selectedId === person.id, halo: explore.focus === person.id,
            relation: relation === 'friends' ? 'friend' : relation === 'none' ? 'none' : 'pending',
            picked: picked.includes(person.id), dim: dim(person.id),
          },
        }
      }),
      ...groups.map<CanvasNode>((group) => ({
        id: group.id, type: 'group', position: at(group.id), className: '', draggable: false, zIndex: 3,
        data: {
          name: group.name, count: group.memberIds.length, member: group.memberIds.includes(me.id),
          avatars: group.memberIds.map((id) => getProfile(db, id)?.avatar).filter((avatar): avatar is string => Boolean(avatar)),
          active: selectedId === group.id, dim: dim(group.id), labelAbove: at(group.id).y < 0,
        },
      })),
    ]
    if (hiddenCount > 0) nodes.push({ id: MORE, type: 'more', position: at(MORE), width: spec.person, height: spec.person, className: '', draggable: false, zIndex: 2, data: { destination: 'people', count: hiddenCount } })
    return nodes
  }, [db, me, people, groups, hiddenCount, positions, spec, selectedId, neighbours, picked, explore.focus, matchesByPerson])

  const { nodes, onNodesChange } = useSyncedNodes(derived)

  const edges = useMemo<LinkEdge[]>(() => {
    const visible = new Set(people.map((person) => person.id))
    const nodeId = (id: Id) => (id === me.id ? ME : id)
    const faded = (a: Id, b: Id) => Boolean(neighbours && !(neighbours.has(a) && neighbours.has(b) && (selectedId === nodeId(a) || selectedId === nodeId(b) || selectedGroup)))
    const result: LinkEdge[] = []
    let suggested = 0

    for (const person of people) {
      const relation = relationship(db, me.id, person.id)
      // What your matching posts share, or else what your profiles do.
      const shared = matchesByPerson.get(person.id)?.shared ?? sharedInterests(me.interestIds, person.interestIds)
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
      if (space.kind !== 'pair' || space.memberIds.includes(me.id)) continue
      const [a, b] = space.memberIds
      if (visible.has(a) && visible.has(b)) result.push(link(`friends-${space.id}`, a, b, { kind: 'friend', dim: faded(a, b) }))
    }
    for (const group of groups) {
      for (const memberId of group.memberIds) {
        if (memberId !== me.id && !visible.has(memberId)) continue
        result.push(link(`member-${group.id}-${memberId}`, group.id, nodeId(memberId), { kind: 'member', dim: Boolean(neighbours) && selectedId !== group.id && selectedId !== nodeId(memberId) }))
      }
    }
    return result
  }, [db, me, people, groups, neighbours, selectedId, selectedGroup, matchesByPerson])

  const togglePick = useCallback((id: Id) => setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id])), [])

  const onActivate = useCallback(
    (id: string, modifiers: { shift: boolean }) => {
      if (id === MORE) {
        setShowAll(true)
        return
      }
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

  const fitIds = useMemo(() => [ME, ...people.map((person) => person.id), ...groups.map((group) => group.id), ...(hiddenCount > 0 ? [MORE] : [])], [people, groups, hiddenCount])
  const closeCard = () => {
    setSelectedId(null)
    if (explore.focus) explore.set({ focus: null }, { replace: true })
  }
  const cardKey = !picking && (selectedId === ME || selectedPerson || selectedGroup) ? selectedId : null
  /** Nobody else to show with this filter: the map still shows you, with a docked note beside you. */
  const alone = people.length === 0 && !picking
  /** Your network has people in it, but the selected interests hide them all. */
  const networkFilteredOut = explore.interests.length > 0 && peopleInto(db, me.id, []).some((profile) => network.has(profile.id))
  /** Space the "just you" card takes at the bottom of the map, as measured. */
  const [aloneHeight, setAloneHeight] = useState(0)
  const focus: CanvasFocus | null =
    !isDesktop && cardKey ? { id: cardKey, lift: PHONE_CARD_LIFT } : explore.focus && explore.focus === selectedId ? { id: explore.focus, zoom: FOCUS_ZOOM } : null
  const invitees = picked.map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))

  const personCard = (person: Profile) => {
    const relation = relationship(db, me.id, person.id)
    const theirs = momentsBy(db, person.id)
    const match = matchesByPerson.get(person.id)
    const target = match?.target ?? theirs.find((post) => matchesAll(post.interestIds, explore.interests)) ?? theirs[0]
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
        {match ? <p className="mt-2 text-sm font-medium">You and {person.name} both posted about {formatInterests(match.shared, 2)}.</p> :
          <SharedLine mine={me.interestIds} theirs={person.interestIds} className="mt-2" />}
        {theirs.length > 0 && (
          <ul className="mt-3 flex gap-2" aria-label={`${person.name}'s recent moments`}>
            {theirs.slice(0, 4).map((moment) => (
              <li key={moment.id}>
                <button type="button" onClick={() => sheet.open(moment.id)} aria-label={`Open moment at ${moment.place}`} className="block rounded-xl">
                  <img src={photoUrl(moment.photo, 128, 128)} alt="" className="size-16 rounded-xl object-cover" />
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
            !match && cta?.to && (
              <Link to={cta.to} className={buttonClass({ variant: cta.variant })}>
                <cta.icon size={18} aria-hidden /> {cta.label}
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

  return (
    <>
      <Canvas
        legend={LEGEND}
        label="People near you. You are in the middle; people you are connected with come first, then possible matches, and groups sit beside their members. Select a person or group for details."
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onActivate={onActivate}
        onBackgroundClick={closeCard}
        fitKey={`${isDesktop}|${interestsKey}|${scope}|${people.length}|${groups.length}`}
        fitIds={fitIds}
        focus={focus}
        inset={isDesktop ? { top: SECOND_ROW, left: cardKey || alone ? DOCK_WIDTH : 0, bottom: picking ? 110 : 44 } : { top: SECOND_ROW, bottom: picking ? 130 : alone ? Math.max(aloneHeight, 84) : 84 }}
      />

      <div className="no-scrollbar absolute top-[3.75rem] right-16 left-3 z-10 flex items-center gap-2 overflow-x-auto pb-1">
        <div className="shrink-0">
          <Segmented label="Who to show" size="sm" value={scope} options={SCOPES} onChange={setScope} />
        </div>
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
      </div>

      {/* Docked like any other card, with the map fitted around it, so it never sits on top of you. */}
      <DockCard cardKey={alone && !cardKey ? `alone-${scope}` : null} onHeight={setAloneHeight}>
        {scope === 'network' && networkFilteredOut ? (
          <EmptyState
            docked
            icon={Users}
            title="Just you so far"
            body="Nobody in your network matches this filter."
            action={<Button variant="secondary" onClick={() => explore.set({ interests: [], focus: null })}>Show all interests</Button>}
          />
        ) : scope === 'network' ? (
          <EmptyState
            docked
            icon={Users}
            title="Just you so far"
            body="Nobody in your network yet. Connect through a moment and they appear here."
            action={<Button variant="secondary" onClick={() => setScope('everyone')}>Show everyone</Button>}
          />
        ) : explore.interests.length > 0 ? (
          <EmptyState
            docked
            icon={Users}
            title="Just you so far"
            body="Nobody here matches this filter yet."
            action={<Button variant="secondary" onClick={() => explore.set({ interests: [], focus: null })}>Show everything</Button>}
          />
        ) : (
          <EmptyState docked icon={Users} title="Just you so far" body="Nobody else has joined yet. Invite a friend, and they will appear here." />
        )}
      </DockCard>

      {picking && (
        <div className="absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-lift md:bottom-5" role="region" aria-label="Start a group">
          <AvatarStack profiles={invitees} size={32} max={5} />
          <p className="min-w-40 flex-1 font-medium" aria-live="polite">
            {picked.length === 0 ? 'Tap the people you want in the group' : picked.length < MIN_GROUP_PICKS ? 'Pick at least one more person' : `${picked.length} people selected`}
          </p>
          <Button size="sm" icon={UsersRound} disabled={picked.length < MIN_GROUP_PICKS} onClick={() => setGroupOpen(true)}>
            Invite as a group
          </Button>
          <Button variant="secondary" size="sm" onClick={stopPicking}>
            Cancel
          </Button>
        </div>
      )}

      {!cardKey && !picking && people.length > 0 && (
        <CanvasHint>
          Your connections come first, then possible matches. Select someone to see who they know.
        </CanvasHint>
      )}

      <DockCard cardKey={cardKey} onClose={closeCard}>
        {selectedId === ME ? (
          <>
            <h2 className="pr-8 font-display text-2xl">You are here</h2>
            <p className="mt-1 text-ink-muted">Solid lines are people you are connected with. Dotted lines are people you could connect with.</p>
            <Link to="/profile?tab=interests" className={`${buttonClass({ variant: 'secondary' })} mt-3`}>
              <UserRoundPen size={18} aria-hidden /> Edit your interests
            </Link>
          </>
        ) : selectedPerson ? (
          personCard(selectedPerson)
        ) : selectedGroup ? (
          groupCard(selectedGroup)
        ) : null}
      </DockCard>

      <GroupSheet open={groupOpen} onClose={() => setGroupOpen(false)} invitees={invitees} onCreated={stopPicking} />
    </>
  )
}
