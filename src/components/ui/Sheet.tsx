import { X } from 'lucide-react'
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useIsDesktop } from '../../lib/hooks'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Where the panel sits on a laptop. On a phone it is always a bottom sheet. */
  desktop?: 'side' | 'center'
  toolbar?: ReactNode
  footer?: ReactNode
  hideTitle?: boolean
}

const CLOSE_DISTANCE = 110
const CLOSE_VELOCITY = 600
const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

/**
 * One overlay for both devices: a swipeable bottom sheet on a phone, a side drawer or centred
 * dialog on a laptop. Escape and the scrim close it, and focus stays inside while it is open.
 */
export function Sheet({ open, onClose, title, children, desktop = 'side', toolbar, footer, hideTitle = false }: SheetProps) {
  const isDesktop = useIsDesktop()
  const reduceMotion = useReducedMotion()
  const dragControls = useDragControls()
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  // Parents often pass a fresh onClose each render; the focus effect must not restart because of that.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panelRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.offsetParent !== null)
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [open])

  const side = isDesktop && desktop === 'side'
  const hidden = reduceMotion ? { opacity: 0 } : !isDesktop ? { y: '100%' } : side ? { x: '100%' } : { opacity: 0, scale: 0.96 }
  const shown = { x: 0, y: 0, opacity: 1, scale: 1 }
  const placement = !isDesktop ? 'items-end' : side ? 'items-stretch justify-end' : 'items-center justify-center p-6'
  const shape = !isDesktop
    ? 'w-full max-h-[92dvh] rounded-t-3xl pb-safe'
    : side
      ? 'h-full w-[440px] max-w-full rounded-l-3xl'
      : 'max-h-[88dvh] w-[520px] max-w-full rounded-3xl'

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={`fixed inset-0 z-50 flex ${placement}`}>
          <motion.div
            className="absolute inset-0 bg-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={`relative flex flex-col bg-canvas shadow-lift outline-none ${shape}`}
            initial={hidden}
            animate={shown}
            exit={hidden}
            transition={{ type: 'spring', damping: 32, stiffness: 340 }}
            drag={isDesktop ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > CLOSE_DISTANCE || info.velocity.y > CLOSE_VELOCITY) onClose()
            }}
          >
            {!isDesktop && (
              <div
                className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center"
                onPointerDown={(event) => dragControls.start(event)}
                aria-hidden
              >
                <span className="h-1.5 w-11 rounded-full bg-ink/20" />
              </div>
            )}
            <header className={`flex shrink-0 items-center justify-between gap-3 px-5 ${isDesktop ? 'pt-5' : ''} pb-2`}>
              <h2 id={titleId} className={hideTitle ? 'sr-only' : 'font-display text-2xl'}>
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="ml-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-ink/5"
              >
                <X size={20} aria-hidden />
              </button>
            </header>
            {toolbar && <div className="shrink-0 px-5 pb-3">{toolbar}</div>}
            <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 ${toolbar ? 'border-t border-line/70 pt-1 [scrollbar-width:thin] [scrollbar-color:var(--color-line)_transparent]' : ''}`}>
              {children}
            </div>
            {footer && <footer className="shrink-0 border-t border-line px-5 py-3">{footer}</footer>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
