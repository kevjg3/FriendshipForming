import { HandHeart, MessageCircle, UserRound, UserRoundPen, Users, UsersRound, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Canvas, type CanvasFocus } from '../../canvas/Canvas'
import { CanvasHint } from '../../canvas/CanvasHint'
import { link } from '../../canvas/edges'
import type { CanvasNode } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { momentCta } from '../../components/momentCta'
import { SharedLine } from '../../components/SharedLine'
import { Avatar, AvatarStack } from '../../components/ui/Avatar'
import { Button, buttonClass } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { InterestTag } from '../../components/ui/Chip'
import { toast } from '../../components/ui/Toast'
import type { Id, Profile, Space } from '../../data/types'
import { act } from '../../lib/act'
import { useCloseOnEscape, useIsDesktop } from '../../lib/hooks'
import { commonInterests, formatInterests, interestName, matchesAll, rootOf, rootsOf, sharedInterests } from '../../lib/interests'
import { photoUrl } from '../../lib/photo'
import { matchHref, useMapMatches, useMapResults } from './useMapMatches'
import { overlapScore } from '../../lib/score'
import { getProfile, isBlocked, peopleInto, relationship } from '../../lib/selectors'
import { DISCOVERY_CENTER, discoveryPositions, socialPaths } from './discoveryLayout'
import { neighborhoodDistance } from './discoveryLocation'
import { useDb, useMe } from '../../lib/store'
import { buildCommunityRegions, CommunityRegions } from './CommunityRegions'
import { GroupSheet } from './GroupSheet'
import { useExplore, useMomentSheet } from './useExplore'

const LEGEND = ['accepted', 'pending', 'friend'] as const
const ME = 'me'
const MIN_GROUP_PICKS = 2
const CROSS_LINK_ZOOM = 1.2
const DESKTOP = { me: 92, byDegree: [78, 64, 56, 50], unconnected: 46, label: 118 }
const PHONE = { me: 82, byDegree: [74, 64, 58, 52], unconnected: 48, label: 98 }

export function PeopleCanvas() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const sheet = useMomentSheet()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const spec = isDesktop ? DESKTOP : PHONE
  const [selectedId, setSelectedId] = useState<Id | null>(explore.focus)
  const [hoveredId, setHoveredId] = useState<Id | null>(null)
  const [hoveredCommunity, setHoveredCommunity] = useState<string | null>(null)
  const [camera, setCamera] = useState<CanvasFocus | null>(explore.focus ? { id: explore.focus } : null)
  const [showCrossLinks, setShowCrossLinks] = useState(false)
  const [picking, setPicking] = useState(false)
  const [picked, setPicked] = useState<Id[]>([])
  const [groupOpen, setGroupOpen] = useState(false)
  const interestsKey = explore.interests.join(',')
  const searching = explore.interests.length > 0
  const results = useMapResults(db, me, explore.interests)

  useEffect(() => {
    setSelectedId(explore.focus)
    setHoveredId(null)
    setHoveredCommunity(null)
    setCamera(explore.focus ? { id: explore.focus } : null)
  }, [explore.focus, interestsKey])

  const matches = useMapMatches(db, me.id)
  const matchesByPerson = useMemo(() => {
    return new Map([...results.people].flatMap(([id, posts]) => {
      const first = posts.map((post) => matches.get(post.id)).find((match) => match !== undefined)
      return first ? [[id, first] as const] : []
    }))
  }, [matches, results.people])

  const { profiles, network, groups } = useMemo(() => {
    const profiles = peopleInto(db, me.id, [])
    return {
      profiles,
      network: socialPaths(db, me.id, new Set(profiles.map(({ id }) => id))),
      groups: db.spaces.filter((space) => space.kind === 'group' &&
        !isBlocked(db, me.id, space.ownerId) &&
        (space.isPublic || space.memberIds.includes(me.id) || space.invitedIds.includes(me.id)) &&
        matchesAll(space.interestIds, explore.interests)),
    }
  }, [db, me.id, explore.interests])
  const { paths, neighbours, pairs, islands } = network
  const candidates = useMemo(() => {
    const context = new Set(searching ? [...results.people.keys()].flatMap((id) => paths.get(id)?.slice(1, -1) ?? []) : [])
    const relevance = (person: Profile) => Math.max(overlapScore(me.interestIds, person.interestIds),
      ...(results.people.get(person.id) ?? []).map((moment) => overlapScore(me.interestIds, moment.interestIds)))
    const ranked = profiles.filter(({ id }) => !searching || results.people.has(id) || context.has(id))
      .map((person) => ({ person, rank: relevance(person), degree: (paths.get(person.id)?.length ?? Infinity) - 1, relation: relationship(db, me.id, person.id).kind }))
      .sort((a, b) => (a.degree === b.degree ? 0 : a.degree - b.degree) ||
        Number(b.relation.startsWith('pending')) - Number(a.relation.startsWith('pending')) ||
        Number(matchesByPerson.has(b.person.id)) - Number(matchesByPerson.has(a.person.id)) || b.rank - a.rank ||
        a.person.id.localeCompare(b.person.id))
    return ranked.map(({ person, degree, relation, rank }) => {
      const path = paths.get(person.id)
      const island = islands.get(person.id)
      const tags = [...person.interestIds, ...(results.people.get(person.id) ?? []).flatMap((moment) => moment.interestIds)]
      const shared = sharedInterests(tags, me.interestIds)
      const interest = rootOf(shared[0] ?? '') ?? rootsOf(tags)[0]
      const cluster = path ? `network:${path[1]}`
        : island ? `island:${island.root}` : relation.startsWith('pending') ? 'pending' : interest ? `strangers:${interest}` : ''
      const diameter = path ? spec.byDegree[Math.min(degree, spec.byDegree.length) - 1] : spec.unconnected
      const band = path ? Math.min(1.4 + (degree - 1) * 1.15, 5) : relation.startsWith('pending') ? 2
        : island ? 3.65 + (1.2 * island.depth) / (island.depth + 3) : matchesByPerson.has(person.id) ? 2.85 : 3.55
      return { id: person.id, person, cluster, degree, parent: degree > 1 && path ? path.at(-2) : island?.parent, relation,
        contextOnly: searching && !results.people.has(person.id), diameter, relevance: rank, band,
        miles: neighborhoodDistance(me.neighborhood, person.neighborhood) }
    })
  }, [profiles, searching, results.people, me, db, paths, islands, matchesByPerson, spec])
  const positions = useMemo(() => discoveryPositions(candidates, { id: me.id, diameter: spec.me }, spec.label,
    { wide: isDesktop, links: pairs }), [candidates, me.id, spec, isDesktop, pairs])
  const byId = useMemo(() => new Map(candidates.map((item) => [item.id, item])), [candidates])
  const regions = useMemo(() => buildCommunityRegions(candidates, positions), [candidates, positions])
  const selectedPerson = selectedId ? byId.get(selectedId)?.person : undefined
  const selectedGroup = groups.find(({ id }) => id === selectedId)
  const focusId = selectedId ?? hoveredId
  const focused = !picking && !selectedGroup && focusId ? byId.get(focusId) : undefined
  const communityPreview = !picking && !focusId ? hoveredCommunity : null
  const hasFocus = Boolean(focused || communityPreview || selectedGroup)
  const focusPath = focused ? paths.get(focused.id) : undefined
  const localConnections = focused ? neighbours.get(focused.id) : undefined
  const related = new Set(focused ? [focused.id, ...(focusPath ?? []), ...(localConnections ?? [])] : [])
  const secondary = new Set<Id>()
  for (const id of localConnections ?? []) {
    if (id === me.id) continue
    for (const next of neighbours.get(id) ?? []) secondary.add(next)
  }
  if (focused?.cluster) {
    for (const { id, cluster } of candidates) if (cluster === focused.cluster) secondary.add(id)
  }
  if (communityPreview) {
    for (const { id, cluster } of candidates) if (cluster === communityPreview) related.add(id)
    for (const id of related) for (const next of neighbours.get(id) ?? []) secondary.add(next)
  }
  const mutual = new Set([...(localConnections ?? [])].filter((id) => neighbours.get(me.id)?.has(id)))
  const groupRegionId = selectedGroup ? `group:${selectedGroup.id}` : undefined
  const groupRegions = selectedGroup && groupRegionId ? buildCommunityRegions(selectedGroup.memberIds.map((id) => ({
    id, cluster: groupRegionId, diameter: id === me.id ? spec.me : byId.get(id)?.diameter ?? 0,
  })), positions) : []
  const highlightedCommunity = groupRegionId ?? (focused ? focused.cluster || focused.id : communityPreview ?? undefined)
  const communityInterest = highlightedCommunity?.startsWith('strangers:') ? highlightedCommunity.slice('strangers:'.length)
    : selectedGroup ? rootsOf(selectedGroup.interestIds)[0]
      : highlightedCommunity ? rootsOf(commonInterests(candidates.filter(({ id, cluster }) => (cluster || id) === highlightedCommunity)
        .map(({ person }) => person.interestIds)))[0] : undefined
  const communityLabel = communityInterest ? interestName(communityInterest)
    : selectedGroup?.name ?? (highlightedCommunity === 'pending' ? 'Pending requests' : 'Social connections')
  const count = candidates.filter(({ contextOnly }) => !contextOnly).length
  const derived: CanvasNode[] = [
    { id: ME, type: 'person', position: DISCOVERY_CENTER, width: spec.me, height: spec.me, draggable: false, zIndex: 4,
      data: { name: me.name, avatar: me.avatar, me: true, active: selectedId === ME || selectedGroup?.memberIds.includes(me.id) } },
    ...candidates.map<CanvasNode>(({ person, degree, relation, diameter, contextOnly }) => {
      const detail = contextOnly ? 'On the path' : degree === 1 ? 'Connected'
        : relation === 'pending-out' ? 'Request sent' : relation === 'pending-in' ? 'Request waiting'
          : Number.isFinite(degree) ? `${degree} hops away` : 'New to you'
      return {
        id: person.id, type: 'person', position: positions.get(person.id)!, width: diameter, height: diameter, className: '!cursor-pointer', draggable: false, zIndex: 3,
        data: { name: person.name, avatar: person.avatar, active: selectedId === person.id || selectedGroup?.memberIds.includes(person.id), halo: explore.focus === person.id,
          relation: relation === 'friends' ? 'friend' : relation.startsWith('pending') ? 'pending' : 'none',
          match: matchesByPerson.has(person.id), detail, labelWidth: spec.label, picked: picked.includes(person.id),
          highlighted: focused?.id === person.id,
          dim: selectedGroup ? !selectedGroup.memberIds.includes(person.id) : hasFocus && !related.has(person.id) && !secondary.has(person.id),
          subdued: hasFocus && !related.has(person.id) && secondary.has(person.id) },
      }
    }),
  ]
  const { nodes, onNodesChange } = useSyncedNodes(derived)
  const routeEdges = new Set(focusPath?.slice(1).map((id, i) => [focusPath[i], id].sort().join('|')))
  const edges = pairs.flatMap(({ id, a, b }) => {
    if (!positions.has(a) || !positions.has(b)) return []
    const direct = a === me.id || b === me.id
    const followsPath = routeEdges.has([a, b].sort().join('|'))
    const withinCommunity = Boolean(communityPreview && (a === me.id || related.has(a)) && (b === me.id || related.has(b)))
    const emphasized = selectedGroup ? selectedGroup.memberIds.includes(a) && selectedGroup.memberIds.includes(b)
      : followsPath || withinCommunity || a === focused?.id || b === focused?.id || (direct && mutual.has(a === me.id ? b : a))
    const nearby = a !== me.id && b !== me.id && ((related.has(a) && (related.has(b) || secondary.has(b))) || (related.has(b) && secondary.has(a)))
    const onDiscoveryPath = !paths.has(a) || !paths.has(b) || byId.get(a)?.parent === b || byId.get(b)?.parent === a
    if (!showCrossLinks && !direct && !onDiscoveryPath && !emphasized && !nearby) return []
    const opacity = hasFocus && !emphasized ? (nearby ? 0.52 : direct ? 0.42 : 0.16) : 1
    return [link(direct ? `me-${a === me.id ? b : a}` : `friends-${id}`, a === me.id ? ME : a, b === me.id ? ME : b,
      { kind: direct || followsPath ? 'accepted' : 'friend', opacity, emphasized })]
  })
  for (const { id, relation } of candidates) {
    if (relation === 'pending-in' || relation === 'pending-out') {
      const visible = selectedGroup ? selectedGroup.memberIds.includes(id) : !hasFocus || related.has(id)
      edges.push(link(`pending-${id}`, ME, id, { kind: 'pending', opacity: visible ? 1 : 0.42, emphasized: focused?.id === id }))
    }
  }

  const togglePick = (id: Id) => setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))

  const onActivate = (id: string, modifiers: { shift: boolean }) => {
    if (byId.has(id) && (picking || modifiers.shift)) {
        setPicking(true)
        setSelectedId(null)
        togglePick(id)
        return
      }
      setSelectedId((current) => (current === id ? null : id))
  }

  const stopPicking = () => {
    setPicking(false)
    setPicked([])
  }

  const closeCard = () => {
    setSelectedId(null)
    setHoveredId(null)
    setHoveredCommunity(null)
    if (explore.focus) explore.set({ focus: null }, { replace: true })
  }
  useCloseOnEscape(!groupOpen && !sheet.openId && Boolean(selectedId || hoveredId || hoveredCommunity), closeCard)
  const cardKey = !picking && (selectedId === ME || selectedPerson || selectedGroup) ? selectedId : null
  /** Nobody else to show with this filter: the map still shows you, with a docked note beside you. */
  const alone = count === 0 && !picking
  const invitees = picked.map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))

  const personCard = (person: Profile) => {
    const relation = relationship(db, me.id, person.id)
    const theirs = results.people.get(person.id) ?? []
    const match = matchesByPerson.get(person.id)
    const target = match?.target ?? theirs[0]
    const cta = target ? momentCta(db, me.id, target) : null
    const path = paths.get(person.id)
    const mutual = [...(neighbours.get(person.id) ?? [])]
      .filter((id) => neighbours.get(me.id)?.has(id))
      .flatMap((id) => getProfile(db, id)?.name ?? [])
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
        {path && path.length > 2 && <p className="mt-1 text-sm text-ink-muted">
          {path.length - 1} connections away · {path.slice(1, -1).map((id) => getProfile(db, id)?.name).filter(Boolean).join(' → ')}
        </p>}
        {mutual.length > 0 && <p className="mt-1 text-sm text-ink-muted">Mutual connections · {mutual.join(', ')}</p>}
        {person.interestIds.length > 0 && <p className="mt-2 text-sm text-ink-muted">
          Interests · {formatInterests(rootsOf(person.interestIds), 3)}
        </p>}
        {searching && <p className="mt-1 text-sm text-ink-muted">
          {theirs.length ? `${theirs.length} ${theirs.length === 1 ? 'moment matches' : 'moments match'} ${formatInterests(explore.interests, 3)}.`
            : 'Shown as part of an accepted connection path.'}
        </p>}
        {match ? <p className="mt-2 text-sm font-medium">You and {person.name} both posted about {formatInterests(match.shared, 2)}.</p> :
          <SharedLine mine={me.interestIds} theirs={person.interestIds} className="mt-2" />}
        {theirs.length > 0 && (
          <ul className="mt-3 grid max-h-44 grid-cols-2 gap-2 overflow-y-auto py-0.5" aria-label={`${person.name}'s ${searching ? 'matching' : 'recent'} moments`}>
            {theirs.map((moment) => (
              <li key={moment.id} className="min-w-0">
                <button type="button" onClick={() => sheet.open(moment.id)} aria-label={`Open moment at ${moment.place}: ${moment.caption}`} className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-line bg-canvas p-1.5 text-left hover:border-lavender">
                  <img src={photoUrl(moment.photo, 96, 96)} alt="" loading="lazy" className="size-10 shrink-0 rounded-full bg-line object-cover" />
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
    const members = group.memberIds.filter((id) => !isBlocked(db, me.id, id)).map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))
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

  const hint = !cardKey && !picking && !hasFocus && count > 0
  const empty = searching
        ? { body: 'Nobody has posted a moment matching every selected interest yet.', action: 'Show everything', run: () => explore.set({ interests: [], focus: null }) }
        : { body: 'Nobody else has joined yet. Invite a friend, and they will appear here.' }

  return (
    <div className="absolute inset-x-0 top-[3.75rem] bottom-0 flex flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-line/70 px-3 pb-2 md:px-5">
        {groups.length > 0 && <select aria-label="Find a shared group" value={selectedGroup?.id ?? ''} onChange={(event) => {
          const group = groups.find(({ id }) => id === event.currentTarget.value)
          if (!group) return
          setSelectedId(group.id)
          const member = group.memberIds.find((id) => byId.has(id))
          if (member) setCamera({ id: member })
        }} className="max-w-40 rounded-lg border border-line bg-surface px-2 py-1.5 text-sm text-ink md:max-w-56">
          <option value="" disabled>Shared groups</option>
          {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>}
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
        <div className="flex min-h-8 w-full min-w-0 items-center md:w-auto md:flex-1">
          <p className="text-sm font-semibold text-ink" aria-live="polite">
            {count} {count === 1 ? 'person' : 'people'}{searching ? ` with moments in ${formatInterests(explore.interests, 3)}` : ' · Your network and discoveries'}
          </p>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative min-h-0 min-w-0 flex-1">
          <Canvas
            compact
            legend={LEGEND}
            label={searching ? 'People whose moments match your search and the paths to reach them. Select a person for details.' : 'People near you. Follow connections outward from the center, or select someone new for details.'}
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onActivate={onActivate}
            onNodeHover={picking ? undefined : setHoveredId}
            onBackgroundClick={closeCard}
            legendDescription="Position blends accepted connection paths, neighborhood proximity, and shared interests. Rings guide exploration. Solid lines trace accepted connections."
            fitKey={`${isDesktop}|${interestsKey}|${me.id}`}
            initialCenter={DISCOVERY_CENTER}
            onZoom={(zoom) => setShowCrossLinks(zoom >= CROSS_LINK_ZOOM)}
            focus={camera}
            // Room for the hint below the map: one line on a laptop, two on a phone.
            inset={{ bottom: isDesktop ? 40 : 64 }}
          >
            <CommunityRegions regions={groupRegions.length ? [...regions, ...groupRegions] : regions}
              focused={highlightedCommunity} label={communityLabel} hidden={picking}
              diameter={spec.me} wide={isDesktop} onRegionHover={picking || selectedId ? undefined : setHoveredCommunity} />
          </Canvas>
          {hint && (
            <CanvasHint>
              {searching ? 'Select someone to see their matching moments.' : 'Follow connections outward, or select someone new to see what they shared.'}
            </CanvasHint>
          )}
        </div>
        {(cardKey || alone) && (
          <section tabIndex={-1} aria-label={cardKey ? 'People map details' : 'People results'} className="explore-panel explore-panel-scroll relative z-10 mx-3 mb-3 max-h-[49%] shrink-0 overflow-y-auto px-4 py-4 focus-visible:outline focus-visible:outline-lavender md:mx-0 md:my-3 md:mr-4 md:max-h-none md:w-[19rem] md:px-5 md:py-5 xl:w-[23rem]">
            {cardKey && <button type="button" onClick={closeCard} aria-label="Close" className="absolute top-2 right-2 grid size-9 place-items-center rounded-full hover:bg-canvas"><X size={19} aria-hidden /></button>}
            {selectedId === ME ? (
              <>
                <h2 className="pr-8 font-display text-2xl">You are here</h2>
                <p className="mt-1 text-ink-muted">Solid lines trace accepted connections. Dashed lines show requests waiting for a reply.</p>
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
        <div className="z-10 flex shrink-0 flex-wrap items-center gap-3 border-t border-line/70 bg-surface px-4 py-3 text-ink" role="region" aria-label="Start a group">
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
