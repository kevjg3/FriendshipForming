import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  body: string
  action?: ReactNode
}

export function EmptyState({ icon: Icon, title, body, action }: EmptyStateProps) {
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
