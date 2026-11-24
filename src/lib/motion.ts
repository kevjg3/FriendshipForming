/**
 * The app's one motion vocabulary. Interface changes take 100–250ms and move only opacity and
 * transform; the longer choreography is kept for the moment two people connect. The app-wide
 * MotionConfig (reducedMotion="user") drops the movement for people who ask for less, keeping fades.
 */

/** Quick to start, gentle to land. The CSS transitions in index.css use the same curve. */
export const EASE = [0.2, 0.8, 0.2, 1] as const

/** A view handing over to the next: the old one fades out quickly, the new one fades in with a small rise. */
export const FADE = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.18, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
} as const
