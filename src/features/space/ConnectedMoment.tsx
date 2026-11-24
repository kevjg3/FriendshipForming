import { MessageCircle } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Fragment, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import type { Db, Id, Moment, Space } from '../../data/types'
import { formatInterests } from '../../lib/interests'
import { EASE } from '../../lib/motion'
import { photoUrl } from '../../lib/photo'
import { getMoment, getProfile } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'

/** Router state that asks the space to play the moment, set right after a connection is accepted. */
export interface ConnectedState {
  connected: Id
}

/*
 * Choreography, in seconds. The line lights up from your moment to theirs, then the two photos slide
 * together into a pair, then the words and buttons arrive. Tune the feel here.
 */
const TIMING = {
  arrive: 0.25, // the sky fades in and the photos settle
  ignite: 0.45, // the starlight line draws from yours to theirs
  join: 0.4, // the photos slide together and square off into a pair
  words: 0.3, // the headline and buttons fade up (all in by ~1.4s)
}

interface Pair {
  name: string
  mine: Moment
  theirs: Moment
  shared: string
  /** The note that came with their request, when they asked you. */
  note: string | null
}

function pairFor(db: Db, connectionId: Id, spaceId: Id, meId: Id): Pair | null {
  const connection = db.connections.find((item) => item.id === connectionId && item.spaceId === spaceId && item.status === 'accepted')
  if (!connection) return null
  const iSent = connection.fromUserId === meId
  const mine = getMoment(db, iSent ? connection.fromMomentId : connection.toMomentId)
  const theirs = getMoment(db, iSent ? connection.toMomentId : connection.fromMomentId)
  const other = getProfile(db, iSent ? connection.toUserId : connection.fromUserId)
  if (!mine || !theirs || !other) return null
  const note = !iSent && connection.note.trim() ? connection.note.trim() : null
  return { name: other.name, mine, theirs, shared: formatInterests(connection.sharedInterestIds, 2), note }
}

interface ConnectedMomentProps {
  space: Space
  /** Close and start the conversation. */
  onSayHi: () => void
}

/**
 * The payoff of connecting, played once on arriving in the new shared space: the waiting line between
 * your two moments lights up, the photos come together as a pair, and the next step is to say hi.
 */
export function ConnectedMoment({ space, onSayHi }: ConnectedMomentProps) {
  const db = useDb()
  const me = useMe()
  const location = useLocation()
  const navigate = useNavigate()
  const still = useReducedMotion() ?? false
  const connectionId = (location.state as Partial<ConnectedState> | null)?.connected
  // Captured once: the router state is cleared straight away so a refresh or Back does not replay it.
  const [pair] = useState(() => (connectionId ? pairFor(db, connectionId, space.id, me.id) : null))
  const [open, setOpen] = useState(pair !== null)
  // A tap during the animation jumps to the end; once everything is in, a tap outside closes.
  const [skipped, setSkipped] = useState(false)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (!open || settled) return
    const timer = window.setTimeout(() => setSettled(true), (TIMING.arrive + TIMING.ignite + TIMING.join + TIMING.words) * 1000)
    return () => window.clearTimeout(timer)
  }, [open, settled])

  useEffect(() => {
    if (connectionId) navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
    // Run once on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!pair) return null

  const ignite = TIMING.arrive
  const join = ignite + TIMING.ignite
  const words = join + TIMING.join
  // With reduced motion (or once skipped) everything is simply in its final place.
  const instant = still || skipped
  const at = (delay: number, duration: number) => (instant ? { duration: 0 } : { delay, duration, ease: EASE })
  const close = () => setOpen(false)

  // Rendered on <body>: the page underneath fades in with a small rise when it opens, and a moving
  // ancestor would pin this full-screen overlay inside the page instead of the window.
  return createPortal(
    <AnimatePresence
      onExitComplete={() => {
        // Focus was on a button that no longer exists: hand it to the page, unless "Say hi" already moved it.
        if (document.activeElement === document.body) document.getElementById('main')?.focus({ preventScroll: true })
      }}
    >
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="connected-title"
          aria-describedby="connected-reason"
          className="sky fixed inset-0 z-[55] flex flex-col items-center justify-center px-6 pt-safe pb-safe text-center [--w:7.5rem] md:[--w:10rem]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: at(0, TIMING.arrive) }}
          exit={{ opacity: 0, transition: { duration: still ? 0 : 0.3 } }}
          onClick={(event) => {
            if (!settled && !instant) {
              setSkipped(true)
              setSettled(true)
            } else if (event.target === event.currentTarget) close()
          }}
        >
          {/* Re-mounted when skipped, so every part starts from its final state. */}
          <Fragment key={skipped ? 'skipped' : 'playing'}>
          {/* The two moments, apart at first with the waiting line between them. */}
          <div className="relative h-[var(--w)] w-full max-w-lg" aria-hidden>
            <motion.span
              className="absolute top-1/2 left-1/2 h-[3px] w-[calc(var(--w)*1.8)] -translate-x-1/2 -translate-y-1/2 bg-[repeating-linear-gradient(90deg,var(--color-lavender)_0_9px,transparent_9px_17px)]"
              initial={{ opacity: instant ? 0 : 1 }}
              animate={{ opacity: 0 }}
              transition={at(join, TIMING.join * 0.5)}
            />
            <motion.span
              className="absolute top-1/2 left-1/2 h-1 w-[calc(var(--w)*1.8)] origin-left -translate-y-1/2 rounded-full bg-star shadow-[0_0_14px_var(--color-star)]"
              style={{ x: '-50%' }}
              initial={{ scaleX: instant ? 1 : 0, opacity: 1 }}
              animate={{ scaleX: 1, opacity: instant ? 0 : [1, 1, 0] }}
              transition={instant ? { duration: 0 } : { scaleX: at(ignite, TIMING.ignite), opacity: { delay: join, duration: TIMING.join, times: [0, 0.6, 1] } }}
            />
            <motion.span
              className="absolute top-1/2 left-1/2 size-[calc(var(--w)*1.4)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,var(--color-star)_0%,transparent_65%)]"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: instant ? 0.35 : [0, 0.9, 0.35], scale: 1 }}
              transition={instant ? { duration: 0 } : { delay: join + TIMING.join * 0.6, duration: 0.7, ease: EASE }}
            />
            {(['mine', 'theirs'] as const).map((side) => {
              const moment = pair[side]
              const sign = side === 'mine' ? -1 : 1
              return (
                <motion.img
                  key={side}
                  src={photoUrl(moment.photo, 320, 320)}
                  alt=""
                  draggable={false}
                  className="absolute top-0 left-1/2 -ml-[calc(var(--w)/2)] size-[var(--w)] border-[3px] border-white object-cover shadow-lift"
                  initial={{ x: `${sign * 90}%`, borderRadius: '50%', scale: instant ? 1 : 0.85, opacity: instant ? 1 : 0 }}
                  animate={{ x: `${sign * 53}%`, borderRadius: '22%', scale: 1, opacity: 1 }}
                  transition={
                    instant
                      ? { duration: 0 }
                      : { x: at(join, TIMING.join), borderRadius: at(join, TIMING.join), scale: at(0, TIMING.arrive), opacity: at(0, TIMING.arrive) }
                  }
                />
              )
            })}
          </div>

          <motion.div className="mt-10 max-w-md" initial={{ opacity: 0, y: instant ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={at(words, TIMING.words)}>
            <h2 id="connected-title" className="font-display text-4xl leading-tight md:text-5xl">
              You and {pair.name} are connected
            </h2>
            <p id="connected-reason" className="mt-3 text-lg text-ink-muted">
              You both like {pair.shared}. This space is just for the two of you.
            </p>
            {pair.note && (
              <figure className="mx-auto mt-5 max-w-sm rounded-card border border-line/60 bg-surface/60 px-4 py-3 text-left">
                <blockquote className="line-clamp-3">“{pair.note}”</blockquote>
                <figcaption className="mt-1 text-sm text-ink-muted">{pair.name}, with their request</figcaption>
              </figure>
            )}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button
                variant="star"
                icon={MessageCircle}
                autoFocus
                onClick={() => {
                  close()
                  onSayHi()
                }}
              >
                Say hi to {pair.name}
              </Button>
              <Button variant="secondary" onClick={close}>
                Look around
              </Button>
            </div>
          </motion.div>
          </Fragment>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
