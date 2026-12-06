import { ChevronDown, ChevronUp, Grip, Plus } from 'lucide-react'
import { useId, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { buttonClass } from '../../components/ui/Button'
import { Photo } from '../../components/ui/Photo'
import type { Id } from '../../data/types'
import { formatInterests } from '../../lib/interests'
import type { Contribution } from './useMapMatches'

export interface TrayDrag {
  ownId: Id
  targetId: Id | null
}

interface PointerDrag {
  pointer: number
  ownId: Id
  startX: number
  startY: number
  moved: boolean
  targetId: Id | null
}

interface MomentTrayProps {
  items: Contribution[]
  selected: Id | null
  criteriaCount: number
  postHref: string
  defaultOpen: boolean
  onChoose: (id: Id, keyboard: boolean) => void
  onDrag: (drag: TrayDrag | null) => void
  onDrop: (ownId: Id, targetId: Id) => void
}

function targetAt(x: number, y: number): Id | null {
  return document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-discovery-target]')?.dataset.discoveryTarget ?? null
}

export function MomentTray({ items, selected, criteriaCount, postHref, defaultOpen, onChoose, onDrag, onDrop }: MomentTrayProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [ghost, setGhost] = useState<{ id: Id; x: number; y: number } | null>(null)
  const gesture = useRef<PointerDrag | null>(null)
  const suppressClick = useRef(false)
  const itemsId = useId()
  const photo = ghost && items.find(({ moment }) => moment.id === ghost.id)?.moment.photo

  const start = (event: PointerEvent<HTMLButtonElement>, id: Id) => {
    suppressClick.current = false
    if (!event.isPrimary || event.button !== 0) return
    // Touch can scroll the row normally. The grip is the explicit touch drag area.
    if (event.pointerType === 'touch' && !(event.target as HTMLElement).closest('[data-drag-grip]')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { ownId: id, pointer: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false, targetId: null }
  }
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current
    if (!current || current.pointer !== event.pointerId) return
    if (!current.moved && Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < 7) return
    const targetId = targetAt(event.clientX, event.clientY)
    if (!current.moved || targetId !== current.targetId) onDrag({ ownId: current.ownId, targetId })
    current.moved = true
    current.targetId = targetId
    setGhost({ id: current.ownId, x: event.clientX, y: event.clientY })
  }
  const end = (event: PointerEvent<HTMLButtonElement>, dropped: boolean) => {
    const current = gesture.current
    if (!current || current.pointer !== event.pointerId) return
    gesture.current = null
    if (!current.moved) return
    suppressClick.current = true
    setGhost(null)
    onDrag(null)
    const target = dropped ? targetAt(event.clientX, event.clientY) : null
    if (target) onDrop(current.ownId, target)
  }

  return (
    <section aria-label="Your moments tray" className="paper z-10 shrink-0 border-t border-line bg-surface px-3 py-2 text-ink md:px-5">
      <div className="flex min-h-10 items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={itemsId}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg text-left"
        >
          {open ? <ChevronDown size={18} className="shrink-0" aria-hidden /> : <ChevronUp size={18} className="shrink-0" aria-hidden />}
          <span className="shrink-0 font-semibold">Your moments</span>
          <span className="text-sm text-ink-muted">{items.length ? `${items.length} ready to connect` : 'No compatible moments'}</span>
        </button>
        {items.length === 0 && <Link to={postHref} className={buttonClass({ size: 'sm', variant: 'secondary' })}><Plus size={16} aria-hidden /> Post a moment</Link>}
        {items.length > 0 && open && <p className="hidden text-sm text-ink-muted md:block">Drag or select a moment to pair it with a result.</p>}
      </div>
      <div id={itemsId} hidden={!open}>
        {items.length > 0 && (
          <ul className="flex gap-2 overflow-x-auto pt-1 pb-2" aria-label="Moments you can contribute">
            {items.map(({ moment, criteria, shared, targets }) => {
              const full = criteriaCount > 0 && criteria.length === criteriaCount
              const status = full ? 'Full match' : criteria.length ? 'Partial match' : 'Shared interest'
              const title = moment.caption.trim() || moment.place
              const tags = formatInterests(criteria.length ? criteria : shared, 3)
              return (
                <li key={moment.id} className="w-52 shrink-0">
                  <button
                    type="button"
                    aria-pressed={selected === moment.id}
                    onPointerDown={(event) => start(event, moment.id)}
                    onPointerMove={move}
                    onPointerUp={(event) => end(event, true)}
                    onPointerCancel={(event) => end(event, false)}
                    onLostPointerCapture={(event) => end(event, false)}
                    onKeyDown={(event) => {
                      const current = gesture.current
                      if (event.key === 'Escape' && current && event.currentTarget.hasPointerCapture(current.pointer)) {
                        event.currentTarget.releasePointerCapture(current.pointer)
                      }
                    }}
                    onClick={(event) => {
                      if (event.detail > 0 && suppressClick.current) return
                      onChoose(moment.id, event.detail === 0)
                    }}
                    className={`flex min-h-20 w-full cursor-grab select-none items-center gap-2 rounded-2xl border p-1.5 text-left active:cursor-grabbing ${selected === moment.id ? 'border-lavender bg-lavender-soft' : 'border-line bg-canvas hover:border-lavender'}`}
                  >
                    <span className="sr-only">Your moment at {moment.place}: </span>
                    <span className="w-11 shrink-0">
                      <Photo photo={moment.photo} alt="" width={44} ratio={1} className="rounded-lg" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-semibold leading-tight">{title}</span>
                      <span className="block truncate text-xs text-ink-muted">{tags}</span>
                      <span className={`block text-xs font-semibold ${full ? 'text-lavender-ink' : 'text-ink-muted'}`}>{status}</span>
                    </span>
                    <span data-drag-grip className="flex h-12 w-6 shrink-0 touch-none items-center justify-center rounded-md border border-line text-ink-muted" aria-hidden>
                      <Grip size={16} className="pointer-events-none" />
                    </span>
                    <span className="sr-only">{targets.length} compatible {targets.length === 1 ? 'result' : 'results'}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {items.length === 0 && <p className="pb-1 text-sm text-ink-muted">Post a moment with a shared interest to connect through it.</p>}
      </div>
      {ghost && photo && (
        <div aria-hidden className="pointer-events-none fixed z-[70] w-12 -translate-x-1/2 -translate-y-full drop-shadow-lg" style={{ left: ghost.x, top: ghost.y - 12 }}>
          <Photo photo={photo} alt="" width={48} ratio={1} className="rounded-xl border-2 border-lavender" eager />
        </div>
      )}
    </section>
  )
}
