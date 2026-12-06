import { Combine } from 'lucide-react'
import { Button } from '../../components/ui/Button'

export function MapCoach({ onDismiss }: { onDismiss: () => void }) {
  return (
    <section
      aria-label="How the map works"
      className="mx-3 mt-2 flex shrink-0 items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2 text-ink md:mx-auto"
    >
      <Combine size={22} className="hidden shrink-0 text-lavender-ink sm:block" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-semibold">Drag one interest onto another</span> or select a numbered line to see what they share.
      </p>
      <Button size="sm" variant="secondary" className="shrink-0" onClick={onDismiss}>Got it</Button>
    </section>
  )
}
