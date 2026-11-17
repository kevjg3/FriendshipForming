import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  body: string
  action?: ReactNode
  /** Laid out to sit inside a card docked over a map (no box of its own), so it never covers the map's content. */
  docked?: boolean
}

export function EmptyState({ icon: Icon, title, body, action, docked = false }: EmptyStateProps) {
  if (docked) {
    return (
      <div className="flex gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-lavender-ink">
          <Icon size={20} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-display text-xl">{title}</p>
          <p className="mt-1 text-ink-muted">{body}</p>
          {action && <div className="mt-3">{action}</div>}
        </div>
      </div>
    )
  }
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 rounded-card border-2 border-dashed border-line px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-lavender-soft text-lavender-ink">
        <Icon size={22} aria-hidden />
      </span>
      <p className="font-display text-xl">{title}</p>
      <p className="text-ink-muted">{body}</p>
      {action}
    </div>
  )
}
