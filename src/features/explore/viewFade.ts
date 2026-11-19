/**
 * How Explore's views hand over to each other: the old one fades out quickly, the new one fades
 * in with a small rise. Under reduced motion the app-wide MotionConfig drops the rise and keeps the fade.
 */
export const FADE = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.18, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
} as const
