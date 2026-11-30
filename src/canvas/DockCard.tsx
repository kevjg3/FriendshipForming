import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, type ReactNode } from 'react'

/** Width a canvas should keep clear on a laptop while a card is docked at its left. */
export const DOCK_WIDTH = 440

interface DockCardProps {
  /** Changing the key swaps the card with a short animation. Null hides it. */
  cardKey: string | null
  onClose?: () => void
  children: ReactNode
  /** Extra space to leave under the card (for a tray docked below it). */
  lift?: number
  /**
   * Told the space the card takes up from the bottom of the map (0 when hidden), so the map can keep
   * exactly that much clear instead of guessing.
   */
  onHeight?: (height: number) => void
}

/** Gap between the card and the bottom edge of the map (the wrapper's pb-3). */
const DOCK_GAP = 12

/**
 * The card docked at the bottom of a canvas, like a place card on a map: tapping a node explains
 * it here and offers the next step, on a phone and a laptop alike.
 */
export function DockCard({ cardKey, onClose, children, lift = 0, onHeight }: DockCardProps) {
  const observer = useRef<ResizeObserver | null>(null)
  // A callback ref, because each new card is a new element (the old one animates out first).
  const measure = useCallback(
    (element: HTMLElement | null) => {
      observer.current?.disconnect()
      observer.current = null
      if (!element || !onHeight) return
      observer.current = new ResizeObserver(() => onHeight(Math.ceil(element.offsetHeight) + DOCK_GAP + lift))
      observer.current.observe(element)
    },
    [onHeight, lift],
  )
  useEffect(() => {
    if (!cardKey) onHeight?.(0)
  }, [cardKey, onHeight])
  useEffect(() => () => observer.current?.disconnect(), [])

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center px-3 pb-3 md:justify-start md:px-5 md:pb-5" style={{ marginBottom: lift }}>
      <AnimatePresence mode="wait">
        {cardKey && (
          <motion.section
            ref={measure}
            key={cardKey}
            tabIndex={-1}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
            className="paper pointer-events-auto relative w-full max-w-[26rem] rounded-card border border-line bg-surface p-4 shadow-lift outline-none"
          >
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="absolute top-1.5 right-1.5 inline-flex size-10 items-center justify-center rounded-full hover:bg-ink/5"
              >
                <X size={18} aria-hidden />
              </button>
            )}
            {children}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}
