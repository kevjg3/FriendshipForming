import type { OnNodeDrag } from '@xyflow/react'
import { ArrowLeft, Clock, Compass, HandHeart, Link2, List, MessageCircle, Plus, Send, UserRoundSearch } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { requestHref } from '../../components/momentCta'
import { Canvas } from '../../canvas/Canvas'
import { DOCK_WIDTH, DockCard } from '../../canvas/DockCard'
import { CanvasHint } from '../../canvas/CanvasHint'
import { link, type LinkEdge } from '../../canvas/edges'
import { distance, type Point } from '../../canvas/geometry'
import type { CanvasNode } from '../../canvas/nodes'
import { useSyncedNodes } from '../../canvas/useSyncedNodes'
import { Button, buttonClass, IconButton } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Photo } from '../../components/ui/Photo'
import { Sheet } from '../../components/ui/Sheet'
import { toast } from '../../components/ui/Toast'
import type { Id, Moment } from '../../data/types'
import { act, actConfirmed } from '../../lib/act'
import { useSessionDraft } from '../../lib/drafts'
import { z } from 'zod'
import { useIsDesktop, useNow } from '../../lib/hooks'
import { formatInterests, interestName, rootsOf, sharedInterests } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import { connectVerdict, SNAP_RADIUS } from '../../lib/rules'
import { overlapScore } from '../../lib/score'
import { getMoment, getProfile, isBlocked, momentsBy, relationship } from '../../lib/selectors'
import { getMode, newId, useDb, useMe } from '../../lib/store'
import { timeAgo } from '../../lib/time'
import { useMomentSheet } from '../explore/useExplore'

const NOTE_LIMIT = 140
/** How far the chosen moment overlaps the target once snapped, like the two halves of a Venn pair. */
const SNAP_OVERLAP = 14
/** Clear space kept between the labels of neighbouring moments in a row. */
const LABEL_GAP = 12
const DESKTOP = { target: 136, mine: 84, targetAt: { x: 0, y: -140 }, rowY: [170], perRow: 6, gap: 124 }
const PHONE = { target: 116, mine: 70, targetAt: { x: 0, y: -165 }, rowY: [90, 196], perRow: 3, gap: 104 }

interface DragState {
  id: Id
  over: boolean
}

function Shell({ title, subtitle, children, action }: { title: string; subtitle: string; children: React.ReactNode; action?: React.ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-line bg-canvas px-3 pt-safe md:px-5">
        <IconButton icon={ArrowLeft} label="Back" tone="plain" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true }))} />
        <div className="min-w-0 flex-1 py-3">
          <h1 className="truncate font-display text-[1.2rem] md:text-2xl">{title}</h1>
          <p className="truncate text-sm text-ink-muted">{subtitle}</p>
        </div>
        {action}
      </header>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  )
}

/**
 * Reply to someone's moment with one of your own. Drag yours onto theirs: the app names what the
 * two share before anything is sent, and the other person chooses whether to accept.
 */
export default function ConnectPage() {
  // A fresh composer per target, so a note typed for one person is never sent to the next.
  const { momentId = '' } = useParams()
  return <Composer key={momentId} />
}

function Composer() {
  const { momentId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const db = useDb()
  const me = useMe()
  const now = useNow()
  const navigate = useNavigate()
  const sheet = useMomentSheet()
  const isDesktop = useIsDesktop()
  const spec = isDesktop ? DESKTOP : PHONE
  const [drag, setDrag] = useState<DragState | null>(null)
  const [armedId, setArmedId] = useState<Id | null>(null)
  const [note, setNote, clearNote] = useSessionDraft(`moment.connection-draft.${me.id}.${momentId}`, z.string().max(NOTE_LIMIT), '')
  const [sending, setSending] = useState(false)
  const [cardHeight, setCardHeight] = useState(0)
  const [listOpen, setListOpen] = useState(false)
  const dragRef = useRef<DragState | null>(null)
  dragRef.current = drag

  const routeTarget = getMoment(db, momentId)
  const relation = routeTarget ? relationship(db, me.id, routeTarget.ownerId) : { kind: 'none' as const }
  const pending = relation.kind === 'pending-out' ? relation.connection : null
  // A request already waiting takes over the screen, whichever of their moments was opened.
  const target = pending ? (getMoment(db, pending.toMomentId) ?? routeTarget) : routeTarget
  const owner = target ? getProfile(db, target.ownerId) : undefined

  const mine = useMemo(() => {
    if (!target) return []
    const sorted = momentsBy(db, me.id).sort((a, b) => overlapScore(b.interestIds, target.interestIds) - overlapScore(a.interestIds, target.interestIds))
    const limit = spec.perRow * spec.rowY.length
    const kept = pending ? sorted.find((moment) => moment.id === pending.fromMomentId) : undefined
    const top = sorted.slice(0, limit)
    return kept && !top.includes(kept) ? [...top.slice(0, -1), kept] : top
  }, [db, me.id, target, spec, pending])
  const allMine = useMemo(() => momentsBy(db, me.id), [db, me.id])

  const withId = params.get('with')
  const chosen = pending ? getMoment(db, pending.fromMomentId) : withId ? allMine.find((moment) => moment.id === withId) : undefined
  const chosenVerdict = chosen && target && !pending ? connectVerdict(db, me.id, chosen.id, target.id) : null
  const stage: 'pending' | 'preview' | 'draft' = pending ? 'pending' : chosen && chosenVerdict?.ok ? 'preview' : 'draft'
  const shown = useMemo(() => (chosen && !mine.includes(chosen) ? [...mine.slice(0, -1), chosen] : mine), [chosen, mine])

  const home = useMemo(() => {
    const map = new Map<Id, Point>()
    shown.forEach((moment, index) => {
      const row = Math.floor(index / spec.perRow)
      const inRow = Math.min(spec.perRow, shown.length - row * spec.perRow)
      const column = index % spec.perRow
      map.set(moment.id, { x: Math.round((column - (inRow - 1) / 2) * spec.gap), y: spec.rowY[row] ?? spec.rowY[spec.rowY.length - 1] })
    })
    return map
  }, [shown, spec])

  const choose = useCallback(
    (id: Id | null) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (id) next.set('with', id)
          else next.delete('with')
          return next
        },
        { replace: true },
      )
      setArmedId(null)
    },
    [setParams],
  )

  /** Under each of your moments: what it shares with theirs, so the best reply is easy to spot. */
  const sharedLabel = useCallback((moment: Moment) => {
    if (!target) return undefined
    const shared = sharedInterests(moment.interestIds, target.interestIds)
    return shared.length > 0 ? interestName(shared[0]) : 'Nothing shared'
  }, [target])

  const derived = useMemo<CanvasNode[]>(() => {
    if (!target || !owner) return []
    const snapped: Point = { x: spec.targetAt.x - (spec.target / 2 + spec.mine / 2 - SNAP_OVERLAP), y: spec.targetAt.y + 6 }
    const dragVerdict = drag ? connectVerdict(db, me.id, drag.id, target.id) : null
    return [
      {
        id: target.id, type: 'moment', position: spec.targetAt, width: spec.target, height: spec.target, className: '', draggable: false, zIndex: 2,
        data: {
          photo: target.photo, title: `${owner.name}'s moment`, subtitle: target.place, accent: styleFor(target.interestIds[0] ?? 'books').color,
          drop: drag ? (drag.over ? (dragVerdict?.ok ? 'valid' : 'invalid') : dragVerdict?.ok ? 'candidate' : undefined) : undefined,
        },
      },
      ...shown.map<CanvasNode>((moment) => {
        const isChosen = stage !== 'draft' && chosen?.id === moment.id
        return {
          id: moment.id, type: 'moment', position: isChosen ? snapped : (home.get(moment.id) ?? { x: 0, y: 0 }),
          width: spec.mine, height: spec.mine, className: '', draggable: stage !== 'pending', zIndex: drag?.id === moment.id ? 40 : isChosen ? 6 : 4,
          data: {
            photo: moment.photo, accent: 'var(--color-ink)', mine: true, tag: isChosen ? 'You' : undefined, quiet: isChosen || (!isDesktop && stage !== 'draft'),
            // A phone has room for one line: the shared interest, which is the reason to pick this one.
            ...(isDesktop
              ? { title: moment.place, subtitle: sharedLabel(moment), keepSubtitle: true }
              : { title: sharedLabel(moment) ?? moment.place, ariaLabel: `${moment.place}, ${sharedLabel(moment)} (your moment)` }),
            labelWidth: spec.gap - LABEL_GAP,
            active: armedId === moment.id,
            // Moments that can't connect stay tappable (the card explains why) but step back.
            dim: stage === 'draft' ? !connectVerdict(db, me.id, moment.id, target.id).ok : !isChosen,
          },
        }
      }),
    ]
  }, [db, me.id, target, owner, shown, home, spec, stage, chosen, drag, armedId, isDesktop, sharedLabel])

  const { nodes, onNodesChange, snapBack } = useSyncedNodes(derived)

  const connectable = useMemo(() => (target ? shown.filter((moment) => connectVerdict(db, me.id, moment.id, target.id).ok).map((moment) => moment.id) : []), [db, me.id, shown, target])

  const edges = useMemo<LinkEdge[]>(() => {
    if (!target) return []
    if (drag) {
      const verdict = connectVerdict(db, me.id, drag.id, target.id)
      return verdict.ok ? [link('preview', drag.id, target.id, { kind: 'pending' })] : []
    }
    if (stage === 'pending' && chosen) return [link('sent', chosen.id, target.id, { kind: 'pending' })]
    if (stage === 'preview' && chosen && chosenVerdict?.ok) {
      return [link('chosen', chosen.id, target.id, { kind: 'pending' })]
    }
    // A dotted line from every moment that can connect; only one is labelled, so the labels never pile up:
    // the moment you picked, if it can connect, otherwise the best match. It is drawn last, on top.
    const hinted = armedId && connectable.includes(armedId) ? armedId : connectable[0]
    return [...connectable.filter((id) => id !== hinted), ...(hinted ? [hinted] : [])].map((id) =>
      link(`hint-${id}`, id, target.id, { kind: 'suggested', ...(id === hinted ? { label: 'Drag me up' } : {}) }),
    )
  }, [target, drag, stage, chosen, chosenVerdict, connectable, armedId, db, me.id])

  const onNodeDragStart = useCallback<OnNodeDrag>((_, node) => {
    setDrag({ id: node.id, over: false })
    setArmedId(null)
  }, [])

  const onNodeDrag = useCallback<OnNodeDrag>(
    (_, node) => {
      const over = distance(node.position, spec.targetAt) <= SNAP_RADIUS + spec.target / 4
      setDrag((current) => (current && current.over !== over ? { ...current, over } : current))
    },
    [spec],
  )

  const onNodeDragStop = useCallback<OnNodeDrag>(
    (_, node) => {
      const current = dragRef.current
      setDrag(null)
      if (!target) return
      if (!current?.over) {
        if (withId === node.id) choose(null)
        snapBack(node.id)
        return
      }
      const verdict = connectVerdict(db, me.id, node.id, target.id)
      if (verdict.ok) {
        choose(node.id)
        return
      }
      toast.error(verdict.reason)
      snapBack(node.id)
    },
    [choose, db, me.id, snapBack, target, withId],
  )

  const onActivate = useCallback(
    (id: string) => {
      if (id === target?.id) {
        sheet.open(id)
        return
      }
      if (stage === 'pending') return
      setArmedId((current) => (current === id ? null : id))
    },
    [sheet, stage, target?.id],
  )

  if (!target || !owner) {
    return (
      <Shell title="Moment not found" subtitle="It may have been removed">
        <div className="flex h-full items-center p-4">
          <EmptyState icon={UserRoundSearch} title="Nothing to connect to" body="That moment is no longer here." action={<Link to="/" className={buttonClass({ variant: 'secondary' })}>Back to Explore</Link>} />
        </div>
      </Shell>
    )
  }

  if (owner.id === me.id) {
    return (
      <Shell title="That one is yours" subtitle="Pick someone else's moment to connect with">
        <div className="flex h-full items-center p-4">
          <EmptyState icon={Link2} title="This is your own moment" body="Connections join one of your moments to someone else's. Find one in Explore." action={<Link to="/" className={buttonClass()}>Explore moments</Link>} />
        </div>
      </Shell>
    )
  }

  if (isBlocked(db, me.id, owner.id)) return <Shell title="Connection unavailable" subtitle="You can manage blocking from their profile"><div className="flex h-full items-center p-4"><EmptyState icon={UserRoundSearch} title="You cannot connect right now" body="Connections and one-to-one messages stop while either person has blocked the other." action={<Link to={`/profile/${owner.id}`} className={buttonClass({ variant: 'secondary' })}>View profile</Link>} /></div></Shell>

  if (relation.kind === 'pending-in') {
    return (
      <Shell title={`${owner.name} got there first`} subtitle="They already asked to connect with you">
        <div className="flex h-full items-center p-4">
          <EmptyState icon={HandHeart} title={`${owner.name} asked to connect`} body="Their request is waiting for you. Accept it to open your shared space." action={<Link to={requestHref(relation.connection.id)} className={buttonClass()}>See the request</Link>} />
        </div>
      </Shell>
    )
  }

  if (allMine.length === 0 || (relation.kind === 'none' && !allMine.some((mine) => connectVerdict(db, me.id, mine.id, target.id).ok))) {
    return (
      <Shell title="Bring two moments together" subtitle={`Yours and ${owner.name}'s`}>
        <div className="flex h-full items-center p-4">
          <EmptyState icon={Plus} title={`Connect with ${owner.name}`} body={`Share a moment about ${formatInterests(target.interestIds, 2)}. After you post, you’ll return here to send your request to ${owner.name}.`} action={<Link to={`/post?connect=${encodeURIComponent(target.id)}`} className={buttonClass()}>Post a moment about {formatInterests(target.interestIds.slice(0, 1))}</Link>} />
        </div>
      </Shell>
    )
  }

  const send = async () => {
    if (sending || !chosen || !chosenVerdict?.ok) return
    setSending(true)
    try {
    if (chosenVerdict.mode === 'direct' && chosenVerdict.spaceId) {
      const spaceId = chosenVerdict.spaceId
      if (!await actConfirmed({ type: 'linkMoments', linkId: newId('link'), spaceId, a: chosen.id, b: target.id, createdBy: me.id, reasonIds: chosenVerdict.shared })) return
      if (note.trim() && !await actConfirmed({ type: 'sendMessage', message: { id: newId('msg'), spaceId, authorId: me.id, body: note.trim(), momentId: chosen.id, system: false, createdAt: Date.now() } })) return
      clearNote()
      toast.success(`Added to your space with ${owner.name}`)
      navigate(`/space/${spaceId}`, { replace: true })
      return
    }
    const sent = await actConfirmed({
      type: 'sendConnection',
      connection: {
        id: newId('c'), fromUserId: me.id, toUserId: owner.id, fromMomentId: chosen.id, toMomentId: target.id,
        sharedInterestIds: chosenVerdict.shared, note: note.trim(), status: 'pending', spaceId: null, createdAt: Date.now(), respondedAt: null,
      },
    })
    if (!sent) return
    clearNote()
    choose(null)
    toast.success(`Sent to ${owner.name}`)
    } finally { setSending(false) }
  }

  const armed = armedId ? allMine.find((moment) => moment.id === armedId) : undefined
  const armedVerdict = armed ? connectVerdict(db, me.id, armed.id, target.id) : null
  const dragVerdict = drag ? connectVerdict(db, me.id, drag.id, target.id) : null
  const cardKey = drag ? null : stage === 'pending' ? 'pending' : stage === 'preview' ? `preview-${chosen?.id}` : armed ? `armed-${armed.id}` : null
  const friends = relation.kind === 'friends'

  const exploreRoot = rootsOf(target.interestIds)[0]
  const exploreMore = exploreRoot
    ? { to: `/?i=${exploreRoot}&view=moments`, label: `Keep exploring ${interestName(exploreRoot)}` }
    : { to: '/', label: 'Keep exploring' }

  const verdictLine = (moment: Moment) => {
    const verdict = connectVerdict(db, me.id, moment.id, target.id)
    return verdict.ok ? `You both like ${formatInterests(verdict.shared, 2)}` : verdict.reason
  }

  return (
    <Shell
      title={isDesktop ? 'Bring two moments together' : `Connect with ${owner.name}`}
      subtitle={friends ? `You and ${owner.name} are connected: this adds to your shared space` : `Reply to ${owner.name} with a moment of your own`}
      action={
        stage !== 'pending' && (
          <>
            <span className="hidden sm:block"><Button variant="secondary" size="sm" icon={List} onClick={() => setListOpen(true)}>
              Choose from a list
            </Button></span>
            <span className="sm:hidden"><IconButton icon={List} label="Choose one of your moments from a list" onClick={() => setListOpen(true)} /></span>
          </>
        )
      }
    >
      <Canvas
        label={`Connect one of your moments to ${owner.name}'s moment at ${target.place}. Drag one of yours onto theirs, select one and use the Connect button, or choose from the list.`}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onActivate={onActivate}
        onNodeDragStart={onNodeDragStart}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onBackgroundClick={() => setArmedId(null)}
        fitKey={`${isDesktop}|${stage}|${shown.length}|${target.id}`}
        inset={cardKey ? (isDesktop ? { left: DOCK_WIDTH } : { bottom: Math.max(cardHeight, 160) }) : { bottom: 50 }}
      />

      {!cardKey && (
        <CanvasHint live>
          {!drag
            ? `Drag one of your moments onto ${owner.name}'s, or tap one to choose it`
            : dragVerdict?.ok
              ? drag.over
                ? `Release to connect: you both like ${formatInterests(dragVerdict.shared, 2)}`
                : `Bring it to ${owner.name}'s moment`
              : dragVerdict && !dragVerdict.ok
                ? dragVerdict.reason
                : ''}
        </CanvasHint>
      )}

      <DockCard cardKey={cardKey} onHeight={setCardHeight} onClose={stage === 'pending' ? undefined : () => (stage === 'preview' ? choose(null) : setArmedId(null))}>
        {stage === 'pending' && pending ? (
          <>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-lavender-ink">
              <Clock size={15} aria-hidden /> Request sent {timeAgo(pending.createdAt, now)}
            </p>
            <h2 className="font-display text-2xl">Waiting for {owner.name}</h2>
            <p className="mt-1 text-ink-muted">
              Your request is with {owner.name}. If they accept, you’ll have a shared space to chat about {formatInterests(pending.sharedInterestIds, 2)}.
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Check on it any time under <Link to="/connections" className="font-semibold text-lavender-ink underline underline-offset-2">Connections</Link>, in Sent.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {/* Sending is not the end: carry on browsing what brought you here. */}
              <Link to={exploreMore.to} className={buttonClass({ variant: 'primary' })}>
                <Compass size={18} aria-hidden /> {exploreMore.label}
              </Link>
              {getMode() === 'demo' && (
                <Button
                  variant="secondary"
                  icon={UserRoundSearch}
                  onClick={async () => {
                    const { switchUser } = await import('../../lib/demo')
                    switchUser(owner.id)
                    toast.info(`Now viewing as ${owner.name}`)
                    navigate('/connections')
                  }}
                >
                  Demo: reply as {owner.name}
                </Button>
              )}
              <Button variant="ghost" onClick={() => act({ type: 'cancelConnection', connectionId: pending.id }) && toast.info('Request cancelled')}>
                Cancel request
              </Button>
            </div>
          </>
        ) : stage === 'preview' && chosen && chosenVerdict?.ok ? (
          <>
            <p className="text-sm font-semibold text-ink-muted">{friends ? 'Add to your shared space' : 'Ready to send'}</p>
            <h2 className="pr-8 font-display text-2xl">
              You both like <span className="text-lavender-ink">{formatInterests(chosenVerdict.shared, 2)}</span>
            </h2>
            <p className="mt-1 text-ink-muted">
              {friends
                ? `Both moments join the space you share with ${owner.name}.`
                : `${owner.name} sees these moments, what you share, and your note. Your profile and posts are public; your about-you line and this chat open after you connect.`}
            </p>
            <label className="mt-3 block">
              <span className="text-sm font-semibold">Add a note (optional)</span>
              <input
                value={note}
                disabled={sending}
                maxLength={NOTE_LIMIT}
                onChange={(event) => setNote(event.target.value)}
                placeholder={`Say hi to ${owner.name}`}
                className="mt-1 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 focus:border-lavender-ink focus:outline-none"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button icon={friends ? Link2 : Send} disabled={sending} onClick={() => void send()}>
                {sending ? 'Sending…' : friends ? 'Add to our space' : 'Send connection'}
              </Button>
              <Button variant="secondary" disabled={sending} onClick={() => choose(null)}>
                Cancel
              </Button>
            </div>
          </>
        ) : armed && armedVerdict ? (
          <>
            <div className="flex gap-3 pr-8">
              <div className="w-14 shrink-0">
                <Photo photo={armed.photo} alt="" width={56} ratio={1} className="rounded-xl" eager />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl">Your moment</h2>
                <p className="truncate text-sm text-ink-muted">{armed.place}</p>
              </div>
            </div>
            <p className={`mt-2 font-medium ${armedVerdict.ok ? 'text-lavender-ink' : 'text-danger'}`}>{verdictLine(armed)}</p>
            <Button className="mt-3" icon={Link2} disabled={!armedVerdict.ok} onClick={() => choose(armed.id)}>
              Connect to {owner.name}'s moment
            </Button>
          </>
        ) : null}
      </DockCard>

      {friends && stage === 'draft' && !cardKey && (
        <Link to={`/space/${relation.space.id}`} className={`${buttonClass({ variant: 'star', size: 'sm' })} absolute top-3 left-3 z-10`}>
          <MessageCircle size={16} aria-hidden /> Open shared space
        </Link>
      )}

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="Choose one of your moments" desktop="center">
        <ul className="space-y-2">
          {allMine.map((moment) => {
            const verdict = connectVerdict(db, me.id, moment.id, target.id)
            return (
              <li key={moment.id}>
                <button
                  type="button"
                  disabled={!verdict.ok}
                  onClick={() => {
                    choose(moment.id)
                    setListOpen(false)
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 text-left hover:border-lavender disabled:opacity-60"
                >
                  <span className="w-14 shrink-0">
                    <Photo photo={moment.photo} alt="" width={56} ratio={1} className="rounded-xl" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{moment.place}</span>
                    <span className={`block text-sm ${verdict.ok ? 'text-lavender-ink' : 'text-ink-muted'}`}>{verdictLine(moment)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </Sheet>
    </Shell>
  )
}
