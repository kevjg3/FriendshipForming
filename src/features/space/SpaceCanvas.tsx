import type { OnNodeDrag } from '@xyflow/react'
import { CalendarPlus, Expand, Plus, Trash2 } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Canvas } from '../../canvas/Canvas'
import { DockCard } from '../../canvas/DockCard'
import { link, type LinkEdge } from '../../canvas/edges'
import type { Point } from '../../canvas/geometry'
import type { CanvasNode } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { Button } from '../../components/ui/Button'
import { Photo } from '../../components/ui/Photo'
import { toast } from '../../components/ui/Toast'
import type { Id, Moment, Space } from '../../data/types'
import { act } from '../../lib/act'
import { useCloseOnEscape, useIsDesktop } from '../../lib/hooks'
import { formatInterests, interestName } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import type { Presence } from '../../lib/presence'
import { overlapScore } from '../../lib/score'
import { addableMoments, getMoment, getProfile, planFor, stopsFor } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { useMomentSheet } from '../explore/useExplore'
import { AddMomentSheet } from './AddMomentSheet'
import { addMomentToPlan } from './planActions'
import { PlanTray, TRAY_HEIGHT } from './PlanTray'
import { sharedLayout, SHARED_LABEL_WIDTH } from './sharedLayout'

interface SpaceCanvasProps {
  space: Space
  presence: Presence
  /** The plan panel is open beside the map (laptop). */
  planOpen?: boolean
  onOpenPlan: () => void
}

interface DragState {
  id: Id
  overTray: boolean
}

const DRAG_SIGNAL_MS = 40
const CARD_LIFT = TRAY_HEIGHT + 12

function pointerOf(event: unknown): Point | null {
  const native = event as MouseEvent | TouchEvent
  if ('touches' in native) {
    const touch = native.touches[0] ?? native.changedTouches[0]
    return touch ? { x: touch.clientX, y: touch.clientY } : null
  }
  return { x: native.clientX, y: native.clientY }
}

export function SpaceCanvas({ space, presence, planOpen = false, onOpenPlan }: SpaceCanvasProps) {
  const db = useDb()
  const me = useMe()
  const sheet = useMomentSheet()
  const isDesktop = useIsDesktop()
  const size = isDesktop ? 88 : 74
  const [selectedId, setSelectedId] = useState<Id | null>(null)
  const [hoveredId, setHoveredId] = useState<Id | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [adding, setAdding] = useState(false)
  const tray = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  dragRef.current = drag
  const lastSignal = useRef(0)

  const placed = useMemo(() => db.spaceNodes.filter((node) => node.spaceId === space.id), [db.spaceNodes, space.id])
  const links = useMemo(() => db.spaceLinks.filter((item) => item.spaceId === space.id), [db.spaceLinks, space.id])
  const placedMoments = useMemo(() => {
    const moments = new Map(db.moments.map((moment) => [moment.id, moment]))
    return placed.flatMap((node) => {
      const moment = moments.get(node.momentId)
      return moment ? [{ ...node, moment }] : []
    })
  }, [db.moments, placed])
  const shared = useMemo(() => space.kind === 'pair' ? sharedLayout(placedMoments, links) : null, [space.kind, placedMoments, links])
  const focusId = !drag && !adding && !sheet.openId ? selectedId ?? hoveredId : null
  const focus = useMemo(() => {
    if (!focusId || !shared?.positions.has(focusId)) return null
    const connected = new Set([focusId])
    for (const id of connected) {
      for (const other of shared.neighbors.get(id) ?? []) connected.add(other)
    }
    const suggestions = shared.suggestions.filter(({ a, b }) => a === focusId || b === focusId).slice(0, 4)
    return { connected, suggestions, secondary: new Set(suggestions.flatMap(({ a, b }) => [a, b])) }
  }, [focusId, shared])
  const plan = planFor(db, space.id)
  const planned = useMemo(() => new Set((plan ? stopsFor(db, plan.id) : []).map((stop) => stop.momentId)), [db, plan])


  const derived = useMemo<CanvasNode[]>(() => {
    return placedMoments.map(({ moment, x, y }) => {
      const owner = getProfile(db, moment.ownerId)
      const remote = presence.remote[moment.id]
      const related = focus?.connected.has(moment.id)
      const secondary = focus?.secondary.has(moment.id)
      return {
        id: moment.id, type: 'moment', position: remote ?? shared?.positions.get(moment.id) ?? { x, y }, width: size, height: size, className: '',
        draggable: true, zIndex: drag?.id === moment.id ? 40 : 4,
        data: {
          photo: moment.photo, title: moment.ownerId === me.id ? 'You' : (owner?.name ?? 'Someone'), subtitle: moment.place,
          accent: styleFor(shared?.topics.get(moment.id) || moment.interestIds[0] || 'books').color, inPlan: planned.has(moment.id),
          active: selectedId === moment.id,
          highlighted: Boolean(focus && moment.id === focusId),
          dim: Boolean(focus && !related && !secondary), subdued: Boolean(focus && !related && secondary),
          labelWidth: shared ? SHARED_LABEL_WIDTH : undefined,
        },
      }
    })
  }, [db, placedMoments, shared, presence.remote, drag, selectedId, focus, focusId, planned, size, me.id])

  const { nodes, onNodesChange, snapBack } = useSyncedNodes(derived)

  const edges = useMemo<LinkEdge[]>(() => {
    const result = (shared?.intentional ?? links).map(item => link(item.id, item.a, item.b, {
      kind: 'accepted',
      label: selectedId === item.a || selectedId === item.b ? formatInterests(item.reasonIds, 1) || 'Linked' : undefined,
      emphasized: Boolean(focus?.connected.has(item.a) && focus.connected.has(item.b)),
      opacity: focus && !focus.connected.has(item.a) ? 0.35 : undefined,
    }))
    if (shared) {
      const visible = new Map([...shared.featured, ...(focus?.suggestions ?? [])].map((item) => [item.id, item]))
      for (const item of visible.values()) {
        const incident = focusId === item.a || focusId === item.b
        const emphasized = focus && (incident || (focus.connected.has(item.a) && focus.connected.has(item.b)))
        result.push(link(item.id, item.a, item.b, {
          kind: 'suggested', discovery: true, weight: item.score, emphasized: Boolean(emphasized),
          opacity: focus && !emphasized ? 0.14 : undefined,
        }))
      }
      return result
    }
    const ids = placed.map(node => node.momentId).sort()
    for (let index = 1; index < ids.length; index++) {
      const a = ids[index - 1]
      const b = ids[index]
      if (!links.some(item => (item.a === a && item.b === b) || (item.a === b && item.b === a))) {
        result.push(link(`space-line-${JSON.stringify([a, b])}`, a, b, { kind: 'member' }))
      }
    }
    return result
  }, [placed, links, selectedId, shared, focus, focusId])

  const onNodeDragStart = useCallback<OnNodeDrag>((_, node) => {
    setDrag({ id: node.id, overTray: false })
    setSelectedId(null)
    setHoveredId(null)
  }, [])

  const onNodeDrag = useCallback<OnNodeDrag>(
    (event, node) => {
      const pointer = pointerOf(event)
      const rect = tray.current?.getBoundingClientRect()
      const overTray = Boolean(pointer && rect && pointer.y >= rect.top && pointer.y <= rect.bottom && pointer.x >= rect.left && pointer.x <= rect.right)
      setDrag(current => current && current.overTray !== overTray ? { ...current, overTray } : current)
      const now = performance.now()
      if (now - lastSignal.current > DRAG_SIGNAL_MS) {
        lastSignal.current = now
        presence.sendDrag(node.id, node.position.x, node.position.y)
      }
    },
    [presence],
  )

  const onNodeDragStop = useCallback<OnNodeDrag>(
    (_, node) => {
      const current = dragRef.current
      setDrag(null)
      presence.sendDrop(node.id)
      const moment = getMoment(db, node.id)
      if (current?.overTray && moment) {
        addMomentToPlan(space, moment)
        snapBack(node.id)
        return
      }
      const moved = act({ type: 'moveSpaceNode', spaceId: space.id, momentId: node.id, x: Math.round(node.position.x), y: Math.round(node.position.y) })
      if (!moved) snapBack(node.id)
    },
    [db, presence, snapBack, space],
  )

  const onActivate = useCallback(
    (id: string) => {
      setSelectedId((current) => (current === id ? null : id))
    },
    [],
  )

  const selected = selectedId ? getMoment(db, selectedId) : undefined
  const selectedNode = selected ? placed.find((node) => node.momentId === selected.id) : undefined
  const selectedOwner = selected ? getProfile(db, selected.ownerId) : undefined
  const canRemove = Boolean(selected && selectedNode && (selected.ownerId === me.id || selectedNode.addedBy === me.id))
  const addable = useMemo(
    () => {
      const interests = shared ? [...space.interestIds, ...placedMoments.flatMap(({ moment }) => moment.interestIds)] : space.interestIds
      return addableMoments(db, space, me.id).sort((a, b) => overlapScore(b.interestIds, interests) - overlapScore(a.interestIds, interests))
    },
    [db, space, me.id, shared, placedMoments],
  )
  const closeFocus = () => {
    setSelectedId(null)
    setHoveredId(null)
  }
  useCloseOnEscape(Boolean(focus && !sheet.openId), closeFocus)

  const remove = (moment: Moment) => {
    // Keep the node and its links so Undo puts back exactly what was there.
    const node = placed.find((item) => item.momentId === moment.id)
    const removedLinks = links.filter((item) => item.a === moment.id || item.b === moment.id)
    if (!node || !act({ type: 'removeSpaceNode', spaceId: space.id, momentId: moment.id })) return
    setSelectedId(null)
    toast.info('Removed from this space', { label: 'Undo', run: () => act({ type: 'restoreSpaceNode', node, links: removedLinks }) })
  }

  const cardKey = drag ? null : (selected?.id ?? null)
  const status = drag?.overTray ? 'Release to add it to the plan' : null
  const focusTopic = focus && focusId ? shared?.topics.get(focusId) : undefined
  const relatedInterests = selected && focus && shared ? [...new Set([
    ...shared.intentional.filter(({ a, b }) => a === selected.id || b === selected.id).flatMap(({ reasonIds }) => reasonIds),
    ...focus.suggestions.flatMap(({ shared }) => shared),
  ])] : []

  return (
    <div className="absolute inset-0 overflow-hidden">
      <Canvas
        label="Shared constellation. Drag a moment to arrange it or drop it into the plan tray. Selecting a moment offers the same actions as buttons."
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onActivate={onActivate}
        onNodeHover={shared && !drag && !adding && !sheet.openId ? setHoveredId : undefined}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onBackgroundClick={closeFocus}
        legend={shared ? ['accepted', 'suggested'] : undefined}
        legendDescription={shared ? 'Gold lines link moments you connected. Dotted lines show interests the moments share.' : undefined}
        fitKey={`${isDesktop}|${placed.length}`}
        focus={cardKey ? { id: cardKey, lift: isDesktop ? 60 : 130 } : null}
        inset={{ bottom: TRAY_HEIGHT + 28 }}
      />

      <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => setAdding(true)}>
          Add a moment
        </Button>
        {focusTopic && <p className="max-w-32 truncate rounded-md bg-canvas/90 px-2 py-1 text-sm font-medium text-lavender-ink">{interestName(focusTopic)}</p>}
        {status && (
          <p className="rounded-full bg-ink px-3 py-1.5 text-sm font-medium text-canvas shadow-soft" aria-live="polite">
            {status}
          </p>
        )}
      </div>

      {placed.length === 0 && (
        <p className="absolute inset-x-6 top-1/3 z-10 mx-auto max-w-sm rounded-card border-2 border-dashed border-line bg-canvas p-5 text-center text-ink-muted">
          Nothing here yet. Add a moment {space.kind === 'group' ? 'the group' : 'you both'} would enjoy.
        </p>
      )}

      <DockCard cardKey={cardKey} onClose={closeFocus} lift={CARD_LIFT}>
        {selected && (
          <>
            <div className="flex gap-3 pr-8">
              <div className="w-14 shrink-0">
                <Photo photo={selected.photo} alt="" width={56} ratio={1} className="rounded-xl" eager />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl">{selected.ownerId === me.id ? 'Your moment' : `${selectedOwner?.name ?? 'Someone'}'s moment`}</h2>
                <p className="truncate text-sm text-ink-muted">{selected.place}</p>
              </div>
            </div>
            <p className="mt-2 line-clamp-2">{selected.caption}</p>
            {relatedInterests.length > 0 && <p className="mt-2 text-sm text-ink-muted">Shared interests · {formatInterests(relatedInterests, 3)}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" icon={CalendarPlus} disabled={planned.has(selected.id)} onClick={() => addMomentToPlan(space, selected)}>
                {planned.has(selected.id) ? 'In the plan' : 'Add to plan'}
              </Button>
              <Button variant="secondary" size="sm" icon={Expand} onClick={() => sheet.open(selected.id)}>
                Open
              </Button>
            </div>
            {canRemove && (
              <div className="mt-2">
                  <Button variant="ghost" size="sm" icon={Trash2} onClick={() => remove(selected)}>
                    Remove from space
                  </Button>
              </div>
            )}
          </>
        )}
      </DockCard>

      <PlanTray ref={tray} space={space} dragging={Boolean(drag)} over={Boolean(drag?.overTray)} planOpen={planOpen} onOpen={onOpenPlan} />

      <AddMomentSheet
        open={adding}
        onClose={() => setAdding(false)}
        title={shared ? 'Add to your shared constellation' : 'Add a moment to this space'}
        hint={shared ? 'Bring one of your posts or saved moments into this shared space.' : 'Your posts and saved moments, the ones closest to what you share first.'}
        circular={Boolean(shared)}
        moments={addable}
        onPick={(moment) => {
          if (!act({ type: 'addSpaceNode', spaceId: space.id, momentId: moment.id, addedBy: me.id })) return
          setSelectedId(moment.id)
          toast.success('Added to the shared map.')
        }}
      />
    </div>
  )
}
