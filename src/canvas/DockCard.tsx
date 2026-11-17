import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'

/** Width a canvas should keep clear on a laptop while a card is docked at its left. */
export const DOCK_WIDTH = 440

interface DockCardProps {
  /** Changing the key swaps the card with a short animation. Null hides it. */
  cardKey: string | null
  onClose?: () => void
  children: ReactNode
  /** Extra space to leave under the card (for a tray docked below it). */
  lift?: number
}

/**
 * The card docked at the bottom of a canvas, like a place card on a map: tapping a node explains
 * it here and offers the next step, on a phone and a laptop alike.
 */
export function DockCard({ cardKey, onClose, children, lift = 0 }: DockCardProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center px-3 pb-3 md:justify-start md:px-5 md:pb-5" style={{ marginBottom: lift }}>
      <AnimatePresence mode="wait">
        {cardKey && (
          <motion.section
            key={cardKey}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto relative w-full max-w-[26rem] rounded-card border border-line bg-surface p-4 shadow-lift"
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
