import type { OnNodeDrag } from '@xyflow/react'
import { ArrowRight, Combine, Split, Users } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Canvas } from '../../canvas/Canvas'
import { DOCK_WIDTH, DockCard } from '../../canvas/DockCard'
import { CanvasHint } from '../../canvas/CanvasHint'
import { link, type LinkEdge } from '../../canvas/edges'
import { angleOf, fan, midpoint, nearest, ring, type Point } from '../../canvas/geometry'
import type { CanvasNode, DropState } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { NoMomentsState } from '../../components/NoMomentsState'
import { Button, buttonClass } from '../../components/ui/Button'
import { toast } from '../../components/ui/Toast'
import type { Id } from '../../data/types'
import { useIsDesktop } from '../../lib/hooks'
import { ancestorsOf, childrenOf, expand, formatInterests, getInterest, interestName, matchesAll, rootOf, rootsOf } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import { mergeVerdict } from '../../lib/rules'
import { isBlocked, momentsBy, overlapCount } from '../../lib/selectors'
import { useSeen } from '../../lib/seen'
import { useInterestRing } from './useInterestRing'
import { useDb, useMe } from '../../lib/store'
import { useMapMatches } from './useMapMatches'
import { MapCoach } from './MapCoach'
import { postInterestHref, useExplore, useMomentSheet } from './useExplore'

/* Lines this map draws, for the map key. */
const LEGEND = ['overlap', 'tree'] as const

/*
 * Interests sit on a ring (an ellipse shaped to the screen). Nothing sits in the middle, so no line runs
 * behind a circle. Starter interests keep a fixed order that puts the pairs that overlap most side by
 * side; interests people start join the ring after them, busiest first.
 */
const RING_BASE = { desktop: { rx: 390, ry: 230, size: 126 }, phone: { rx: 118, ry: 200, size: 104 } }

function ringLayout(ids: readonly string[], isDesktop: boolean): { spots: Record<string, Point>; size: number } {
  const base = isDesktop ? RING_BASE.desktop : RING_BASE.phone
  const extra = Math.max(0, ids.length - 5)
  // More interests: a wider ring (and on a laptop slightly smaller circles), so neighbours never touch.
  // Phone circles are already small, so they keep their size and the ring grows taller instead.
  const size = extra > 0 && isDesktop ? Math.round(base.size * 0.88) : base.size
  const rx = isDesktop ? base.rx + extra * 46 : base.rx + extra * 14
  const ry = isDesktop ? base.ry + extra * 26 : base.ry + extra * 44
  const points = ids.length === 1 ? [ORIGIN] : ids.length === 2 ? [{ x: -size, y: 0 }, { x: size, y: 0 }] : ring({ x: 0, y: 0 }, rx, ids.length, -Math.PI / 2, ry)
  return { spots: Object.fromEntries(ids.map((id, index) => [id, points[index]])), size }
}

const ORIGIN: Point = { x: 0, y: 0 }
const MERGED = { width: 220, height: 140 }
const SUBTOPIC_RADIUS = 136
const SUBTOPIC_SPREAD = 1.9
const LEAF_ROW = 46
const LEAF_OUT = 168

/**
 * Preference pills are wide and short, so they are stacked beside or beyond their subtopic (whichever
 * points away from the interest) instead of fanned, which would lay them over it.
 */
function leafSpots(center: Point, subtopic: Point, count: number): Point[] {
  const angle = angleOf(center, subtopic)
  const sideways = Math.abs(Math.cos(angle)) > 0.5
  return Array.from({ length: count }, (_, index) =>
    sideways
      ? { x: Math.round(subtopic.x + Math.sign(Math.cos(angle)) * LEAF_OUT), y: Math.round(subtopic.y + (index - (count - 1) / 2) * LEAF_ROW) }
      : { x: subtopic.x, y: Math.round(subtopic.y + Math.sign(Math.sin(angle) || -1) * LEAF_ROW * (index + 1)) },
  )
}
/** How close two cluster centres must be for a drop to count as "onto". */
const MERGE_RADIUS = 104
const PAIR_ID = 'pair'

interface DragState {
  id: string
  target: { id: string; ok: boolean } | null
}

/**
 * The top level of the constellation. Each circle is an interest; the line between two interests is
 * as thick as the number of nearby moments they share. Drag one onto another to combine them.
 */
export function InterestsCanvas() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const isDesktop = useIsDesktop()
  const [drag, setDrag] = useState<DragState | null>(null)
  /** Space the docked card takes at the bottom of the map on a phone, as measured. */
  const [cardHeight, setCardHeight] = useState(0)
  const [coachSeen, markCoachSeen] = useSeen('map-coach', me.id)
  /** Space the first-visit tip takes at the top of the map, as measured. */
  const [coachHeight, setCoachHeight] = useState(0)
  const dragRef = useRef<DragState | null>(null)
  dragRef.current = drag

  const matches = useMapMatches(db, me.id)
  const matchedPosts = useMemo(() => Array.from(matches.values(), (match) => match.target), [matches])
  const selected = explore.interests
  const selectedKey = selected.join(',')
  const pairRoots = selected.length === 2 ? selected.map(rootOf) : null
  const pair = pairRoots && pairRoots[0] && pairRoots[1] && pairRoots[0] !== pairRoots[1] ? ([pairRoots[0], pairRoots[1]] as [string, string]) : null
  const { ringIds, hidden: overflow } = useInterestRing(selected)
  const ringKey = ringIds.join(',')
  const { spots: layout, size: nodeSize } = useMemo(() => ringLayout(ringIds, isDesktop), [ringKey, isDesktop]) // eslint-disable-line react-hooks/exhaustive-deps
  const focusId = selected.length === 1 ? selected[0] : null
  const focusRoot = focusId ? rootOf(focusId) : null
  /** One interest chosen (and nothing being dragged): the rest step back; their counts are in the card. */
  const focusing = Boolean(focusRoot && !pair && !drag)
  const setInterests = explore.set
  /** Interests you picked or posted in: marked on the map, so it is clear your choices shape it. */
  const mineKey = [...new Set(rootsOf([...me.interestIds, ...momentsBy(db, me.id).flatMap((moment) => moment.interestIds)]))].sort().join(',')

  const count = useCallback((ids: readonly Id[]) => overlapCount(db, me.id, ids), [db, me.id])
  // Counts leave out your own moments, so an interest only you have posted in says so instead of "0 nearby".
  const noteFor = useCallback(
    (root: Id) => (overlapCount(db, me.id, [root]) === 0 && db.moments.some((moment) => moment.ownerId === me.id && matchesAll(moment.interestIds, [root])) ? 'Just you' : undefined),
    [db, me.id],
  )

  const merge = useCallback(
    (a: Id, b: Id) => {
      const shared = overlapCount(db, me.id, [a, b])
      setInterests({ interests: [a, b], focus: null })
      // Combining is what the first-visit tip teaches, so doing it once retires the tip.
      markCoachSeen()
      const names = `${interestName(a)} and ${interestName(b)}`
      if (shared > 0) toast.success(`New overlap found: ${shared} ${shared === 1 ? 'moment shares' : 'moments share'} ${names}`)
      else toast.info(`No moments from other people match ${names} yet`)
    },
    [db, me.id, setInterests, markCoachSeen],
  )

  const derived = useMemo<CanvasNode[]>(() => {
    const result: CanvasNode[] = []
    const hidden = new Set<string>(pair ?? [])
    const mine = new Set(mineKey.split(','))
    const dropFor = (id: string): DropState | undefined => {
      if (!drag || drag.id === id) return undefined
      if (drag.target?.id === id) return drag.target.ok ? 'valid' : 'invalid'
      return id === PAIR_ID ? undefined : 'candidate'
    }

    for (const root of ringIds) {
      if (hidden.has(root)) continue
      result.push({
        id: root, type: 'interest', position: layout[root], width: nodeSize, height: nodeSize, className: '',
        draggable: ringIds.length > 1, zIndex: drag?.id === root ? 30 : 3,
        data: { interestId: root, count: count([root]), matchCount: matchedPosts.filter((post) => matchesAll(post.interestIds, [root])).length, note: noteFor(root), mine: mine.has(root), active: focusRoot === root, drop: dropFor(root), dim: focusing && root !== focusRoot },
      })
    }

    if (pair) {
      result.push({
        id: PAIR_ID, type: 'merged', position: midpoint(layout[pair[0]], layout[pair[1]]), className: '',
        width: MERGED.width, height: MERGED.height, draggable: false, zIndex: 4,
        data: { a: pair[0], b: pair[1], count: count(selected), fresh: true, drop: dropFor(PAIR_ID) },
      })
    }

    if (drag) {
      result.push({
        id: 'ghost', type: 'ghost', position: layout[drag.id] ?? ORIGIN, className: '',
        width: nodeSize, height: nodeSize, draggable: false, zIndex: 0, data: {},
      })
    }

    // Expand one chosen cluster. Expanding every cluster while zooming causes collisions.
    const expanded = ringIds.filter((root) => !hidden.has(root) && focusRoot === root)
    const focusChain = focusId ? ancestorsOf(focusId) : []
    for (const root of expanded) {
      const center = layout[root]
      const subtopics = childrenOf(root).filter((item) => focusChain.includes(item.id) || count([item.id]) > 0)
      const spots = fan(center, SUBTOPIC_RADIUS, subtopics.length, angleOf(ORIGIN, center), SUBTOPIC_SPREAD)
      subtopics.forEach((subtopic, index) => {
        result.push({
          id: subtopic.id, type: 'topic', position: spots[index], className: '', draggable: false, zIndex: 5,
          data: { interestId: subtopic.id, count: count([subtopic.id]), active: focusChain.includes(subtopic.id), fresh: true },
        })
        if (!focusChain.includes(subtopic.id)) return
        const preferences = childrenOf(subtopic.id).filter((item) => focusChain.includes(item.id) || count([item.id]) > 0)
        const leaves = leafSpots(center, spots[index], preferences.length)
        preferences.forEach((preference, leafIndex) => {
          result.push({
            id: preference.id, type: 'topic', position: leaves[leafIndex], className: '', draggable: false, zIndex: 5,
            data: { interestId: preference.id, count: count([preference.id]), active: focusId === preference.id, fresh: true },
          })
        })
      })
    }
    return result
    // `selectedKey` stands in for `selected`, `pair`, `focusId` and `focusRoot`, which derive from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey, layout, nodeSize, drag, count, noteFor, ringIds, mineKey, matchedPosts])

  const { nodes, onNodesChange, snapBack } = useSyncedNodes(derived)

  const edges = useMemo<LinkEdge[]>(() => {
    const present = new Set(derived.map((node) => node.id))
    const result: LinkEdge[] = []
    ringIds.forEach((a, index) => {
      ringIds.slice(index + 1).forEach((b) => {
        if (!present.has(a) || !present.has(b)) return
        const shared = count([a, b])
        if (shared === 0) return
        result.push(
          link(`overlap-${a}-${b}`, a, b, {
            kind: 'overlap', weight: shared, label: String(shared), dim: Boolean(drag) || focusing,
            labelHint: `Combine ${interestName(a)} and ${interestName(b)}: ${shared} shared ${shared === 1 ? 'moment' : 'moments'}`,
            onLabelClick: () => merge(a, b),
          }),
        )
      })
    })
    for (const node of derived) {
      if (node.type !== 'topic') continue
      const parent = getInterest(node.id)?.parentId
      if (parent && present.has(parent)) result.push(link(`tree-${node.id}`, parent, node.id, { kind: 'tree' }))
    }
    return result
  }, [derived, count, drag, merge, ringIds, focusing])

  const onNodeDragStart = useCallback<OnNodeDrag>((_, node) => {
    if (node.type === 'interest') setDrag({ id: node.id, target: null })
  }, [])

  const onNodeDrag = useCallback<OnNodeDrag>(
    (_, node) => {
      if (node.type !== 'interest') return
      const candidates = [
        ...ringIds.filter((root) => root !== node.id && !pair?.includes(root)).map((root) => ({ id: root, position: layout[root] })),
        ...(pair ? [{ id: PAIR_ID, position: midpoint(layout[pair[0]], layout[pair[1]]) }] : []),
      ]
      const hit = nearest(node.position, candidates, MERGE_RADIUS)
      const target = hit ? { id: hit.id, ok: hit.id !== PAIR_ID && mergeVerdict(pair ?? [], node.id, hit.id).ok } : null
      setDrag((current) => (current && current.target?.id === target?.id ? current : { id: node.id, target }))
    },
    [layout, pair, ringIds],
  )

  const onNodeDragStop = useCallback<OnNodeDrag>(
    (_, node) => {
      const target = dragRef.current?.target
      setDrag(null)
      if (target?.ok) {
        merge(target.id, node.id)
        return
      }
      if (target) toast.error(`Separate ${formatInterests(selected)} before combining another pair.`)
      snapBack(node.id)
    },
    [merge, selected, snapBack],
  )

  const onActivate = useCallback(
    (id: string) => {
      if (id === PAIR_ID || id === 'ghost') return
      setInterests({ interests: focusId === id ? [] : [id], focus: null })
    },
    [focusId, setInterests],
  )

  const selectedMatches = matchedPosts.filter((post) => matchesAll(post.interestIds, selected))
  const matchedOwners = new Set(selectedMatches.map((post) => post.ownerId))
  const peopleCount = db.profiles.filter((profile) =>
    profile.id !== me.id && !isBlocked(db, me.id, profile.id) && (matchedOwners.has(profile.id) || selected.every((id) => expand(profile.interestIds).has(id))),
  ).length
  const peopleLabel = `${peopleCount} ${peopleCount === 1 ? 'person' : 'people'}`
  const moments = count(selected)
  const ownMoment = focusId && moments === 0
    ? momentsBy(db, me.id).find((moment) => matchesAll(moment.interestIds, selected))
    : undefined
  const sentHere = db.connections.some((request) => {
    if (request.status !== 'pending' || request.fromUserId !== me.id) return false
    const target = db.moments.find((post) => post.id === request.toMomentId)
    return target && matchesAll(target.interestIds, selected)
  })
  const matchSummary = selectedMatches.length
    ? `${selectedMatches.length} ${selectedMatches.length === 1 ? 'moment matches' : 'moments match'} one of yours.`
    : sentHere ? 'Request sent. No other matches here yet.' : 'No available matches here yet.'
  const needsPost = moments > 0 && !sentHere && !selectedMatches.length && !momentsBy(db, me.id).some((post) => matchesAll(post.interestIds, selected))
  const sheet = useMomentSheet()
  const cardKey = pair ? `pair-${selectedKey}` : focusId
  const focusStyle = focusId ? styleFor(focusId) : null
  const others = focusId && focusRoot === focusId ? ringIds.filter((root) => root !== focusRoot) : []

  if (ringIds.length === 0) {
    return (
      <div className="flex h-full items-center p-4">
        <NoMomentsState interests={[]} onClear={() => setInterests({ interests: [], focus: null })} />
      </div>
    )
  }

  // On a phone the card leaves little room, so the map zooms to the chosen interest and its subtopics;
  // the other interests are a pan away and listed under "Combine with".
  const phoneFocus = !isDesktop && focusRoot && !pair ? derived.filter((node) => rootOf(node.id) === focusRoot).map((node) => node.id) : undefined

  return (
    <>
      <Canvas
        legend={LEGEND}
        label="Interest constellation. Each circle is an interest; drag one onto another to combine them, or use the filter chips above."
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onActivate={onActivate}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        fitKey={`${isDesktop}|${selectedKey}|${ringKey}`}
        fitIds={phoneFocus}
        inset={{ top: coachSeen ? 0 : coachHeight, ...(cardKey ? (isDesktop ? { left: DOCK_WIDTH } : { bottom: Math.max(cardHeight, 40) }) : { bottom: 40 }) }}
      />

      {!coachSeen && <MapCoach onDismiss={markCoachSeen} onHeight={setCoachHeight} />}

      {!cardKey && overflow.length > 0 && (
        <button type="button" className="absolute inset-x-0 bottom-3 z-10 mx-auto min-h-11 w-fit rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink" onClick={() => explore.openBrowser('more')}>
          See {overflow.length} more {overflow.length === 1 ? 'interest' : 'interests'}
        </button>
      )}
      {!cardKey && overflow.length === 0 && (
        <CanvasHint>
          {drag
            ? drag.target?.ok
              ? `Release to combine with ${interestName(drag.target.id)}`
              : 'Drop it on another interest'
            : 'Tap an interest to explore. A match is a moment you can connect to one of yours.'}
        </CanvasHint>
      )}

      <DockCard cardKey={drag ? null : cardKey} onClose={() => setInterests({ interests: [], focus: null })} onHeight={setCardHeight}>
        {pair ? (
          <>
            <p className="text-sm font-semibold text-ink-muted">Overlap</p>
            <h2 className="pr-8 font-display text-2xl">{formatInterests(selected)}</h2>
            <p className="mt-1 text-ink-muted">
              {moments === 0
                ? 'No moments from other people match both interests yet.'
                : `${moments} ${moments === 1 ? 'moment from someone else matches' : 'moments from other people match'} both interests.`}
            </p>
            {moments > 0 && <p className="mt-1 font-medium">{matchSummary}</p>}
            {needsPost && <Link className="inline-flex min-h-11 items-center font-semibold text-lavender-ink underline" to={postInterestHref(selected)}>Post about both</Link>}
            <div className="mt-3 flex flex-wrap gap-2">
              {moments === 0 ? (
                <>
                  <Link className={buttonClass()} to={postInterestHref(selected)}>Post about both</Link>
                  {selected.filter((id) => count([id]) > 0).map((id) => (
                    <Button key={id} variant="secondary" onClick={() => setInterests({ interests: [id], view: 'moments' })}>
                      See {interestName(id)} moments
                    </Button>
                  ))}
                </>
              ) : (
                <>
                  <Button icon={ArrowRight} onClick={() => setInterests({ view: 'moments' })}>Explore both</Button>
                  <Button variant="secondary" icon={Users} onClick={() => setInterests({ view: 'people' })}>See {peopleLabel}</Button>
                </>
              )}
              <Button variant="secondary" icon={Split} onClick={() => setInterests({ interests: [], focus: null })}>
                Separate
              </Button>
            </div>
          </>
        ) : focusId && focusStyle ? (
          <>
            <p className={`flex items-center gap-1.5 text-sm font-semibold ${focusStyle.text}`}>
              <focusStyle.icon size={15} aria-hidden />
              {ancestorsOf(focusId).slice(1).reverse().map(interestName).join(' › ') || 'Interest'}
            </p>
            <h2 className="pr-8 font-display text-2xl">{interestName(focusId)}</h2>
            <p className="mt-1 text-ink-muted">
              {moments > 0 ? matchSummary : ownMoment ? 'Only yours so far' : 'No moments here yet.'}
            </p>
            {needsPost && <Link className="inline-flex min-h-11 items-center font-semibold text-lavender-ink underline" to={postInterestHref(selected)}>Post about {interestName(focusId)}</Link>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {ownMoment ? (
                <Button full onClick={() => sheet.open(ownMoment.id)}>View your moment</Button>
              ) : moments === 0 ? (
                <Link className={buttonClass()} to={postInterestHref(selected)}>Post about {interestName(focusId)}</Link>
              ) : (
                <Button full icon={ArrowRight} className="!px-3" onClick={() => setInterests({ view: 'moments' })}>
                  See {moments} {moments === 1 ? 'moment' : 'moments'}
                </Button>
              )}
              <Button full variant="secondary" icon={Users} className="!px-3 whitespace-nowrap" onClick={() => setInterests({ view: 'people' })}>
                See {peopleLabel}
              </Button>
            </div>
            {others.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  <Combine size={16} aria-hidden /> Combine with
                </p>
                <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
                  {others.map((root) => (
                    <button
                      key={root}
                      type="button"
                      onClick={() => merge(focusId, root)}
                      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 bg-surface px-3 text-sm font-semibold hover:bg-canvas ${styleFor(root).border} ${styleFor(root).text}`}
                    >
                      {interestName(root)}
                      <span className="rounded-full bg-canvas px-1.5 text-xs text-ink tabular-nums">{count([focusId, root])}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : null}
      </DockCard>
    </>
  )
}
