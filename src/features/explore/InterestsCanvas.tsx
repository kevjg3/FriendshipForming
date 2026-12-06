import type { OnNodeDrag } from '@xyflow/react'
import { ArrowRight, Combine, Plus, Users, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Canvas } from '../../canvas/Canvas'
import { link } from '../../canvas/edges'
import { boxesOverlap, distance, ring, type Point } from '../../canvas/geometry'
import { labelScaleStepAt } from '../../canvas/labelScale'
import type { CanvasNode } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { NoMomentsState } from '../../components/NoMomentsState'
import { Button, buttonClass } from '../../components/ui/Button'
import { InterestTag } from '../../components/ui/Chip'
import { useIsDesktop } from '../../lib/hooks'
import { ancestorsOf, childrenOf, expand, formatInterests, getInterest, interestName, interestPath, matchesAll, rootOf, rootsOf } from '../../lib/interests'
import { mergeVerdict } from '../../lib/rules'
import { momentsBy } from '../../lib/selectors'
import { useSeen } from '../../lib/seen'
import { useDb, useMe } from '../../lib/store'
import { interestLayout } from './interestLayout'
import { MapCoach } from './MapCoach'
import { placeOverlapLabels } from './overlapLabels'
import { MAX_MAP_INTERESTS, postInterestHref, useExplore, useMomentSheet } from './useExplore'
import { useInterestOverview } from './useInterestOverview'
import { useMapMatches } from './useMapMatches'

const ORIGIN = { x: 0, y: 0 }
const COMBINATION = 'pair'
const LEGEND = ['overlap', 'tree'] as const
// Topic pills retain their text size as the canvas zooms out, so reserve space for the widest case.
const topicHalfWidth = (id: string) => interestName(id).length * 7.5 + 39

function combinationPosition(points: Point[], others: { position: Point; size: number }[], width: number, height: number) {
  const center = {
    x: points.reduce((total, point) => total + point.x, 0) / points.length,
    y: points.reduce((total, point) => total + point.y, 0) / points.length,
  }
  const options = [center, ...points, ...ring(center, 110, 8), ...ring(center, 185, 8)]
  const cost = (at: Point) => distance(at, center) + others.filter(({ position, size }) =>
    boxesOverlap({ ...at, width: width + 24, height: height + 32 }, { ...position, width: size, height: size }),
  ).length * 300
  return options.reduce((best, at) => cost(at) < cost(best) ? at : best)
}

export function InterestsCanvas() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const sheet = useMomentSheet()
  const isDesktop = useIsDesktop()
  const [coachSeen, markCoachSeen] = useSeen('map-coach', me.id)
  const [drag, setDrag] = useState<{ id: string; target: string | null } | null>(null)
  const [labelScale, setLabelScale] = useState(1.5)
  const preview = useRef<HTMLElement>(null)
  const selected = explore.interests
  const selectedKey = selected.join(',')
  const combined = selected.length > 1
  const single = selected.length === 1 ? selected[0] : null
  const focusRoot = single ? rootOf(single) : null
  const selectedRoots = new Set(rootsOf(selected))
  const atLimit = selected.length >= MAX_MAP_INTERESTS
  const { ids, moments, hidden } = useInterestOverview(selected)
  const idsKey = ids.join(',')
  const { spots, overlaps } = useMemo(() => interestLayout(ids, moments, isDesktop),
    // The layout follows the visible roots and data, even when selection or dragging changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idsKey, moments, isDesktop])
  const matches = useMapMatches(db, me.id)
  const own = momentsBy(db, me.id)
  const myRoots = new Set(rootsOf([...me.interestIds, ...own.flatMap((moment) => moment.interestIds)]))
  const matching = moments.filter((moment) => matchesAll(moment.interestIds, selected))
  const count = matching.length
  const people = new Set(matching.map((moment) => moment.ownerId)).size
  const ready = matching.filter((moment) => matches.has(moment.id)).length
  const ownMoment = single && count === 0 ? own.find((moment) => matchesAll(moment.interestIds, selected)) : undefined
  const sentHere = db.connections.some((request) => request.status === 'pending' && request.fromUserId === me.id &&
    matching.some((moment) => moment.id === request.toMomentId))
  const title = formatInterests(selected, MAX_MAP_INTERESTS)
  const countFor = (criteria: readonly string[]) => moments.filter((moment) => matchesAll(moment.interestIds, criteria)).length
  const clear = () => explore.set({ interests: [], focus: null })
  const select = (interests: string[]) => explore.set({ interests, focus: null })

  useEffect(() => {
    if (combined) preview.current?.focus({ preventScroll: true })
  }, [combined, selectedKey])
  useEffect(() => {
    if (combined && !coachSeen) markCoachSeen()
  }, [combined, coachSeen, markCoachSeen])

  const roots = [...spots.values()]
  const remaining = roots.filter(({ id }) => !combined || !selectedRoots.has(id))
  const cluster = selected.length === 2 ? { width: 220, height: 140 } : { width: 248, height: 148 }
  const center = combined
    ? combinationPosition(roots.filter(({ id }) => selectedRoots.has(id)).map(({ position }) => position), remaining, cluster.width, cluster.height)
    : ORIGIN
  const nodesToShow: CanvasNode[] = remaining.map(({ id, count: total, position, size }) => ({
    id, type: 'interest', position, width: size, height: size,
    draggable: !atLimit && (combined || ids.length > 1), zIndex: drag?.id === id ? 30 : 3,
    data: {
      interestId: id, count: total,
      matchCount: [...matches.values()].filter(({ target }) => matchesAll(target.interestIds, [id])).length,
      note: total === 0 && own.some((moment) => matchesAll(moment.interestIds, [id])) ? 'Just you' : undefined,
      mine: myRoots.has(id), active: focusRoot === id,
      subdued: drag?.id !== id && (combined || Boolean(focusRoot && !drag && focusRoot !== id)),
      drop: drag && !combined && drag.id !== id ? drag.target === id ? 'valid' : 'candidate' : undefined,
    },
  }))
  if (combined) {
    nodesToShow.push({
      id: COMBINATION, type: selected.length === 2 ? 'merged' : 'cluster', position: center, ...cluster, draggable: false, zIndex: 6,
      data: {
        a: selected[0], b: selected[1], interests: selected, count, active: true,
        drop: drag ? drag.target === COMBINATION ? 'valid' : 'candidate' : undefined,
      },
    })
  }
  if (drag) {
    const home = spots.get(drag.id)
    if (home) nodesToShow.push({ id: 'ghost', type: 'ghost', position: home.position, width: home.size, height: home.size, draggable: false, zIndex: 0, data: {} })
  }
  if (focusRoot) {
    const root = spots.get(focusRoot)
    const chain = ancestorsOf(single!)
    if (root) {
      const topics = childrenOf(focusRoot).filter((item) => chain.includes(item.id) || countFor([item.id]) > 0)
      const side = root.position.x < 0 && isDesktop ? -1 : 1
      topics.forEach((topic, index) => {
        const position = {
          x: root.position.x + side * (root.size / 2 + 12 + topicHalfWidth(topic.id)),
          y: root.position.y + (index - (topics.length - 1) / 2) * 80,
        }
        nodesToShow.push({
          id: topic.id, type: 'topic', position, draggable: false, zIndex: 5,
          data: { interestId: topic.id, count: countFor([topic.id]), active: chain.includes(topic.id) },
        })
        if (!chain.includes(topic.id)) return
        const leaves = childrenOf(topic.id).filter((item) => chain.includes(item.id) || countFor([item.id]) > 0)
        leaves.forEach((leaf, leafIndex) => {
          nodesToShow.push({
            id: leaf.id, type: 'topic',
            position: {
              x: position.x + side * (topicHalfWidth(topic.id) + topicHalfWidth(leaf.id) + 16),
              y: position.y + (leafIndex - (leaves.length - 1) / 2) * 82,
            },
            draggable: false, zIndex: 5,
            data: { interestId: leaf.id, count: countFor([leaf.id]), active: leaf.id === single },
          })
        })
      })
    }
  }

  const { nodes, onNodesChange, snapBack } = useSyncedNodes(nodesToShow)
  const present = new Set(nodesToShow.map((node) => node.id))
  const overlapEdges = combined ? [] : overlaps.map(({ a, b, count: shared }) => {
    const dim = Boolean(drag || (focusRoot && focusRoot !== a && focusRoot !== b))
    return link(`overlap-${a}-${b}`, a, b, {
      kind: 'overlap', weight: shared, label: String(shared), dim,
      labelHint: `Combine ${interestName(a)} and ${interestName(b)}: ${shared} shared ${shared === 1 ? 'moment' : 'moments'}`,
      onLabelClick: dim ? undefined : () => select([a, b]),
      obstacles: roots.filter(({ id }) => id !== a && id !== b).map(({ position, size }) => ({ ...position, radius: size / 2 + 8 })),
    })
  })
  const treeEdges = nodesToShow.flatMap((node) => {
    const parent = node.type === 'topic' && getInterest(node.id)?.parentId
    return parent && present.has(parent) ? [link(`tree-${node.id}`, parent, node.id, { kind: 'tree' })] : []
  })
  const edges = [...placeOverlapLabels(overlapEdges, nodesToShow, labelScale), ...treeEdges]

  const targetAt = (node: CanvasNode) => {
    const targets = nodesToShow.filter((target) => combined ? target.id === COMBINATION : target.type === 'interest' && target.id !== node.id)
    return targets.map((target) => ({
      id: target.id,
      distance: distance(node.position, target.position),
      radius: ((target.width ?? 100) + (node.width ?? 100)) * 0.41,
    })).filter((target) => target.distance <= target.radius).sort((a, b) => a.distance - b.distance)[0]?.id ?? null
  }
  const interestsForDrop = (id: string, target: string) => {
    const criterion = (root: string) => root === focusRoot && single ? single : root
    return mergeVerdict(target === COMBINATION ? selected : [criterion(target)], criterion(id))
  }
  const onNodeDragStart: OnNodeDrag = (_, node) => setDrag({ id: node.id, target: null })
  const onNodeDrag: OnNodeDrag = (_, node) => {
    const target = targetAt(node)
    setDrag((current) => current?.target === target ? current : { id: node.id, target })
  }
  const onNodeDragStop: OnNodeDrag = (_, node) => {
    const target = targetAt(node)
    setDrag(null)
    snapBack(node.id)
    const verdict = target && interestsForDrop(node.id, target)
    if (verdict && verdict.ok) select(verdict.interests)
  }
  const add = (id: string) => {
    const verdict = mergeVerdict(selected, id)
    const root = rootOf(id)
    if (verdict.ok && root && !selectedRoots.has(root)) select(verdict.interests)
  }
  const alternatives = [...new Set([...ids, ...hidden, ...expand(moments.flatMap((moment) => moment.interestIds))])]
    .filter((id) => {
      const root = rootOf(id)
      return root && !selectedRoots.has(root)
    })
  const fitIds = isDesktop ? undefined
    : combined ? [COMBINATION]
      : focusRoot ? nodesToShow.filter((node) => rootOf(node.id) === focusRoot).map(({ id }) => id) : undefined
  const dragVerdict = drag?.target ? interestsForDrop(drag.id, drag.target) : null
  const dragCount = dragVerdict?.ok ? countFor(dragVerdict.interests) : null

  if (ids.length === 0) {
    return <div className="flex h-full items-center justify-center p-4"><NoMomentsState interests={[]} onClear={clear} /></div>
  }

  return (
    <div className="flex h-full flex-col">
      {!coachSeen && !combined && <MapCoach onDismiss={markCoachSeen} />}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative min-h-0 min-w-0 flex-1">
          <Canvas
            compact
            legend={LEGEND}
            legendDescription="Bigger circles have more moments. Nearby circles joined by a line share a larger fraction of their moments."
            label="Interest constellation. Select an interest to explore, or combine interests to find moments that match them all."
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onActivate={(id) => id === COMBINATION ? preview.current?.focus() : id !== 'ghost' && select(single === id ? [] : [id])}
            onNodeDragStart={onNodeDragStart}
            onNodeDrag={onNodeDrag}
            onNodeDragStop={onNodeDragStop}
            onZoom={(zoom) => setLabelScale(labelScaleStepAt(zoom))}
            fitKey={`${idsKey}|${selectedKey}`}
            fitIds={fitIds}
            inset={{ bottom: 38 }}
          />
          <div className="pointer-events-none absolute inset-x-3 bottom-2 z-10 flex min-h-9 items-center justify-between gap-2 text-sm text-ink">
            <p role="status" className="rounded-full border border-line bg-surface px-3 py-1.5">
              {dragCount !== null ? `Release to find ${dragCount} ${dragCount === 1 ? 'shared moment' : 'shared moments'}` :
                drag ? combined ? 'Drop on the intersection to add this interest' : 'Drop on an outlined interest' :
                  combined ? 'Results match every selected interest' : 'Bigger circles have more moments'}
            </p>
            {selected.length === 0 && hidden.length > 0 && (
              <button type="button" className="pointer-events-auto shrink-0 rounded-full border border-line bg-surface px-3 py-2 font-semibold text-ink" onClick={() => explore.openBrowser('more')}>
                See {hidden.length} more {hidden.length === 1 ? 'interest' : 'interests'}
              </button>
            )}
          </div>
        </div>

        {selected.length > 0 && (
          <section ref={preview} tabIndex={-1} aria-label="Interest preview" className="explore-panel explore-panel-scroll relative z-10 mx-3 mb-3 max-h-[48%] shrink-0 overflow-y-auto px-4 py-4 focus-visible:outline-2 focus-visible:outline-lavender md:mx-0 md:my-3 md:mr-4 md:max-h-none md:w-[19rem] md:px-5 md:py-5 xl:w-[23rem]">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                {combined && <p className="text-sm font-semibold text-lavender-ink">Interest overlap</p>}
                <h2 className="font-display text-2xl leading-tight break-words">{title}</h2>
              </div>
              {!combined && <button type="button" aria-label="Close" onClick={clear} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-canvas">
                <X size={19} aria-hidden />
              </button>}
            </div>
            <p className="mt-1 text-sm font-semibold text-ink-muted tabular-nums" aria-live="polite">
              {count} {count === 1 ? 'moment' : 'moments'} · {people} {people === 1 ? 'person' : 'people'}
              {combined && ` · ${ready} can connect`}
            </p>
            {count === 0 ? (
              <p className="mt-1 text-sm text-ink-muted">{ownMoment ? 'Only yours so far' : combined ? 'No moments match every selected interest yet.' : 'No moments here yet.'}</p>
            ) : !combined && (
              <p className="mt-1 text-sm text-ink-muted">
                {ready ? `${ready} ${ready === 1 ? 'moment matches' : 'moments match'} one of yours.` :
                  sentHere ? 'Request sent. No other matches here yet.' : 'No available matches here yet.'}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {count > 0 && <Button size="sm" icon={ArrowRight} onClick={() => explore.set({ view: 'moments' })}>{combined ? 'Explore' : 'See'} {count} {count === 1 ? 'moment' : 'moments'}</Button>}
              {people > 0 && <Button size="sm" variant="secondary" icon={Users} onClick={() => explore.set({ view: 'people' })}>See {people} {people === 1 ? 'person' : 'people'}</Button>}
              {ownMoment && <Button size="sm" onClick={() => sheet.open(ownMoment.id)}>View your moment</Button>}
              {!ownMoment && (count === 0 || (!ready && !sentHere)) &&
                <Link className={buttonClass({ size: 'sm', variant: count > 0 ? 'ghost' : 'primary' })} to={postInterestHref(selected)}>
                  <Plus size={16} aria-hidden /> {single ? `Post about ${interestName(single)}` : selected.length === 2 ? 'Post about both' : 'Post about these interests'}
                </Link>}
            </div>
            {combined && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Selected interests">
                {selected.map((id) => (
                  <button key={id} type="button" onClick={() => select(selected.filter((item) => item !== id))} aria-label={`Remove ${interestName(id)}`} className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-full border border-line bg-canvas px-2.5 text-sm font-semibold hover:border-lavender">
                    <span className="truncate">{interestName(id)}</span><X size={14} className="shrink-0" aria-hidden />
                  </button>
                ))}
                <Button size="sm" variant="ghost" onClick={clear}>Clear combination</Button>
              </div>
            )}
            {alternatives.length > 0 && !atLimit && (
              <label className="mt-3 block border-t border-line pt-2 text-sm font-semibold">
                <span className="flex items-center gap-1.5"><Combine size={16} aria-hidden /> {combined ? 'Add an interest' : 'Combine with'}</span>
                <select value="" onChange={(event) => add(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-xl border border-line bg-surface px-2.5 text-ink">
                  <option value="" disabled>Choose an interest</option>
                  {alternatives.map((id) => {
                    const matches = matching.filter((moment) => matchesAll(moment.interestIds, [id])).length
                    return <option key={id} value={id}>{interestPath(id)} · {matches} {matches === 1 ? 'moment' : 'moments'}</option>
                  })}
                </select>
              </label>
            )}
            {atLimit && alternatives.length > 0 && <p className="mt-2 text-sm text-ink-muted">Remove an interest to add another.</p>}
            {single && childrenOf(single).some(({ id }) => countFor([id]) > 0) && (
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Narrow to a topic">
                {childrenOf(single).filter(({ id }) => countFor([id]) > 0).map(({ id }) => <InterestTag key={id} id={id} onClick={() => select([id])} />)}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
