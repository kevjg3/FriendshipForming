import type { ReactNode } from 'react'

interface CanvasHintProps {
  children: ReactNode
  /** Announce changes to screen readers (for hints that follow a drag). */
  live?: boolean
}

/** One line of guidance floating at the bottom of a map, quiet enough to sit on the sky. */
export function CanvasHint({ children, live = false }: CanvasHintProps) {
  return (
    <p
      className="pointer-events-none absolute inset-x-3 bottom-4 z-10 mx-auto w-fit max-w-full rounded-full border border-line/60 bg-surface/85 px-4 py-2 text-center text-sm font-medium text-ink shadow-soft backdrop-blur-sm"
      aria-live={live ? 'polite' : undefined}
    >
      {children}
    </p>
  )
}
