import { CalendarCheck, Compass, Link2, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from './ui/Button'
import { Sheet } from './ui/Sheet'

interface Step {
  icon: LucideIcon
  title: string
  body: string
}

/* The whole app in three moves, in the order people make them. */
const STEPS: readonly Step[] = [
  {
    icon: Compass,
    title: 'Find a moment',
    body: 'Moments are photos people post of places they love. Your Feed starts with the interests you picked. Map shows how interests overlap.',
  },
  {
    icon: Link2,
    title: 'Connect yours to theirs',
    body: 'See one you like? Pair it with one of your own moments that shares an interest. That pair is your hello.',
  },
  {
    icon: CalendarCheck,
    title: 'Plan together',
    body: 'Once they accept, you share a space to chat and build a plan, stop by stop.',
  },
]

interface WelcomeSheetProps {
  open: boolean
  onClose: () => void
}

/** A short intro to how Moment works: shown once on someone's first visit, and again from Profile. */
export function WelcomeSheet({ open, onClose }: WelcomeSheetProps) {
  const [index, setIndex] = useState(0)
  const step = STEPS[index]
  const last = index === STEPS.length - 1
  const close = () => {
    onClose()
    setIndex(0)
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title="How Moment works"
      desktop="center"
      footer={
        <div className="flex items-center gap-2">
          {!last && (
            <Button variant="ghost" onClick={close}>
              Skip
            </Button>
          )}
          <Button className="ml-auto" onClick={last ? close : () => setIndex(index + 1)}>
            {last ? 'Start exploring' : 'Next'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center py-2 text-center" aria-live="polite">
        <span className="flex size-16 items-center justify-center rounded-full bg-lavender-soft text-lavender-ink">
          <step.icon size={30} aria-hidden />
        </span>
        <p className="mt-4 text-sm font-semibold text-ink-muted">
          Step {index + 1} of {STEPS.length}
        </p>
        <h3 className="mt-1 font-display text-2xl">{step.title}</h3>
        <p className="mt-2 max-w-sm text-ink-muted">{step.body}</p>
        <div className="mt-5 flex gap-1.5" aria-hidden>
          {STEPS.map((item, dot) => (
            <span key={item.title} className={`h-2 rounded-full transition-colors ${dot === index ? 'w-6 bg-ink' : 'w-2 bg-line'}`} />
          ))}
        </div>
      </div>
    </Sheet>
  )
}
