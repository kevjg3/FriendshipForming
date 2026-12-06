import { ChevronDown, ChevronUp, Grip, Link2, Plus } from 'lucide-react'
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
    // The photo and grip start a touch drag; the caption area can still scroll the collection.
    if (event.pointerType === 'touch' && !(event.target as HTMLElement).closest('[data-drag-grip], [data-drag-photo]')) return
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
    <section aria-label="Your moments" className="flex min-h-0 flex-1 flex-col px-3 py-3 md:px-4 md:py-4">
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
      <div id={itemsId} className={`min-h-0 flex-1 flex-col ${open ? 'flex' : 'hidden md:flex'}`}>
        {items.length > 0 && (
          <>
          <p className="flex shrink-0 items-center gap-2.5 px-1 pb-3 pt-2 text-sm leading-snug text-ink-muted md:pb-4 md:pt-3">
            <svg aria-hidden viewBox="0 0 34 16" className="h-4 w-[2.125rem] shrink-0 text-lavender-ink" fill="none" stroke="currentColor" strokeWidth="1.25">
              <circle cx="6" cy="8" r="4.5" fill="currentColor" fillOpacity=".2" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 8h8m-3-3 3 3-3 3" />
              <circle cx="28" cy="8" r="4.5" />
            </svg>
            Drag one of your moments onto a matching photo to connect.
          </p>
          <ul className="explore-panel-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-1" aria-label="Moments you can contribute">
            {items.map(({ moment, criteria, shared, targets }) => {
              const title = moment.caption.trim() || moment.place
              const tags = formatInterests([...new Set([...criteria, ...shared])], 3)
              const dragging = ghost?.id === moment.id
              const active = selected === moment.id || dragging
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
                    className={`group flex w-full cursor-grab select-none items-center gap-3 rounded-2xl border px-2.5 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-lavender active:cursor-grabbing ${active ? 'border-lavender bg-lavender-soft' : 'border-line bg-surface hover:border-lavender/55 hover:bg-[#faf9fe]'}`}
                  >
                    <span className="sr-only">Your moment at {moment.place}: </span>
                    <span data-drag-photo className={`w-[4.25rem] shrink-0 rounded-full touch-none ${dragging ? 'outline outline-dashed outline-lavender/60 -outline-offset-1' : ''}`}>
                      <Photo photo={moment.photo} alt="" width={68} ratio={1} className={`rounded-full ${dragging ? 'opacity-0' : ''}`} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 break-words text-sm font-semibold leading-snug" title={title}>{title}</span>
                      <span className="mt-0.5 block truncate text-xs text-ink-muted" title={tags}>{tags}</span>
                      <span className="mt-1 flex items-center gap-1 text-xs font-medium text-lavender-ink" title="Includes matches in collapsed clusters">
                        <Link2 size={13} className="shrink-0" aria-hidden />
                        <span>{targets.length} matching {targets.length === 1 ? 'moment' : 'moments'}<span className="sr-only"> in this constellation</span></span>
                      </span>
                    </span>
                    <span data-drag-grip className="flex h-11 w-6 shrink-0 touch-none items-center justify-center rounded-lg text-ink-muted group-hover:text-lavender-ink" aria-hidden>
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
              <line x1={ghost.x + 24} y1={ghost.y - 50} x2={ghost.target.x + ghost.target.width / 2} y2={ghost.target.y + ghost.target.height / 2} stroke="#d3c5ff" strokeWidth={3} strokeDasharray="5 4" strokeLinecap="round" />
            </svg>
          )}
          <div className="absolute w-[4.25rem] -translate-x-1/2 -translate-y-full rounded-full border-[3px] border-[#bfc6ff] shadow-[0_4px_14px_#16182d99]" style={{ left: ghost.x + 24, top: ghost.y - 16 }}>
            <Photo photo={photo} alt="" width={68} ratio={1} className="rounded-full" eager />
          </div>
        </div>, document.body,
      )}
    </section>
  )
}
