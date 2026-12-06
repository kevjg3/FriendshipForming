import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Canvas } from '../../canvas/Canvas'
import { link } from '../../canvas/edges'
import type { CanvasNode } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { MomentConnections } from '../../components/MomentConnections'
import { NoMomentsState } from '../../components/NoMomentsState'
import { momentCta } from '../../components/momentCta'
import { Button, IconButton, buttonClass } from '../../components/ui/Button'
import { InterestTag } from '../../components/ui/Chip'
import { Photo } from '../../components/ui/Photo'
import { toast } from '../../components/ui/Toast'
import type { Id } from '../../data/types'
import { useCloseOnEscape, useIsDesktop } from '../../lib/hooks'
import { formatInterests, matchesAll } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import { filterSummary } from '../../lib/momentCopy'
import { connectVerdict } from '../../lib/rules'
import { canDiscoverMoment, getMoment, getProfile, momentsBy, relationship } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { MomentTray, type TrayDrag } from './MomentTray'
import { momentLayout } from './momentLayout'
import { postInterestHref, useExplore, useMomentSheet } from './useExplore'
import { connectionPreviewHref, matchHref, momentContributions, useMapMatches, useMapResults } from './useMapMatches'

const ME = 'me'
const CENTER = { x: 0, y: 0 }
const LEGEND = ['accepted', 'pending'] as const
const DESKTOP = { page: 8, photo: 94, me: 82 }
const PHONE = { page: 4, photo: 76, me: 65 }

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
  const ranked = useMemo(() => [...results].sort((a, b) => Number(matches.has(b.id)) - Number(matches.has(a.id))), [results, matches])
  const own = useMemo(() => momentsBy(db, me.id), [db, me.id])
  const contributions = useMemo(() => momentContributions(own, ranked, matches, interests), [own, ranked, matches, interests])
  const [selectedId, setSelectedId] = useState<Id | null>(explore.focus)
  const [pageOverride, setPageOverride] = useState<number | null>(null)
  const [armedId, setArmedId] = useState<Id | null>(null)
  const [drag, setDrag] = useState<TrayDrag | null>(null)
  const graph = useRef<HTMLDivElement>(null)
  const focusPairing = useRef(false)
  useCloseOnEscape(Boolean(armedId), () => setArmedId(null))

  useEffect(() => {
    setPageOverride(null)
    setArmedId(null)
    setDrag(null)
  }, [interestsKey, me.id])
  useEffect(() => {
    setSelectedId(explore.focus)
  }, [explore.focus, interestsKey])

  const pageCount = Math.max(1, Math.ceil(ranked.length / spec.page))
  const deepIndex = explore.focus ? ranked.findIndex((moment) => moment.id === explore.focus) : -1
  const page = Math.min(pageCount - 1, pageOverride ?? Math.max(0, Math.floor(deepIndex / spec.page)))
  const visible = ranked.slice(page * spec.page, (page + 1) * spec.page)
  const positions = momentLayout(visible.length, isDesktop)
  const inspected = selectedId ? getMoment(db, selectedId) : undefined
  const detail = inspected && matchesAll(inspected.interestIds, interests) &&
    (inspected.ownerId === me.id || canDiscoverMoment(db, me.id, inspected)) ? inspected : undefined
  const owner = detail && getProfile(db, detail.ownerId)
  const detailIsMine = detail?.ownerId === me.id
  const detailMatch = detail && matches.get(detail.id)
  const detailCta = detail && momentCta(db, me.id, detail)
  const detailRelation = detail && relationship(db, me.id, detail.ownerId)
  const selectedOwnId = drag?.ownId ?? armedId
  const contributing = selectedOwnId && contributions.find(({ moment }) => moment.id === selectedOwnId)
  const compatible = new Set(contributing ? contributing.targets : [])
  const dropVerdict = drag?.targetId ? connectVerdict(db, me.id, drag.ownId, drag.targetId) : null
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

  const derived: CanvasNode[] = [
    {
      id: ME, type: 'person', position: CENTER, width: spec.me, height: spec.me, className: '!cursor-pointer', draggable: false, zIndex: 4,
      data: { name: me.name, avatar: me.avatar, me: true, active: selectedId === ME },
    },
    ...visible.map<CanvasNode>((moment, index) => {
      const name = getProfile(db, moment.ownerId)?.name ?? 'Someone'
      const relation = relationship(db, me.id, moment.ownerId).kind
      const status = relation === 'friends' ? 'Connected'
        : relation === 'pending-out' ? 'Request sent' : relation === 'pending-in' ? 'Respond' : undefined
      const fit = matches.has(moment.id)
      return {
        id: moment.id, type: 'moment', position: positions[index], width: spec.photo, height: spec.photo, className: '!cursor-pointer', draggable: false, zIndex: 3,
        data: {
          photo: moment.photo, title: name, subtitle: moment.place || moment.caption, keepSubtitle: true, labelWidth: isDesktop ? 146 : 106,
          accent: styleFor(interests[0] ?? moment.interestIds[0] ?? 'books').color,
          active: selectedId === moment.id && !selectedOwnId, halo: explore.focus === moment.id,
          match: fit && !selectedOwnId && !status,
          relation: relation === 'friends' ? 'friend' : relation === 'pending-in' || relation === 'pending-out' ? 'pending' : undefined,
          ariaLabel: `${name} at ${moment.place || moment.caption}${status ? `, ${status}` : ''}${fit ? ', Match' : ''}`,
          discoveryTarget: true,
          dim: Boolean(contributing && !compatible.has(moment.id) && drag?.targetId !== moment.id),
          drop: drag?.targetId === moment.id ? (dropVerdict?.ok ? 'valid' : 'invalid') : compatible.has(moment.id) ? 'candidate' : undefined,
        },
      }
    }),
  ]
  const { nodes, onNodesChange } = useSyncedNodes(derived)
  useEffect(() => {
    if (!focusPairing.current || !armedId) return
    const targets = contributions.find(({ moment }) => moment.id === armedId)?.targets
    const buttons = graph.current?.querySelectorAll<HTMLButtonElement>('[data-discovery-target]')
    const first = buttons && Array.from(buttons).find((button) => targets?.includes(button.dataset.discoveryTarget ?? ''))
    if (first) {
      focusPairing.current = false
      first.focus({ preventScroll: true })
    }
  }, [armedId, contributions, nodes])
  const edges = visible.flatMap(({ id }) => linked.has(id)
    ? [link(`accepted-${id}`, ME, id, { kind: 'accepted' })]
    : waiting.has(id) ? [link(`pending-${id}`, ME, id, { kind: 'pending' })] : [])

  const closeDetail = () => {
    setSelectedId(null)
    if (explore.focus) explore.set({ focus: null }, { replace: true })
  }
  const jumpToPage = (index: number) => {
    closeDetail()
    setPageOverride(index)
  }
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
    focusPairing.current = keyboard
    setArmedId(id)
    if (!visible.some((moment) => contribution.targets.includes(moment.id))) {
      setPageOverride(Math.floor(ranked.findIndex((moment) => contribution.targets.includes(moment.id)) / spec.page))
    }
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
      <div className="flex min-h-10 shrink-0 items-center justify-between gap-2 border-b border-line/70 px-3 pb-2 md:px-5">
        <p className="text-sm font-semibold text-ink" aria-live="polite">{filterSummary(results.length, interests, yours)}</p>
        {pageCount > 1 && (
          <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Moment result pages">
            <IconButton icon={ChevronLeft} label="Previous moments" disabled={page === 0} className="!size-8" onClick={() => jumpToPage(page - 1)} />
            <span className="px-1 text-xs font-semibold tabular-nums" aria-live="polite">{page + 1} / {pageCount}</span>
            <IconButton icon={ChevronRight} label="Next moments" disabled={page === pageCount - 1} className="!size-8" onClick={() => jumpToPage(page + 1)} />
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div ref={graph} className="relative min-h-0 min-w-0 flex-1">
          <Canvas
            compact
            label="Matching moments around you. Select a photo to see why it matches, or pair it with one of your own moments."
            legend={LEGEND}
            legendDescription="Outlined photos can pair with your selected moment."
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onActivate={activate}
            fitKey={`${interestsKey}|${page}|${visible.length}|${isDesktop}`}
            fitCenter={CENTER}
            inset={{ bottom: 31 }}
          />
          <div className="pointer-events-none absolute inset-x-3 bottom-2 z-10 flex min-h-9 items-center gap-2" role="status">
            {status && <p className="rounded-xl border border-lavender bg-surface px-3 py-1.5 text-sm font-semibold text-ink">{status}</p>}
            {armedId && !drag && <button type="button" className="pointer-events-auto grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface" aria-label="Cancel pairing" onClick={() => setArmedId(null)}><X size={16} aria-hidden /></button>}
          </div>
        </div>
        <aside className="relative z-10 flex max-h-[46%] min-h-0 shrink-0 flex-col border-t border-line/70 bg-surface text-ink [--color-surface:#292d43] [--color-ink:#f4f5fa] [--color-ink-muted:#b5b9ce] [--color-line:#484d67] md:max-h-none md:w-80 md:border-t-0 md:border-l xl:w-96">
        {(showDetail || results.length === 0) && <section
          aria-label={showDetail ? 'Moment details' : 'Discovery results'}
          tabIndex={-1}
          className={`relative overflow-y-auto px-4 py-3 [scrollbar-color:#626880_#292d43] [scrollbar-width:thin] focus-visible:outline focus-visible:outline-lavender md:px-5 md:py-4 ${results.length > 0 ? 'max-h-[38%] shrink-0 border-b border-line/70 md:max-h-[50%]' : ''}`}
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
                  {!detailIsMine && <p className="mt-1 text-xs font-semibold text-lavender-ink">
                    {detailRelation?.kind === 'friends' ? 'Connected' : detailRelation?.kind === 'pending-out' ? 'Request sent'
                      : detailRelation?.kind === 'pending-in' ? 'Request waiting for you' : 'No connection yet'}
                  </p>}
                </div>
              </div>
              <p className="mt-2 text-sm">{detail.caption}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {[...new Set([...interests, ...detail.interestIds])].slice(0, 5).map((id) => <InterestTag key={id} id={id} />)}
              </div>
              <MomentConnections momentId={detail.id} />
              {detailMatch && <p className="mt-2 text-sm font-medium">You and {owner?.name ?? 'this creator'} both posted about {formatInterests(detailMatch.shared, 3)}.</p>}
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
          onDrag={setDrag}
          onDrop={review}
        />
      )}
        </aside>
      </div>
    </div>
  )
}
