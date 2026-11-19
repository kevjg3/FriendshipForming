import { motion } from 'motion/react'
import { useCallback, useEffect, useRef } from 'react'
import { Button } from '../../components/ui/Button'

interface MapCoachProps {
  onDismiss: () => void
  /** Told how tall the tip is (0 once gone), so the map can keep the interests clear of it. */
  onHeight: (height: number) => void
}

/** Gap kept between the tip and the map under it. */
const GAP = 12

/**
 * Shown the first time someone opens the map: a small picture of one circle sliding onto another,
 * because combining interests by dragging is the one move nobody guesses. Reduced motion keeps the
 * picture still (the app-wide MotionConfig turns the slide off).
 */
export function MapCoach({ onDismiss, onHeight }: MapCoachProps) {
  const observer = useRef<ResizeObserver | null>(null)
  const measure = useCallback(
    (element: HTMLElement | null) => {
      observer.current?.disconnect()
      observer.current = null
      if (!element) return
      observer.current = new ResizeObserver(() => onHeight(Math.ceil(element.offsetHeight) + GAP))
      observer.current.observe(element)
    },
    [onHeight],
  )
  useEffect(
    () => () => {
      observer.current?.disconnect()
      onHeight(0)
    },
    [onHeight],
  )

  return (
    <section
      ref={measure}
      role="region"
      aria-label="How the map works"
      className="paper absolute top-3 right-16 left-3 z-20 flex max-w-sm items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-lift"
    >
      <svg viewBox="0 0 72 40" className="h-10 w-[72px] shrink-0" aria-hidden>
        <circle cx="52" cy="20" r="15" fill="none" stroke="var(--color-lavender)" strokeWidth="3" />
        <motion.circle
          cx="20"
          cy="20"
          r="11"
          fill="var(--color-star)"
          animate={{ x: [0, 0, 30, 30, 0] }}
          transition={{ duration: 2.4, times: [0, 0.2, 0.55, 0.85, 1], repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">Drag one interest onto another</p>
        <p className="text-sm text-ink-muted">to see moments that share both. Tap one to go in.</p>
      </div>
      <Button size="sm" variant="secondary" className="shrink-0" onClick={onDismiss}>
        Got it
      </Button>
    </section>
  )
}
