import { ChevronDown, ChevronUp, Grip, Plus } from 'lucide-react'
import { useId, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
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
  postHref: string
  defaultOpen: boolean
  previewLink: boolean
  onChoose: (id: Id, keyboard: boolean) => void
  onDrag: (drag: TrayDrag | null) => void
  onDrop: (ownId: Id, targetId: Id) => void
}

function targetAt(x: number, y: number): Id | null {
  return document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-discovery-target]')?.dataset.discoveryTarget ?? null
}

export function MomentTray({ items, selected, postHref, defaultOpen, previewLink, onChoose, onDrag, onDrop }: MomentTrayProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [ghost, setGhost] = useState<{ id: Id; x: number; y: number; target: DOMRect | null } | null>(null)
  const gesture = useRef<PointerDrag | null>(null)
  const suppressClick = useRef(false)
  const itemsId = useId()
  const photo = ghost && items.find(({ moment }) => moment.id === ghost.id)?.moment.photo

  const start = (event: PointerEvent<HTMLButtonElement>, id: Id) => {
    suppressClick.current = false
    if (!event.isPrimary || event.button !== 0) return
    // Touch can scroll the list normally. The grip is the touch drag area.
    if (event.pointerType === 'touch' && !(event.target as HTMLElement).closest('[data-drag-grip]')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { ownId: id, pointer: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false, targetId: null }
  }
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const current = gesture.current
    if (!current || current.pointer !== event.pointerId) return
    if (!current.moved && Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < 7) return
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-discovery-target]')
    const targetId = target?.dataset.discoveryTarget ?? null
    if (!current.moved || targetId !== current.targetId) onDrag({ ownId: current.ownId, targetId })
    current.moved = true
    current.targetId = targetId
    setGhost({ id: current.ownId, x: event.clientX, y: event.clientY, target: target?.getBoundingClientRect() ?? null })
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
    <section aria-label="Your moments" className="flex min-h-0 flex-1 flex-col px-4 py-3 md:px-5">
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={itemsId}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-lg text-left md:hidden"
        >
          {open ? <ChevronDown size={18} className="shrink-0" aria-hidden /> : <ChevronUp size={18} className="shrink-0" aria-hidden />}
          <span className="shrink-0 font-semibold">Your moments</span>
          <span className="text-sm text-ink-muted">{items.length ? `${items.length} ready to connect` : 'No compatible moments'}</span>
        </button>
        <h2 className="hidden flex-1 font-display text-xl md:block">Your moments</h2>
        {items.length === 0 && <Link to={postHref} className={buttonClass({ size: 'sm', variant: 'secondary' })}><Plus size={16} aria-hidden /> Post a moment</Link>}
      </div>
      <div id={itemsId} className={`min-h-0 flex-1 overflow-y-auto ${open ? '' : 'hidden md:block'}`}>
        {items.length > 0 && (
          <>
          <p className="mb-3 mt-1 text-sm text-ink-muted">Drag one of your moments onto a matching photo to connect. You can also select both photos.</p>
          <ul className="space-y-2 pb-1" aria-label="Moments you can contribute">
            {items.map(({ moment, criteria, shared, targets }) => {
              const title = moment.caption.trim() || moment.place
              const tags = formatInterests([...new Set([...criteria, ...shared])], 3)
              return (
                <li key={moment.id}>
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
                    className={`flex w-full cursor-grab select-none items-center gap-3 rounded-xl border p-2 text-left active:cursor-grabbing ${selected === moment.id || ghost?.id === moment.id ? 'border-lavender bg-lavender-soft' : 'border-line/55 bg-canvas/65 hover:border-lavender'}`}
                  >
                    <span className="sr-only">Your moment at {moment.place}: </span>
                    <span className="w-16 shrink-0">
                      <Photo photo={moment.photo} alt="" width={64} ratio={1} className="rounded-lg" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-semibold leading-tight">{title}</span>
                      <span className="mt-1 block truncate text-xs text-ink-muted">{tags}</span>
                      <span className="mt-1 block text-xs font-semibold text-lavender-ink">Matches {targets.length} {targets.length === 1 ? 'moment' : 'moments'}</span>
                    </span>
                    <span data-drag-grip className="flex h-12 w-6 shrink-0 touch-none items-center justify-center rounded-md border border-line text-ink-muted" aria-hidden>
                      <Grip size={16} className="pointer-events-none" />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          </>
        )}
        {items.length === 0 && <p className="pb-1 text-sm text-ink-muted">Post a moment with a shared interest to connect through it.</p>}
      </div>
      {ghost && photo && createPortal(
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[70]">
          {previewLink && ghost.target && (
            <svg className="absolute inset-0 size-full">
              <line x1={ghost.x + 24} y1={ghost.y - 46} x2={ghost.target.x + ghost.target.width / 2} y2={ghost.target.y + ghost.target.height / 2} stroke="#d3c5ff" strokeWidth={3} strokeDasharray="5 4" strokeLinecap="round" />
            </svg>
          )}
          <div className="absolute w-16 -translate-x-1/2 -translate-y-full drop-shadow-lg" style={{ left: ghost.x + 24, top: ghost.y - 14 }}>
            <Photo photo={photo} alt="" width={64} ratio={1} className="rounded-xl border-2 border-lavender" eager />
          </div>
        </div>, document.body,
      )}
    </section>
  )
}
