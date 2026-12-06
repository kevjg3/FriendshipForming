import { Expand, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Canvas, type CanvasFocus } from '../../canvas/Canvas'
import { link } from '../../canvas/edges'
import { DETAIL_ZOOM } from '../../canvas/labelScale'
import type { CanvasNode } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { MomentConnections } from '../../components/MomentConnections'
import { NoMomentsState } from '../../components/NoMomentsState'
import { momentCta } from '../../components/momentCta'
import { Button, buttonClass } from '../../components/ui/Button'
import { InterestTag } from '../../components/ui/Chip'
import { Photo } from '../../components/ui/Photo'
import { toast } from '../../components/ui/Toast'
import type { Id } from '../../data/types'
import { useCloseOnEscape, useIsDesktop } from '../../lib/hooks'
import { formatInterests, interestName, matchesAll } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import { filterSummary } from '../../lib/momentCopy'
import { connectVerdict } from '../../lib/rules'
import { canDiscoverMoment, getMoment, getProfile, momentsBy, relationship } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { buildCommunityRegions, CommunityRegions } from './CommunityRegions'
import { MomentTray, type TrayDrag } from './MomentTray'
import { DISCOVERY_CENTER, discoveryAffinity, discoveryPositions, momentDiscoveries } from './discoveryLayout'
import { neighborhoodDistance } from './discoveryLocation'
import { postInterestHref, useExplore, useMomentSheet } from './useExplore'
import { connectionPreviewHref, matchHref, momentContributions, useMapMatches, useMapResults } from './useMapMatches'

const ME = 'me'
const LEGEND = ['accepted', 'pending', 'suggested'] as const
const DESKTOP = { me: 92, direct: 72, related: 56, peripheral: 46, label: 134 }
const PHONE = { me: 82, direct: 66, related: 56, peripheral: 48, label: 106 }

export function MomentsCanvas() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const sheet = useMomentSheet()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const spec = isDesktop ? DESKTOP : PHONE
  const interests = explore.interests
  const interestsKey = interests.join(',')
  const { moments: results } = useMapResults(db, me, interests)
  const matches = useMapMatches(db, me.id)
  const own = useMemo(() => momentsBy(db, me.id), [db, me.id])
  const { linked, waiting } = useMemo(() => {
    const mySpaces = new Set(db.spaces.filter((space) => space.memberIds.includes(me.id)).map((space) => space.id))
    const ownIds = new Set(own.map((moment) => moment.id))
    const linked = new Set(db.spaceLinks.flatMap(({ a, b, spaceId }) => {
      if (!mySpaces.has(spaceId) || ownIds.has(a) === ownIds.has(b)) return []
      return [ownIds.has(a) ? b : a]
    }))
    const waiting = new Set(db.connections.flatMap((request) => {
      if (request.status !== 'pending') return []
      if (request.fromUserId === me.id) return [request.toMomentId]
      return request.toUserId === me.id ? [request.fromMomentId] : []
    }))
    return { linked, waiting }
  }, [db, me.id, own])
  const discoveries = useMemo(() => {
    const connected = new Set([...linked, ...waiting])
    return momentDiscoveries(results, me.interestIds, own, new Set(matches.keys()), connected)
      .map((item) => {
        const strong = matches.has(item.id) || linked.has(item.id) || item.score >= 5
        const diameter = item.band < 2 ? spec.direct + (strong ? 8 : 0)
          : item.band < 3 ? spec.related + (strong ? 6 : 0) : spec.peripheral
        return { ...item, diameter, miles: neighborhoodDistance(me.neighborhood, item.moment.neighborhood) }
      })
  }, [results, me.interestIds, me.neighborhood, own, matches, linked, waiting, spec])
  const byId = useMemo(() => new Map(discoveries.map((item) => [item.id, item])), [discoveries])
  const branches = useMemo(() => new Set(discoveries.map(({ parent }) => parent)), [discoveries])
  const featuredLinks = useMemo(() => {
    const groups = new Set(discoveries.filter(({ id }) => linked.has(id) || waiting.has(id)).map(({ id, cluster }) => cluster || id))
    const fromParent = new Map<Id, number>()
    const betweenCommunities = new Set<string>()
    const featured = new Set<Id>()
    const suggested = discoveries.filter(({ id, score, suggested }) => suggested && score >= 3 && !linked.has(id) && !waiting.has(id))
      .sort((a, b) => b.score - a.score || Number(branches.has(b.id)) - Number(branches.has(a.id)))
    for (const { id, cluster, parent } of suggested) {
      if (parent) {
        const count = fromParent.get(parent) ?? 0
        if (count >= 3) continue
        const other = byId.get(parent)?.cluster
        if (cluster && other && cluster !== other) {
          const pair = [cluster, other].sort().join('|')
          if (betweenCommunities.has(pair)) continue
          betweenCommunities.add(pair)
        }
        fromParent.set(parent, count + 1)
      } else {
        const group = cluster || id
        if (groups.has(group) || groups.size >= 4) continue
        groups.add(group)
      }
      featured.add(id)
    }
    return featured
  }, [discoveries, linked, waiting, branches, byId])
  const positions = useMemo(() => {
    const items = discoveries.map((item) => ({ ...item, score: Math.max(item.score, linked.has(item.id) ? 6 : waiting.has(item.id) ? 3 : 0) }))
    return discoveryPositions(items, { id: ME, diameter: spec.me }, spec.label, { wide: isDesktop })
  }, [discoveries, linked, waiting, spec, isDesktop])
  const regions = useMemo(() => buildCommunityRegions(discoveries, positions, (cluster) => styleFor(cluster.replace(/^wider:/, '')).color), [discoveries, positions])
  const contributions = useMemo(() => momentContributions(own, discoveries.map(({ moment }) => moment), matches, interests), [own, discoveries, matches, interests])
  const [selectedId, setSelectedId] = useState<Id | null>(explore.focus)
  const [hoveredId, setHoveredId] = useState<Id | null>(null)
  const [hoveredCommunity, setHoveredCommunity] = useState<string | null>(null)
  const [camera, setCamera] = useState<CanvasFocus | null>(null)
  const [edgeDetail, setEdgeDetail] = useState(true)
  const [armedId, setArmedId] = useState<Id | null>(null)
  const [drag, setDrag] = useState<TrayDrag | null>(null)
  const deepFocus = explore.focus && byId.has(explore.focus) ? explore.focus : null
  const graph = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setCamera(null)
    setArmedId(null)
    setDrag(null)
    setHoveredId(null)
    setHoveredCommunity(null)
  }, [interestsKey, me.id])
  useEffect(() => {
    setSelectedId(explore.focus)
    setCamera(deepFocus ? { id: deepFocus } : null)
  }, [explore.focus, interestsKey, deepFocus])

  const selected = selectedId ? byId.get(selectedId) : undefined
  const adjacent = selected ? discoveries.filter(({ id, parent }) => parent === selected.id || selected.parent === id) : []
  const inspected = selectedId ? getMoment(db, selectedId) : undefined
  const detail = inspected && matchesAll(inspected.interestIds, interests) &&
    (inspected.ownerId === me.id || canDiscoverMoment(db, me.id, inspected)) ? inspected : undefined
  const distance = detail ? neighborhoodDistance(me.neighborhood, detail.neighborhood) : undefined
  const owner = detail && getProfile(db, detail.ownerId)
  const detailIsMine = detail?.ownerId === me.id
  const detailMatch = detail && matches.get(detail.id)
  const detailCta = detail && momentCta(db, me.id, detail)
  const detailRelation = detail && relationship(db, me.id, detail.ownerId)
  const selectedOwnId = drag?.ownId ?? armedId
  const contributing = selectedOwnId && contributions.find(({ moment }) => moment.id === selectedOwnId)
  const compatible = new Set(contributing ? contributing.targets : [])
  const dropVerdict = drag?.targetId ? connectVerdict(db, me.id, drag.ownId, drag.targetId) : null
  const focusId = selectedId ?? hoveredId
  const focused = !selectedOwnId && focusId ? byId.get(focusId) : undefined
  const communityPreview = !selectedOwnId && !focusId ? hoveredCommunity : null
  const highlightedCommunity = focused ? focused.cluster || focused.id : communityPreview ?? undefined
  const highlightedTopic = focused?.topic || communityPreview?.replace(/^wider:/, '')
  const focusPath = new Set<Id>()
  for (let node = focused; node && !focusPath.has(node.id); node = node.parent ? byId.get(node.parent) : undefined) focusPath.add(node.id)
  const interestNeighbors = useMemo(() => {
    if (!focused) return []
    return discoveries.flatMap((item) => {
      if (item.id === focused.id) return []
      const affinity = discoveryAffinity(focused.moment.interestIds, item.moment.interestIds)
      return affinity.score >= 3 ? [{ ...item, ...affinity }] : []
    }).sort((a, b) => b.score - a.score)
  }, [focused, discoveries])
  const related = new Set([...focusPath, ...interestNeighbors.map(({ id }) => id)])
  const focusTopics = new Set(focused ? [focused.cluster, ...focused.secondaryClusters].filter(Boolean) : communityPreview ? [communityPreview] : [])
  const community = new Set<Id>()
  for (const { id, parent, cluster, secondaryClusters } of discoveries) {
    if ((focused && parent === focused.id) || (communityPreview && cluster === communityPreview)) related.add(id)
    if (focusTopics.has(cluster) || secondaryClusters.some((topic) => focusTopics.has(topic))) community.add(id)
  }
  const derived: CanvasNode[] = [
    {
      id: ME, type: 'person', position: DISCOVERY_CENTER, width: spec.me, height: spec.me, className: '!cursor-pointer', draggable: false, zIndex: 4,
      data: { name: me.name, avatar: me.avatar, me: true, active: selectedId === ME },
    },
    ...discoveries.map<CanvasNode>(({ moment, diameter, topic }) => {
      const name = getProfile(db, moment.ownerId)?.name ?? 'Someone'
      const relation = relationship(db, me.id, moment.ownerId).kind
      const status = relation === 'friends' ? 'Connected'
        : relation === 'pending-out' ? 'Request sent' : relation === 'pending-in' ? 'Respond' : undefined
      const fit = matches.has(moment.id)
      const pair = selectedOwnId ? matches.get(moment.id)?.pairs.find(({ ownId }) => ownId === selectedOwnId) : undefined
      return {
        id: moment.id, type: 'moment', position: positions.get(moment.id)!, width: diameter, height: diameter, className: '!cursor-pointer', draggable: false, zIndex: 3,
        data: {
          photo: moment.photo, title: name, subtitle: pair ? formatInterests(pair.shared, 2) : moment.place || moment.caption, keepSubtitle: drag?.targetId === moment.id, labelWidth: spec.label,
          accent: styleFor(topic || moment.interestIds[0] || 'books').color,
          active: selectedId === moment.id && !selectedOwnId, halo: explore.focus === moment.id,
          highlighted: focused?.id === moment.id,
          match: fit && !selectedOwnId && !status,
          relation: relation === 'friends' ? 'friend' : relation === 'pending-in' || relation === 'pending-out' ? 'pending' : undefined,
          ariaLabel: `${name} at ${moment.place || moment.caption}${status ? `, ${status}` : ''}${fit ? ', Match' : ''}`,
          discoveryTarget: true,
          dim: Boolean(highlightedCommunity && !related.has(moment.id) && !community.has(moment.id)),
          subdued: contributing ? !compatible.has(moment.id) && drag?.targetId !== moment.id
            : Boolean(highlightedCommunity && !related.has(moment.id) && community.has(moment.id)),
          drop: drag?.targetId === moment.id ? (dropVerdict?.ok ? 'valid' : 'invalid') : compatible.has(moment.id) ? 'candidate' : undefined,
        },
      }
    }),
  ]
  const { nodes, onNodesChange } = useSyncedNodes(derived)
  const edges = discoveries.flatMap(({ id, parent, score, shared, suggested }) => {
    const incident = Boolean(focused && (focused.id === id || focused.id === parent))
    const emphasized = incident || focusPath.has(id) || Boolean(communityPreview && related.has(id) && (!parent || related.has(parent)))
    const nearby = related.has(id) || community.has(id)
    const statusOpacity = highlightedCommunity && !nearby ? 0.42 : 1
    if (linked.has(id)) return [link(`accepted-${id}`, ME, id, { kind: 'accepted', opacity: statusOpacity, emphasized })]
    if (waiting.has(id)) return [link(`pending-${id}`, ME, id, { kind: 'pending', opacity: statusOpacity, emphasized })]
    const featured = featuredLinks.has(id) && (edgeDetail || !parent || branches.has(id) || score >= 5)
    if (!suggested || (!emphasized && !featured)) return []
    return [link(`discovery-link-${id}`, parent ?? ME, id, {
      kind: 'suggested', discovery: true, weight: score, emphasized,
      opacity: highlightedCommunity && !emphasized ? (nearby ? 0.38 : 0.14) : undefined,
      label: incident && selectedId === focused?.id ? formatInterests(shared, 2) : undefined,
    })]
  })
  if (focused) {
    for (const { id, score } of interestNeighbors.filter((item) => item.parent !== focused.id && focused.parent !== item.id).slice(0, 4)) {
      edges.push(link(`related-${focused.id}-${id}`, focused.id, id, { kind: 'suggested', discovery: true, weight: score, emphasized: true }))
    }
  }

  const closeDetail = () => {
    setSelectedId(null)
    setHoveredId(null)
    setHoveredCommunity(null)
    if (explore.focus) explore.set({ focus: null }, { replace: true })
  }
  useCloseOnEscape(!sheet.openId && Boolean(selectedId || hoveredId || hoveredCommunity || armedId), () => {
    if (armedId) {
      setArmedId(null)
      setHoveredId(null)
      setHoveredCommunity(null)
    } else closeDetail()
  })
  const review = (ownId: Id, targetId: Id) => {
    const verdict = connectVerdict(db, me.id, ownId, targetId)
    if (!verdict.ok) {
      toast.info(verdict.reason)
      return
    }
    navigate(connectionPreviewHref(targetId, ownId))
  }
  const chooseOwn = (id: Id, keyboard: boolean) => {
    if (id === armedId) {
      setArmedId(null)
      return
    }
    const contribution = contributions.find(({ moment }) => moment.id === id)
    if (!contribution) return
    if (detail && contribution.targets.includes(detail.id)) {
      review(id, detail.id)
      return
    }
    closeDetail()
    setArmedId(id)
    const possible = new Set(contribution.targets)
    const targets = Array.from(graph.current?.querySelectorAll<HTMLButtonElement>('[data-discovery-target]') ?? [])
      .filter((button) => possible.has(button.dataset.discoveryTarget ?? ''))
    const inView = targets.find((button) => {
      const { x, y, width, height } = button.getBoundingClientRect()
      return button.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    })
    if (!inView && contribution.targets[0]) setCamera({ id: contribution.targets[0] })
    if (keyboard) (inView ?? targets[0])?.focus({ preventScroll: true })
  }
  const activate = (id: Id) => {
    if (contributing && armedId && id !== ME) {
      review(armedId, id)
      return
    }
    if (selectedId === id) closeDetail()
    else setSelectedId(id)
  }
  const yours = own.filter((moment) => matchesAll(moment.interestIds, interests)).length
  const status = dropVerdict?.ok ? `Release to review · Shares ${formatInterests(dropVerdict.shared, 3)}`
    : dropVerdict ? dropVerdict.reason : drag ? 'Drop onto an outlined photo to review the pair'
      : contributing ? 'Select an outlined photo to review the pair' : null
  const showDetail = Boolean(detail || selectedId === ME)
  const sidebarMoments = detail && !detailIsMine
    ? [...contributions].sort((a, b) => Number(b.targets.includes(detail.id)) - Number(a.targets.includes(detail.id)))
    : contributions

  return (
    <div className="absolute inset-x-0 top-[3.75rem] bottom-0 flex flex-col">
      <div className="flex min-h-10 shrink-0 items-center border-b border-line/70 px-3 pb-2 md:px-5">
        <p className="text-sm font-semibold text-ink" aria-live="polite">{interests.length || !results.length ? filterSummary(results.length, interests, yours) : `For you · ${results.length} ${results.length === 1 ? 'moment' : 'moments'}`}</p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div ref={graph} className="relative min-h-0 min-w-0 flex-1">
          <Canvas
            compact
            label="Matching moments around you. Select a photo to see why it matches, or pair it with one of your own moments."
            legend={LEGEND}
            legendDescription="Position blends neighborhood proximity, shared interests, and relationship paths. Rings guide exploration. Dotted lines get thicker with stronger overlap."
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onActivate={activate}
            onNodeHover={selectedOwnId ? undefined : setHoveredId}
            onBackgroundClick={closeDetail}
            fitKey={`${interestsKey}|${me.id}|${isDesktop}`}
            initialCenter={DISCOVERY_CENTER}
            onZoom={(zoom) => setEdgeDetail(zoom >= DETAIL_ZOOM)}
            focus={camera}
            inset={{ bottom: 31 }}
          >
            <CommunityRegions regions={regions} focused={highlightedCommunity} label={highlightedTopic ? interestName(highlightedTopic) : undefined}
              hidden={Boolean(selectedOwnId)} diameter={spec.me} wide={isDesktop}
              onRegionHover={selectedOwnId || selectedId ? undefined : setHoveredCommunity} />
          </Canvas>
          <div className="pointer-events-none absolute inset-x-3 bottom-2 z-10 flex min-h-9 items-center gap-2" role="status">
            {status && <p className="rounded-xl border border-lavender bg-surface px-3 py-1.5 text-sm font-semibold text-ink">{status}</p>}
            {armedId && !drag && <button type="button" className="pointer-events-auto grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface" aria-label="Cancel pairing" onClick={() => setArmedId(null)}><X size={16} aria-hidden /></button>}
          </div>
        </div>
        <div className="relative z-10 flex max-h-[46%] min-h-0 shrink-0 flex-col px-3 pb-3 md:max-h-none md:w-80 md:pt-3 md:pr-4 md:pl-0 xl:w-96">
        <aside className="explore-panel flex min-h-0 flex-1 flex-col overflow-hidden">
        {(showDetail || results.length === 0) && <section
          aria-label={showDetail ? 'Moment details' : 'Discovery results'}
          tabIndex={-1}
          className={`explore-panel-scroll relative overflow-y-auto px-4 py-4 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-lavender md:px-5 ${results.length > 0 ? 'max-h-[38%] shrink-0 border-b border-line md:max-h-[50%]' : ''}`}
        >
          {showDetail && (
            <button type="button" onClick={closeDetail} aria-label="Close" className="absolute top-2 right-2 grid size-9 place-items-center rounded-full hover:bg-canvas"><X size={19} aria-hidden /></button>
          )}
          {detail ? (
            <>
              <div className="flex items-center gap-3 pr-7">
                <div className="w-16 shrink-0"><Photo photo={detail.photo} alt="" width={64} ratio={1} className="rounded-lg" eager /></div>
                <div className="min-w-0">
                  <h2 className="font-display text-xl leading-tight">{detailIsMine ? 'Your moment' : `${owner?.name ?? 'Someone'}'s moment`}</h2>
                  <p className="truncate text-sm text-ink-muted">{detail.place} · {detail.neighborhood}</p>
                  {distance !== undefined && <p className="mt-1 text-xs text-ink-muted">
                    {distance === 0 ? 'Same listed neighborhood'
                      : distance < 1 ? 'Neighborhood centers are less than 1 mi apart' : `About ${Math.round(distance)} mi between neighborhood centers`}
                  </p>}
                  {!detailIsMine && <p className="mt-1 text-xs font-semibold text-lavender-ink">
                    {detailRelation?.kind === 'friends' ? 'Connected' : detailRelation?.kind === 'pending-out' ? 'Request sent'
                      : detailRelation?.kind === 'pending-in' ? 'Request waiting for you' : 'No connection yet'}
                  </p>}
                </div>
              </div>
              <p className="mt-2 text-sm">{detail.caption}</p>
              {selected?.shared.length && !interests.length ? (
                <p className="mt-2 text-sm text-ink-muted">
                  {selected.parent ? `Related discovery · Shares ${formatInterests(selected.shared, 2)} with another moment.`
                    : `For you · Shares ${formatInterests(selected.shared, 2)} with your interests or moments.`}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {[...new Set([...interests, ...detail.interestIds])].slice(0, 5).map((id) => <InterestTag key={id} id={id} />)}
              </div>
              <MomentConnections momentId={detail.id} />
              {detailMatch && <p className="mt-2 text-sm font-medium">You and {owner?.name ?? 'this creator'} both posted about {formatInterests(detailMatch.shared, 3)}.</p>}
              {!detailIsMine && adjacent.length > 0 && (
                <div className="mt-3">
                  <h3 className="text-sm font-semibold">Follow a shared interest</h3>
                  <ul className="mt-1 space-y-1">
                    {adjacent.slice(0, 5).map((item) => (
                      <li key={item.id}><button type="button" className="w-full rounded-lg px-2 py-1 text-left text-sm hover:bg-lavender-soft" onClick={() => { setCamera({ id: item.id }); setSelectedId(item.id) }}>
                        {item.moment.place || item.moment.caption} <span className="text-ink-muted">· {formatInterests(item.parent === detail.id ? item.shared : selected?.shared ?? [], 2)}</span>
                      </button></li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {detailMatch && <Link to={matchHref(detailMatch)} className={buttonClass({ size: 'sm' })}>Connect moments</Link>}
                {!detailMatch && detailCta?.hintAction && <Link to={detailCta.hintAction.to} className={buttonClass({ size: 'sm' })}>{detailCta.hintAction.label}</Link>}
                {!detailMatch && detailCta?.to && (detailRelation?.kind === 'pending-out' || detailRelation?.kind === 'pending-in') &&
                  <Link to={detailCta.to} className={buttonClass({ size: 'sm', variant: detailCta.variant })}>{detailCta.label}</Link>}
                {!detailMatch && detailRelation?.kind === 'friends' && !linked.has(detail.id) &&
                  <Link to={`/space/${detailRelation.space.id}`} className={buttonClass({ size: 'sm', variant: 'star' })}>Open shared space</Link>}
                <Button size="sm" variant="secondary" icon={Expand} onClick={() => sheet.open(detail.id)}>Open</Button>
              </div>
            </>
          ) : selectedId === ME ? (
            <>
              <h2 className="font-display text-xl">You are here</h2>
              <p className="mt-1 text-sm text-ink-muted">Pick one of your moments to see where it could connect.</p>
              <Link to="/profile?tab=interests" className={`${buttonClass({ size: 'sm', variant: 'secondary' })} mt-3`}>Edit your interests</Link>
            </>
          ) : (
            <NoMomentsState docked interests={interests} onClear={() => explore.set({ interests: [], focus: null })} />
          )}
        </section>}
      {results.length > 0 && (
        <MomentTray
          items={sidebarMoments}
          selected={armedId}
          defaultOpen={isDesktop}
          previewLink={dropVerdict?.ok === true}
          postHref={detail && !detailIsMine ? `/post?${new URLSearchParams({ connect: detail.id })}` : postInterestHref(interests)}
          onChoose={chooseOwn}
          onDrag={(next) => {
            if (next) {
              setHoveredId(null)
              setHoveredCommunity(null)
            }
            setDrag(next)
          }}
          onDrop={review}
        />
      )}
        </aside>
        </div>
      </div>
    </div>
  )
}
