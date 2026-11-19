import { ArrowRight, ChevronDown, X } from 'lucide-react'
import { useEffect, useReducer, useState } from 'react'
import { Link } from 'react-router'
import { journey, JOURNEY_STEPS, type Journey, type JourneyStep } from '../lib/journey'
import { readFlag, writeFlag } from '../lib/seen'
import { useDb, useMe } from '../lib/store'

interface JourneyGuideProps {
  /** True while an interest is selected on Explore: picking one is the first step. */
  pickedInterest?: boolean
  /** Opens the interest browser, offered on the first step. */
  onPickInterest?: () => void
  /** Only appear while one of these steps is next (e.g. inside a shared space). */
  only?: readonly JourneyStep[]
  /** Inside a shared space: point the chat and plan steps here rather than at the latest space. */
  spaceId?: string
  /** The step whose screen is already open, so its "Open…" button would go nowhere. */
  here?: JourneyStep
  /** Start folded into a small pill (on the map, where the canvas needs the room); tap to open. */
  compact?: boolean
}

const pickedKey = (id: string) => `moment.journey.interest.${id}`
const dismissedKey = (id: string) => `moment.journey-dismissed.${id}`

interface StepCopy { title: string; body: string; action?: { label: string; to?: string; onClick?: () => void } }

function copyFor(state: Journey, onPickInterest?: () => void): StepCopy | null {
  switch (state.next) {
    case 'interest':
      return {
        title: 'Pick an interest',
        body: 'Choose a topic to see what people have posted about it.',
        action: onPickInterest ? { label: 'Browse', onClick: onPickInterest } : undefined,
      }
    case 'connect':
      return { title: 'Open a moment you like', body: 'Tap Connect to introduce yourself through one of your posts with a shared interest.' }
    case 'hello':
      return state.spaceId
        ? { title: 'Say hi', body: 'You’re connected. Start the conversation.', action: { label: 'Open chat', to: `/space/${state.spaceId}?tab=chat` } }
        : { title: 'Wait for a reply', body: 'Request sent. Once they accept, you’ll chat in a shared space.', action: { label: 'Requests', to: '/connections' } }
    case 'plan':
      return state.spaceId
        ? { title: 'Make a plan', body: 'Add stops together, then propose it.', action: { label: 'Open plan', to: `/space/${state.spaceId}?tab=plan` } }
        : null
    default:
      return null
  }
}

/**
 * The getting-started checklist: one compact line naming the next step, with dots for progress.
 * It reads progress from the data, so it advances on its own and disappears once a plan exists.
 */
export function JourneyGuide({ pickedInterest = false, onPickInterest, only, spaceId, here, compact = false }: JourneyGuideProps) {
  const db = useDb()
  const me = useMe()
  const [, refresh] = useReducer((count: number) => count + 1, 0)
  const [unfolded, setUnfolded] = useState(false)

  // Remember the first step once done: picking an interest leaves nothing in the shared data.
  useEffect(() => {
    if (pickedInterest && !readFlag(pickedKey(me.id))) {
      writeFlag(pickedKey(me.id))
      refresh()
    }
  }, [pickedInterest, me.id])

  if (readFlag(dismissedKey(me.id))) return null
  const found = journey(db, me.id, { pickedInterest: pickedInterest || readFlag(pickedKey(me.id)) })
  const state = spaceId ? { ...found, spaceId } : found
  if (!state.next || (only && !only.includes(state.next))) return null
  const stepCopy = copyFor(state, onPickInterest)
  if (!stepCopy) return null
  const copy = here === state.next ? { ...stepCopy, action: undefined } : stepCopy

  const dismiss = () => {
    writeFlag(dismissedKey(me.id))
    refresh()
  }
  const actionClass = 'inline-flex items-center gap-0.5 font-semibold text-lavender-ink underline-offset-2 hover:underline'
  const actionEl = copy.action?.to ? (
    <Link to={copy.action.to} className={actionClass}>
      {copy.action.label} <ArrowRight size={14} aria-hidden />
    </Link>
  ) : copy.action?.onClick ? (
    <button type="button" onClick={copy.action.onClick} className={actionClass}>
      {copy.action.label} <ArrowRight size={14} aria-hidden />
    </button>
  ) : null

  const dots = (
    <span className="flex shrink-0 gap-1" aria-hidden>
      {JOURNEY_STEPS.map((step) => (
        <span key={step} className={`size-2 rounded-full ${state.done[step] ? 'bg-lavender-ink' : step === state.next ? 'bg-ink' : 'bg-line'}`} />
      ))}
    </span>
  )

  if (compact && !unfolded) {
    return (
      <section aria-label="Getting started">
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setUnfolded(true)}
          className="inline-flex min-h-9 items-center gap-2 rounded-full bg-surface px-3 text-sm font-semibold text-ink hover:bg-canvas"
        >
          {dots}
          <span>
            Getting started <span className="text-ink-muted">{state.step}/{state.total}</span>
          </span>
          <ChevronDown size={16} aria-hidden />
        </button>
      </section>
    )
  }

  return (
    <section aria-label="Getting started" className="flex items-center gap-2 rounded-xl bg-surface py-1 pr-1 pl-3 text-sm md:items-start md:py-2">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2">
          {dots}
          <span className="min-w-0 font-semibold text-ink">
            <span className="text-ink-muted">
              <span className="md:hidden" aria-hidden>{state.step}/{state.total}</span>
              <span className="sr-only md:not-sr-only">Step {state.step} of {state.total}</span> ·{' '}
            </span>
            {copy.title}
          </span>
          {state.next !== 'interest' && copy.action && <span className="md:hidden">{actionEl}</span>}
        </p>
        <p className={`mt-0.5 text-ink-muted ${state.next === 'interest' || state.next === 'connect' ? '' : 'hidden md:block'}`}>
          {copy.body} {actionEl}
        </p>
      </div>
      <button type="button" aria-label="Dismiss getting started guide" className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-canvas" onClick={dismiss}>
        <X size={18} aria-hidden />
      </button>
    </section>
  )
}
