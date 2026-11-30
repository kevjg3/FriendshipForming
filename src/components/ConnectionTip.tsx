import { Lightbulb } from 'lucide-react'

export function ConnectionTip({ hint }: { hint: string }) {
  return (
    <div role="note" className="rounded-xl bg-lavender-soft px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-lavender-ink">
        <Lightbulb size={15} aria-hidden="true" />
        Tip from Moment
      </p>
      <p className="mt-1 text-sm text-ink">{hint}</p>
    </div>
  )
}
