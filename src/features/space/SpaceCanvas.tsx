import type { OnNodeDrag } from '@xyflow/react'
import { CalendarPlus, Expand, Link2, Plus, Trash2, Unlink } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Canvas } from '../../canvas/Canvas'
import { DockCard } from '../../canvas/DockCard'
import { link, type LinkEdge } from '../../canvas/edges'
import { nearest, type Point } from '../../canvas/geometry'
import type { CanvasNode, DropState } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { Button } from '../../components/ui/Button'
import { Photo } from '../../components/ui/Photo'
import { toast } from '../../components/ui/Toast'
import type { Id, Moment, Space } from '../../data/types'
import { act } from '../../lib/act'
import { useIsDesktop } from '../../lib/hooks'
import { formatInterests, sharedInterests } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import type { Presence } from '../../lib/presence'
import { SNAP_RADIUS } from '../../lib/rules'
import { overlapScore } from '../../lib/score'
import { addableMoments, getMoment, getProfile, planFor, stopsFor } from '../../lib/selectors'
import { newId, useDb, useMe } from '../../lib/store'
import { useMomentSheet } from '../explore/useExplore'
import { AddMomentSheet } from './AddMomentSheet'
import { addMomentToPlan } from './planActions'
import { PlanTray, TRAY_HEIGHT } from './PlanTray'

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
  target: Id | null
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

/**
 * The private constellation two people (or a group) build together. Drag a moment to arrange it,
 * onto another moment to link the two, or down into the tray to make it a stop on the plan.
 */
export function SpaceCanvas({ space, presence, planOpen = false, onOpenPlan }: SpaceCanvasProps) {
  const db = useDb()
  const me = useMe()
  const sheet = useMomentSheet()
  const isDesktop = useIsDesktop()
  const size = isDesktop ? 88 : 74
  const [selectedId, setSelectedId] = useState<Id | null>(null)
  const [linkFrom, setLinkFrom] = useState<Id | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [adding, setAdding] = useState(false)
  const tray = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  dragRef.current = drag
  const lastSignal = useRef(0)

  const placed = useMemo(() => db.spaceNodes.filter((node) => node.spaceId === space.id), [db.spaceNodes, space.id])
  const links = useMemo(() => db.spaceLinks.filter((item) => item.spaceId === space.id), [db.spaceLinks, space.id])
  const plan = planFor(db, space.id)
  const planned = useMemo(() => new Set((plan ? stopsFor(db, plan.id) : []).map((stop) => stop.momentId)), [db, plan])

  const isLinked = useCallback((a: Id, b: Id) => links.some((item) => [item.a, item.b].includes(a) && [item.a, item.b].includes(b)), [links])

  const derived = useMemo<CanvasNode[]>(() => {
    const result: CanvasNode[] = []
    for (const node of placed) {
      const moment = getMoment(db, node.momentId)
      if (!moment) continue
      const owner = getProfile(db, moment.ownerId)
      const remote = presence.remote[node.momentId]
      let drop: DropState | undefined
      if (drag && drag.id !== moment.id) drop = drag.target === moment.id ? (isLinked(drag.id, moment.id) ? 'invalid' : 'valid') : 'candidate'
      else if (linkFrom && linkFrom !== moment.id) drop = 'candidate'
      result.push({
        id: moment.id, type: 'moment', position: remote ?? { x: node.x, y: node.y }, width: size, height: size, className: '',
        draggable: true, zIndex: drag?.id === moment.id ? 40 : 4,
        data: {
          photo: moment.photo, title: moment.ownerId === me.id ? 'You' : (owner?.name ?? 'Someone'), subtitle: moment.place,
          accent: styleFor(moment.interestIds[0] ?? 'books').color, inPlan: planned.has(moment.id),
          active: selectedId === moment.id || linkFrom === moment.id, drop,
        },
      })
    }
    return result
  }, [db, placed, presence.remote, drag, linkFrom, selectedId, planned, size, me.id, isLinked])

  const { nodes, onNodesChange, snapBack } = useSyncedNodes(derived)

  const edges = useMemo<LinkEdge[]>(
    () =>
      links.map((item) =>
        link(item.id, item.a, item.b, {
          kind: 'accepted',
          label: selectedId === item.a || selectedId === item.b ? formatInterests(item.reasonIds, 1) || 'Linked' : undefined,
        }),
      ),
    [links, selectedId],
  )

  const connect = useCallback(
    (a: Id, b: Id) => {
      if (isLinked(a, b)) {
        toast.info('Those two are already linked')
        return
      }
      const reasonIds = sharedInterests(getMoment(db, a)?.interestIds ?? [], getMoment(db, b)?.interestIds ?? [])
      if (!act({ type: 'linkMoments', linkId: newId('link'), spaceId: space.id, a, b, createdBy: me.id, reasonIds })) return
      toast.success(reasonIds.length > 0 ? `Linked: both are about ${formatInterests(reasonIds, 1)}` : 'Linked')
    },
    [db, isLinked, me.id, space.id],
  )

  const onNodeDragStart = useCallback<OnNodeDrag>((_, node) => {
    setDrag({ id: node.id, overTray: false, target: null })
    setSelectedId(null)
    setLinkFrom(null)
  }, [])

  const onNodeDrag = useCallback<OnNodeDrag>(
    (event, node) => {
      const pointer = pointerOf(event)
      const rect = tray.current?.getBoundingClientRect()
      const overTray = Boolean(pointer && rect && pointer.y >= rect.top && pointer.y <= rect.bottom && pointer.x >= rect.left && pointer.x <= rect.right)
      const candidates = placed.filter((item) => item.momentId !== node.id).map((item) => ({ id: item.momentId, position: { x: item.x, y: item.y } }))
      const target = overTray ? null : (nearest(node.position, candidates, SNAP_RADIUS * 0.8)?.id ?? null)
      setDrag((current) => (current && (current.overTray !== overTray || current.target !== target) ? { ...current, overTray, target } : current))
      const now = performance.now()
      if (now - lastSignal.current > DRAG_SIGNAL_MS) {
        lastSignal.current = now
        presence.sendDrag(node.id, node.position.x, node.position.y)
      }
    },
    [placed, presence],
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
      if (current?.target) {
        connect(node.id, current.target)
        snapBack(node.id)
        return
      }
      const moved = act({ type: 'moveSpaceNode', spaceId: space.id, momentId: node.id, x: Math.round(node.position.x), y: Math.round(node.position.y) })
      if (!moved) snapBack(node.id)
    },
    [connect, db, presence, snapBack, space],
  )

  const onActivate = useCallback(
    (id: string) => {
      if (linkFrom && linkFrom !== id) {
        connect(linkFrom, id)
        setLinkFrom(null)
        setSelectedId(id)
        return
      }
      setLinkFrom(null)
      setSelectedId((current) => (current === id ? null : id))
    },
    [connect, linkFrom],
  )

  const selected = selectedId ? getMoment(db, selectedId) : undefined
  const selectedNode = selected ? placed.find((node) => node.momentId === selected.id) : undefined
  const selectedOwner = selected ? getProfile(db, selected.ownerId) : undefined
  const selectedLinks = selected ? links.filter((item) => item.a === selected.id || item.b === selected.id) : []
  const canRemove = Boolean(selected && selectedNode && (selected.ownerId === me.id || selectedNode.addedBy === me.id))
  const addable = useMemo(
    () => addableMoments(db, space, me.id).sort((a, b) => overlapScore(b.interestIds, space.interestIds) - overlapScore(a.interestIds, space.interestIds)),
    [db, space, me.id],
  )

  const remove = (moment: Moment) => {
    // Keep the node and its links so Undo puts back exactly what was there.
    const node = placed.find((item) => item.momentId === moment.id)
    const removedLinks = links.filter((item) => item.a === moment.id || item.b === moment.id)
    if (!node || !act({ type: 'removeSpaceNode', spaceId: space.id, momentId: moment.id })) return
    setSelectedId(null)
    toast.info('Removed from this space', { label: 'Undo', run: () => act({ type: 'restoreSpaceNode', node, links: removedLinks }) })
  }

  const cardKey = drag || linkFrom ? null : (selected?.id ?? null)
  const status = drag
    ? drag.overTray
      ? 'Release to add it to the plan'
      : drag.target
        ? isLinked(drag.id, drag.target)
          ? 'Those two are already linked'
          : 'Release to link these two moments'
        : 'Drop on a moment to link them, or on the tray to plan it'
    : linkFrom
      ? 'Now choose the moment to link it with'
      : null

  return (
    <div className="absolute inset-0 overflow-hidden">
      <Canvas
        label="Shared constellation. Drag a moment to arrange it, onto another moment to link them, or into the plan tray. Selecting a moment offers the same actions as buttons."
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onActivate={onActivate}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onBackgroundClick={() => {
          setSelectedId(null)
          setLinkFrom(null)
        }}
        fitKey={`${isDesktop}|${placed.length}`}
        focus={cardKey ? { id: cardKey, lift: isDesktop ? 60 : 130 } : null}
        inset={{ bottom: TRAY_HEIGHT + 28 }}
      />

      <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => setAdding(true)}>
          Add a moment
        </Button>
        {status && (
          <p className="rounded-full bg-ink px-3 py-1.5 text-sm font-medium text-canvas shadow-soft" aria-live="polite">
            {status}
          </p>
        )}
        {linkFrom && (
          <Button variant="secondary" size="sm" onClick={() => setLinkFrom(null)}>
            Cancel
          </Button>
        )}
      </div>

      {placed.length === 0 && (
        <p className="absolute inset-x-6 top-1/3 z-10 mx-auto max-w-sm rounded-card border-2 border-dashed border-line bg-canvas p-5 text-center text-ink-muted">
          Nothing here yet. Add a moment {space.kind === 'group' ? 'the group' : 'you both'} would enjoy.
        </p>
      )}

      <DockCard cardKey={cardKey} onClose={() => setSelectedId(null)} lift={CARD_LIFT}>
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
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" icon={CalendarPlus} disabled={planned.has(selected.id)} onClick={() => addMomentToPlan(space, selected)}>
                {planned.has(selected.id) ? 'In the plan' : 'Add to plan'}
              </Button>
              <Button variant="secondary" size="sm" icon={Link2} disabled={placed.length < 2} onClick={() => setLinkFrom(selected.id)}>
                Link to another
              </Button>
              <Button variant="secondary" size="sm" icon={Expand} onClick={() => sheet.open(selected.id)}>
                Open
              </Button>
            </div>
            {(selectedLinks.length > 0 || canRemove) && (
              <div className="mt-2 flex flex-wrap gap-1">
                {selectedLinks.map((item) => {
                  const otherId = item.a === selected.id ? item.b : item.a
                  const other = getMoment(db, otherId)
                  return (
                    <Button key={item.id} variant="ghost" size="sm" icon={Unlink} onClick={() => act({ type: 'removeLink', linkId: item.id }) && toast.info('Link removed', {
                      label: 'Undo',
                      run: () => act({ type: 'linkMoments', linkId: item.id, spaceId: item.spaceId, a: item.a, b: item.b, createdBy: item.createdBy, reasonIds: item.reasonIds }),
                    })}>
                      Unlink from {other?.place ?? 'moment'}
                    </Button>
                  )
                })}
                {canRemove && (
                  <Button variant="ghost" size="sm" icon={Trash2} onClick={() => remove(selected)}>
                    Remove from space
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </DockCard>

      <PlanTray ref={tray} space={space} dragging={Boolean(drag)} over={Boolean(drag?.overTray)} planOpen={planOpen} onOpen={onOpenPlan} />

      <AddMomentSheet
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a moment to this space"
        hint="Your posts and saved moments, the ones closest to what you share first."
        moments={addable}
        onPick={(moment) => {
          if (!act({ type: 'addSpaceNode', spaceId: space.id, momentId: moment.id, addedBy: me.id })) return
          setSelectedId(moment.id)
          toast.success('Added. Drag it onto another moment to link them.')
        }}
      />
    </div>
  )
}
