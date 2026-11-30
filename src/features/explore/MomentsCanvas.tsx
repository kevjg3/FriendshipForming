import { MomentConnections } from '../../components/MomentConnections'
import { NoMomentsState } from '../../components/NoMomentsState'
import type { OnNodeDrag } from '@xyflow/react'
import { Expand, UserRoundPen } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Canvas, EDGE_PADDING, FOCUS_ZOOM, type CanvasFocus } from '../../canvas/Canvas'
import { DOCK_WIDTH, DockCard } from '../../canvas/DockCard'
import { CanvasHint } from '../../canvas/CanvasHint'
import { link, type LinkEdge } from '../../canvas/edges'
import { placeLineLabels } from './momentLabels'
import { momentLayout } from './momentLayout'
import { nearest, type Point } from '../../canvas/geometry'
import { labelScaleStepAt } from '../../canvas/labelScale'
import type { CanvasNode, DropState } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { momentCta } from '../../components/momentCta'
import { SharedLine } from '../../components/SharedLine'
import { Button, buttonClass } from '../../components/ui/Button'
import { Photo } from '../../components/ui/Photo'
import { toast } from '../../components/ui/Toast'
import type { Id, Moment } from '../../data/types'
import { useIsDesktop } from '../../lib/hooks'
import { formatInterests, interestName, matchesAll } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import { connectVerdict, SNAP_RADIUS, type ConnectVerdict } from '../../lib/rules'
import { overlapScore } from '../../lib/score'
import { discoverMoments, getMoment, getProfile, momentsBy, relationship } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { filterSummary } from '../../lib/momentCopy'
import { matchHref, useMapMatches } from './useMapMatches'
import { useExplore, useMomentSheet } from './useExplore'

/** Enough of a caption to tell two moments at the same place apart when read aloud. */
const CAPTION_WORDS = 6
function shortCaption(caption: string): string {
  const words = caption.trim().split(/\s+/)
  return words.length > CAPTION_WORDS ? `${words.slice(0, CAPTION_WORDS).join(' ').replace(/[.,;:!?]+$/, '')}…` : words.join(' ')
}

const momentTitle = (moment: Moment): string => shortCaption(moment.caption) || moment.place

const MAX_NAMED = 3
const ANY_OF = new Intl.ListFormat('en', { type: 'disjunction' })
const ALL_OF = new Intl.ListFormat('en', { type: 'conjunction' })
/** "A or B", or "A, B, C, and 2 more". */
function nameSome(names: readonly string[]): string {
  const unique = [...new Set(names)]
  return unique.length > MAX_NAMED ? ALL_OF.format([...unique.slice(0, MAX_NAMED), `${unique.length - MAX_NAMED} more`]) : ANY_OF.format(unique)
}

/** The same key whichever end a line starts from. */
const pairKey = (a: Id, b: Id): string => [a, b].sort().join('|')

/* Lines this map draws, for the map key. */
const LEGEND = ['mine', 'suggested', 'pending', 'accepted'] as const

const ME = 'me'
const MORE = 'more'
const CENTER: Point = { x: 0, y: 0 }
/** Possible connections drawn before anything is tapped: the best pair for each of this many posts. */
const RESTING_LINES = 6
/** With this many other posts or fewer, the map is zoomed in enough to show every caption in full. */
const FEW_POSTS = 6
/** Extra room (px) a two-line caption above a photo needs on such a map. */
const CAPTION_ROOM = 12
/** Height of the summary row that floats under the level switch. */
const SECOND_ROW = 44
/** The least a selected node is moved up (px) on a phone, so the docked card does not cover it. */
const PHONE_CARD_LIFT = 120

/*
 * Layouts are shaped to the screen: wide rings on a laptop, one tall ring on a phone. Rings sit far
 * enough apart vertically for a node, its two-line label and the next node (about 110 units), since
 * nodes above and below each other can line up even when the rings are offset.
 */
const DESKTOP = {
  me: 80, mine: 58, other: 74, mineRadius: 128, maxMine: 6, maxOthers: 22,
  rings: [{ radiusX: 300, radiusY: 240, capacity: 9 }, { radiusX: 460, radiusY: 356, capacity: 14 }],
}
const PHONE = {
  me: 66, mine: 50, other: 62, mineRadius: 100, maxMine: 5, maxOthers: 8,
  rings: [{ radiusX: 176, radiusY: 258, capacity: 9 }],
}

interface DragState {
  id: Id
  verdicts: Map<Id, ConnectVerdict>
  target: Id | null
}

/**
 * Your constellation of moments. You sit in the middle with your own moments around you; other
 * people's moments are placed by how much they have in common with you, closest first. Drag one of
 * yours onto one of theirs to connect the two.
 */
export function MomentsCanvas() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const sheet = useMomentSheet()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const spec = isDesktop ? DESKTOP : PHONE
  const [selectedId, setSelectedId] = useState<Id | null>(explore.focus)
  const [drag, setDrag] = useState<DragState | null>(null)
  /** Space the "nothing here" card takes at the bottom of the map, as measured. */
  const [emptyHeight, setEmptyHeight] = useState(0)
  /** Space the open card takes at the bottom of the map, as measured. */
  const [cardHeight, setCardHeight] = useState(0)
  /** How much the map's text is enlarged at this zoom, which decides where line labels fit. */
  const [labelScale, setLabelScale] = useState(1)
  const dragRef = useRef<DragState | null>(null)
  dragRef.current = drag
  const matches = useMapMatches(db, me.id)
  const interestsKey = explore.interests.join(',')

  useEffect(() => setSelectedId(explore.focus), [explore.focus, interestsKey])

  const { mine, others, hiddenCount, total, yours } = useMemo(() => {
    const all = discoverMoments(db, me, explore.interests).sort((a, b) => Number(matches.has(b.id)) - Number(matches.has(a.id)))
    const focused = explore.focus ? all.find((moment) => moment.id === explore.focus) : undefined
    const top = all.slice(0, spec.maxOthers)
    const shown = focused && !top.includes(focused) ? [...top.slice(0, -1), focused] : top
    const own = momentsBy(db, me.id)
    // Reserve inner slots for the endpoints of visible links, including older posts.
    const visibleOthers = new Set(shown.map((moment) => moment.id))
    const linked = new Set<Id>()
    for (const { a, b } of db.spaceLinks) {
      if (visibleOthers.has(a)) linked.add(b)
      if (visibleOthers.has(b)) linked.add(a)
    }
    // Then your best post for each match, so its dotted line has somewhere to start.
    const bestFits = new Set(shown.map((moment) => matches.get(moment.id)?.ownId))
    const priority = (moment: Moment) => {
      if (moment.id === explore.focus) return 4
      if (linked.has(moment.id)) return 3
      if (bestFits.has(moment.id)) return 2
      return Number(matchesAll(moment.interestIds, explore.interests))
    }
    const sorted = [...own].sort((a, b) => priority(b) - priority(a))
    const yours = own.filter((moment) => matchesAll(moment.interestIds, explore.interests)).length
    return { mine: sorted.slice(0, spec.maxMine), others: shown, hiddenCount: all.length - shown.length, total: all.length, yours }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, me, interestsKey, explore.focus, spec, matches])

  const positions = useMemo(() => momentLayout(
    mine.map((moment) => moment.id),
    [...others.map((moment) => moment.id), ...(hiddenCount ? [MORE] : [])],
    db.spaceLinks,
    spec,
  ), [mine, others, hiddenCount, db.spaceLinks, spec])

  const selectedMoment = selectedId && selectedId !== ME ? getMoment(db, selectedId) : undefined
  const selectedIsOther = selectedMoment !== undefined && selectedMoment.ownerId !== me.id

  /** Every possible connection between two posts on this map, each match's closest fit first. */
  const possible = useMemo(() => {
    const shown = new Set(mine.map((moment) => moment.id))
    return others.flatMap((target) => (matches.get(target.id)?.pairs ?? []).filter((pair) => shown.has(pair.ownId)).map((pair) => ({ ...pair, target })))
  }, [mine, others, matches])

  /** What the selected post could connect to on this map, and what it is already joined to by a line. */
  const { partners, joined } = useMemo(() => {
    const ends = (a: Id, b: Id) => (a === selectedId ? [b] : b === selectedId ? [a] : [])
    return {
      partners: new Set(possible.flatMap((pair) => ends(pair.ownId, pair.target.id))),
      joined: new Set([
        ...db.spaceLinks.flatMap((item) => ends(item.a, item.b)),
        ...db.connections.filter((item) => item.status === 'pending').flatMap((item) => ends(item.fromMomentId, item.toMomentId)),
      ]),
    }
  }, [possible, db.spaceLinks, db.connections, selectedId])

  const derived = useMemo<CanvasNode[]>(() => {
    // With possible connections to show, everything that is not one end of a line steps back.
    const stepsBack = (id: Id) => partners.size > 0 && id !== selectedId && !partners.has(id) && !joined.has(id)
    const at = (id: Id) => positions.get(id) ?? CENTER
    const dropFor = (moment: Moment): DropState | undefined => {
      if (!drag) return undefined
      const verdict = drag.verdicts.get(moment.id)
      if (drag.target === moment.id) return verdict?.ok ? 'valid' : 'invalid'
      return verdict?.ok ? 'candidate' : undefined
    }
    // Moments whose owner asked to connect with you: marked on the node, so the map needs no label for it.
    const waitingOnMe = new Set(db.connections.filter((request) => request.status === 'pending' && request.toUserId === me.id).map((request) => request.fromMomentId))
    // Keep captions outside a steep branch so its line and interest badge have room.
    const captionsAbove = new Set<Id>()
    const ownIds = new Set(mine.map((moment) => moment.id))
    for (const { a, b } of db.spaceLinks) {
      const [own, other] = ownIds.has(a) ? [a, b] : [b, a]
      if (!ownIds.has(own) || !positions.has(other)) continue
      const start = at(own)
      const end = at(other)
      if (start.y - end.y > Math.abs(start.x - end.x) * 0.6) captionsAbove.add(other)
    }
    const compactCaptions = spec === PHONE && mine.length > 2
    const nodes: CanvasNode[] = [
      {
        id: ME, type: 'person', position: CENTER, width: spec.me, height: spec.me, className: '', draggable: false, zIndex: 4,
        data: { name: me.name, avatar: me.avatar, me: true, active: selectedId === ME },
      },
      ...mine.map<CanvasNode>((moment) => ({
        id: moment.id, type: 'moment', position: at(moment.id), width: spec.mine, height: spec.mine, className: '',
        draggable: true, zIndex: drag?.id === moment.id ? 40 : 5,
        data: {
          photo: moment.photo,
          title: momentTitle(moment),
          ariaLabel: `Your moment at ${moment.place}: ${shortCaption(moment.caption)}`,
          accent: 'var(--color-ink)',
          mine: true,
          compactCaption: compactCaptions,
          labelWidth: compactCaptions ? spec.mine + 8 : spec.mine * 1.6,
          active: selectedId === moment.id,
          dim: !drag && stepsBack(moment.id),
          // When someone else's moment is selected, show which of yours could connect to it.
          drop: !drag && partners.has(moment.id) ? 'candidate' : undefined,
        },
      })),
      ...others.map<CanvasNode>((moment) => {
        const owner = getProfile(db, moment.ownerId)
        const related = selectedMoment && (selectedMoment.ownerId === moment.ownerId || overlapScore(selectedMoment.interestIds, moment.interestIds) > 0)
        return {
          id: moment.id, type: 'moment', position: at(moment.id), width: spec.other, height: spec.other, className: '',
          draggable: false, zIndex: 3,
          data: {
            labelAbove: captionsAbove.has(moment.id), photo: moment.photo, title: owner?.name ?? 'Someone', subtitle: moment.place, accent: styleFor(moment.interestIds[0] ?? 'books').color,
            active: selectedId === moment.id, halo: explore.focus === moment.id, match: matches.has(moment.id), tag: waitingOnMe.has(moment.id) ? 'Waiting' : relationship(db, me.id, moment.ownerId).kind === 'pending-out' ? 'Request sent' : undefined,
            dim: drag ? !drag.verdicts.get(moment.id)?.ok : partners.size > 0 ? stepsBack(moment.id) : Boolean(selectedIsOther && !related),
            drop: drag ? dropFor(moment) : partners.has(moment.id) ? 'candidate' : undefined,
          },
        }
      }),
    ]
    if (hiddenCount > 0) {
      nodes.push({ id: MORE, type: 'more', position: at(MORE), width: spec.other, height: spec.other, className: '', draggable: false, zIndex: 2, data: { destination: 'feed', count: hiddenCount, dim: Boolean(drag) } })
    }
    return nodes
  }, [db, me, mine, others, hiddenCount, positions, spec, selectedId, selectedMoment, selectedIsOther, drag, explore.focus, matches, partners, joined])

  const { nodes, onNodesChange, snapBack } = useSyncedNodes(derived)

  const edges = useMemo<LinkEdge[]>(() => {
    const visible = new Set([...mine, ...others].map((moment) => moment.id))
    const mineIds = new Set(mine.map((moment) => moment.id))
    // With possible connections to show, lines that do not touch the selected post step back.
    const stepsBack = (a: Id, b: Id) => !drag && partners.size > 0 && selectedId !== a && selectedId !== b
    const branches = mine.map((moment) => link(`mine-${moment.id}`, ME, moment.id, { kind: 'mine', dim: Boolean(drag) || (stepsBack(ME, moment.id) && !partners.has(moment.id) && !joined.has(moment.id)) }))
    const result: LinkEdge[] = []
    /** Pairs that already have a line. Only the pair is taken: either post can still connect to others. */
    const drawn = new Set<string>()
    // Reasons on lines appear once you select either end, so the map stays readable.
    const isEnd = (a: Id, b: Id) => selectedId === a || selectedId === b

    const obstacles = nodes.map((node) => ({ id: node.id, ...node.position, radius: (node.width ?? spec.other) / 2 + 14 }))
    const clearOf = (a: Id, b: Id) => obstacles.filter((node) => node.id !== a && node.id !== b)
    for (const item of db.spaceLinks) {
      const [own, theirs] = mineIds.has(item.a) ? [item.a, item.b] : [item.b, item.a]
      if (!mineIds.has(own) || mineIds.has(theirs) || !visible.has(theirs)) continue
      result.push(link(`accepted-${item.id}`, own, theirs, { kind: 'accepted', dim: stepsBack(own, theirs), obstacles: clearOf(own, theirs), label: isEnd(own, theirs) || (!selectedId && visible.size <= 6) ? formatInterests(item.reasonIds, 1) || undefined : undefined }))
      drawn.add(pairKey(own, theirs))
    }
    for (const request of db.connections) {
      if (request.status !== 'pending' || !visible.has(request.fromMomentId) || !visible.has(request.toMomentId)) continue
      if (request.fromUserId !== me.id && request.toUserId !== me.id) continue
      const waitingOnMe = request.toUserId === me.id
      const otherName = getProfile(db, waitingOnMe ? request.fromUserId : request.toUserId)?.name ?? 'them'
      result.push(link(`pending-${request.id}`, request.fromMomentId, request.toMomentId, { kind: 'pending', dim: stepsBack(request.fromMomentId, request.toMomentId), label: isEnd(request.fromMomentId, request.toMomentId) ? (waitingOnMe ? `${otherName} is waiting for you` : `Waiting for ${otherName}`) : undefined }))
      drawn.add(pairKey(request.fromMomentId, request.toMomentId))
    }

    if (drag?.target && drag.verdicts.get(drag.target)?.ok) {
      result.push(link('preview', drag.id, drag.target, { kind: 'pending' }))
    } else if (!drag) {
      const available = possible.filter((pair) => !drawn.has(pairKey(pair.ownId, pair.target.id)))
      const best = new Map<Id, (typeof available)[number]>()
      for (const pair of available) if (best.size < RESTING_LINES && !best.has(pair.target.id)) best.set(pair.target.id, pair)
      for (const pair of available) {
        const { ownId, target, shared } = pair
        const selected = isEnd(ownId, target.id)
        if (!selected && best.get(target.id) !== pair) continue
        result.push(
          link(`suggested-${ownId}-${target.id}`, ownId, target.id, {
            kind: 'suggested',
            obstacles: clearOf(ownId, target.id),
            label: selected ? formatInterests(shared, 1) : undefined,
            dim: Boolean(selectedMoment) && !selected,
          }),
        )
      }
    }
    return [...branches, ...placeLineLabels(result, nodes, labelScale)]
  }, [db, me.id, mine, others, drag, selectedId, selectedMoment, nodes, spec.other, possible, partners, joined, labelScale])

  const onNodeDragStart = useCallback<OnNodeDrag>(
    (_, node) => {
      const verdicts = new Map(others.map((moment) => [moment.id, connectVerdict(db, me.id, node.id, moment.id)]))
      setDrag({ id: node.id, verdicts, target: null })
      setSelectedId(null)
    },
    [db, me.id, others],
  )

  const onNodeDrag = useCallback<OnNodeDrag>(
    (_, node) => {
      const candidates = others.map((moment) => ({ id: moment.id, position: positions.get(moment.id) ?? CENTER }))
      const target = nearest(node.position, candidates, SNAP_RADIUS)?.id ?? null
      setDrag((current) => (current && current.target !== target ? { ...current, target } : current))
    },
    [others, positions],
  )

  const onNodeDragStop = useCallback<OnNodeDrag>(
    (_, node) => {
      const current = dragRef.current
      setDrag(null)
      const verdict = current?.target ? current.verdicts.get(current.target) : undefined
      if (current?.target && verdict?.ok) {
        navigate(`/connect/${current.target}?with=${node.id}`)
        return
      }
      if (verdict && !verdict.ok) toast.error(verdict.reason)
      snapBack(node.id)
    },
    [navigate, snapBack],
  )

  const onActivate = useCallback(
    (id: string) => {
      if (id === MORE) {
        explore.set({ mode: 'feed', focus: null })
        return
      }
      setSelectedId((current) => (current === id ? null : id))
    },
    [explore],
  )

  const fitIds = useMemo(() => [ME, ...mine.map((moment) => moment.id), ...others.map((moment) => moment.id), ...(hiddenCount > 0 ? [MORE] : [])], [mine, others, hiddenCount])
  const closeCard = () => {
    setSelectedId(null)
    if (explore.focus) explore.set({ focus: null }, { replace: true })
  }
  const cardKey = !drag && (selectedId === ME || selectedMoment) ? selectedId : null
  // On a phone the card covers the lower part of the map, so the selected node is lifted clear of it.
  // A tall card needs more: enough to centre the node between the bars at the top and the card.
  const lift = Math.max(PHONE_CARD_LIFT, (cardHeight - EDGE_PADDING.top - SECOND_ROW) / 2)
  const focus: CanvasFocus | null =
    !isDesktop && cardKey ? { id: cardKey, lift } : explore.focus && explore.focus === selectedId ? { id: explore.focus, zoom: FOCUS_ZOOM } : null
  const owner = selectedMoment ? getProfile(db, selectedMoment.ownerId) : undefined
  const match = selectedMoment && matches.get(selectedMoment.id)
  const cta = selectedMoment ? momentCta(db, me.id, selectedMoment) : null
  const relation = selectedIsOther ? relationship(db, me.id, selectedMoment.ownerId) : null
  const needsPost = selectedMoment && !match && relation?.kind === 'none'
  const alreadyConnected = !match && relation?.kind === 'friends'
  const hasDotted = edges.some((edge) => edge.data?.kind === 'suggested')
  // Yours are named even when they are not on this map; other people's only when they are.
  const couldConnect = !selectedMoment
    ? []
    : selectedIsOther
      ? (match?.pairs ?? []).flatMap(({ ownId, shared }) => {
          const own = getMoment(db, ownId)
          return own ? [`${momentTitle(own)} (${formatInterests(shared, 1)})`] : []
        })
      : possible.filter((pair) => pair.ownId === selectedMoment.id).map(({ target, shared }) => `${getProfile(db, target.ownerId)?.name ?? 'someone'} (${formatInterests(shared, 1)})`)
  const dragTarget = drag?.target ? getMoment(db, drag.target) : undefined
  const dragVerdict = drag?.target ? drag.verdicts.get(drag.target) : undefined

  return (
    <>
      <Canvas
        legend={LEGEND}
        label={`Your constellation of moments. Your posts branch out from you. Gold lines join linked posts.${hasDotted ? ' Dotted lines show posts you could connect.' : ''} Select a photo to see its details or connect.`}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onActivate={onActivate}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onBackgroundClick={closeCard}
        roomAbove={others.length <= FEW_POSTS && derived.some((node) => node.data.labelAbove) ? CAPTION_ROOM : 0}
        onZoom={(zoom) => setLabelScale(labelScaleStepAt(zoom))}
        fitKey={`${isDesktop}|${interestsKey}|${others.length}|${mine.length}`}
        fitIds={fitIds}
        focus={focus}
        inset={isDesktop ? { top: SECOND_ROW, left: cardKey || total === 0 ? DOCK_WIDTH : 0, bottom: 44 } : { top: SECOND_ROW, bottom: total === 0 ? Math.max(emptyHeight, 84) : 84 }}
      />

      <p className="pointer-events-none absolute top-[3.75rem] left-3 z-10 max-w-[calc(100%-5rem)] truncate rounded-full bg-surface px-3 py-1.5 text-sm font-medium text-ink-muted shadow-soft" aria-live="polite">
        {filterSummary(total, explore.interests, yours)}
      </p>

      {/* Docked like any other card, with the map fitted around it, so it never sits on top of you. */}
      <DockCard cardKey={total === 0 && !cardKey ? 'empty' : null} onHeight={setEmptyHeight}>
        <NoMomentsState docked interests={explore.interests} onClear={() => explore.set({ interests: [], focus: null })} />
      </DockCard>

      {!cardKey && total > 0 && (
        <CanvasHint>
          {!drag
            ? explore.interests.length === 2
              ? 'Other people’s posts here match both interests. Connect two posts that share an interest.'
              : hasDotted
                ? 'Dotted lines show posts you could connect. Tap a photo to see why.'
                : 'Tap a photo to explore. Gold lines join connected posts.'
            : dragTarget && dragVerdict?.ok
              ? `Release to connect: you both like ${formatInterests(dragVerdict.shared, 2)}`
              : dragTarget && dragVerdict && !dragVerdict.ok
                ? dragVerdict.reason
                : 'Moments you can connect with are outlined'}
        </CanvasHint>
      )}

      <DockCard cardKey={cardKey} onClose={closeCard} onHeight={setCardHeight}>
        {selectedId === ME ? (
          <>
            <h2 className="pr-8 font-display text-2xl">You are here</h2>
            <p className="mt-1 text-ink-muted">Your posts branch out from here. Follow a gold line to see which two posts are linked.</p>
            <Link to="/profile?tab=interests" className={`${buttonClass({ variant: 'secondary' })} mt-3`}>
              <UserRoundPen size={18} aria-hidden /> Edit your interests
            </Link>
          </>
        ) : selectedMoment && owner ? (
          <>
            <div className="flex gap-3 pr-8">
              <div className="w-16 shrink-0">
                <Photo photo={selectedMoment.photo} alt="" width={64} ratio={1} className="rounded-xl" eager />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl">{selectedIsOther ? `${owner.name}'s moment` : 'Your moment'}</h2>
                <p className="truncate text-sm text-ink-muted">
                  {selectedMoment.place} · {selectedMoment.neighborhood}
                </p>
              </div>
            </div>
            <p className="mt-2 line-clamp-2">{selectedMoment.caption}</p>
            <MomentConnections momentId={selectedMoment.id} mapMomentIds={fitIds} />
            {selectedIsOther ? (
              match ? <p className="mt-2 text-sm font-medium">You and {owner.name} both posted about {formatInterests(match.shared, 2)}.</p> :
              <SharedLine mine={me.interestIds} theirs={selectedMoment.interestIds} className="mt-2" />
            ) : null}
            {couldConnect.length > 0 ? (
              <p className="mt-1 text-sm text-ink-muted">
                <span>Could connect with {selectedIsOther ? 'your ' : ''}{nameSome(couldConnect)}.</span>
                {!selectedIsOther && ' Tap an outlined photo, or drag this post onto it.'}
              </p>
            ) : !selectedIsOther && joined.size === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">No one on this map has a post that fits this one yet.</p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {needsPost && (
                <Link to={`/post?connect=${encodeURIComponent(selectedMoment.id)}`} className={buttonClass()}>
                  Post about {selectedMoment.interestIds[0] ? interestName(selectedMoment.interestIds[0]) : 'this interest'}
                </Link>
              )}
              {alreadyConnected && <Link to={`/space/${relation.space.id}`} className={buttonClass({ variant: 'secondary' })}>Open shared space</Link>}
              {!needsPost && !alreadyConnected && cta?.to && (
                <Link to={match ? matchHref(match) : cta.to} className={buttonClass({ variant: cta.variant })}>
                  <cta.icon size={18} aria-hidden /> {match ? 'Connect moments' : cta.label}
                </Link>
              )}
              <Button variant="secondary" icon={Expand} onClick={() => sheet.open(selectedMoment.id)}>
                Open
              </Button>
            </div>
          </>
        ) : null}
      </DockCard>
    </>
  )
}
