/**
 * The app's one motion vocabulary. Interface changes take 100–250ms and move only opacity and
 * transform; the longer choreography is kept for the moment two people connect. The app-wide
 * MotionConfig (reducedMotion="user") drops the movement for people who ask for less, keeping fades.
 */

/** Quick to start, gentle to land. The CSS transitions in index.css use the same curve. */
export const EASE = [0.2, 0.8, 0.2, 1] as const

/**
 * A view handing over to the next. The new one fades in with a small rise, on top of the old one as
 * it fades out: they overlap rather than queue, so the next view starts on the first frame. The old
 * one stops taking taps at once.
 */
export const FADE = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.12, ease: EASE } },
  exit: { opacity: 0, pointerEvents: 'none', transition: { duration: 0.08 } },
} as const
