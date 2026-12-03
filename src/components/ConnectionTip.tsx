import { Lightbulb } from 'lucide-react'
import { Link } from 'react-router'

export function ConnectionTip({ hint, action }: { hint: string; action?: { label: string; to: string } }) {
  return (
    <div role="note" className="rounded-xl bg-lavender-soft px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-lavender-ink">
        <Lightbulb size={15} aria-hidden="true" />
        Tip from Moment
      </p>
      <p className="mt-1 text-sm text-ink">{hint}</p>
      {action && (
        <Link to={action.to} className="mt-1.5 inline-flex min-h-9 items-center text-sm font-semibold text-lavender-ink underline-offset-2 hover:underline">
          {action.label}
        </Link>
      )}
    </div>
  )
}
