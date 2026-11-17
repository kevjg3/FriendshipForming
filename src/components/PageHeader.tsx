import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { IconButton } from './ui/Button'

interface PageHeaderProps {
  title: string
  subtitle?: string
  /** Show a back arrow. Falls back to this path when there is no history to go back to. */
  backTo?: string
  action?: ReactNode
}

export function PageHeader({ title, subtitle, backTo, action }: PageHeaderProps) {
  const navigate = useNavigate()
  // 'default' means this page was the first one opened, so Back would leave the app.
  const location = useLocation()
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-line bg-canvas px-4 pt-safe md:px-6">
      {backTo && (
        <IconButton icon={ArrowLeft} label="Back" tone="plain" className="-ml-2" onClick={() => (location.key !== 'default' ? navigate(-1) : navigate(backTo))} />
      )}
      <div className="min-w-0 flex-1 py-3">
        <h1 className="truncate font-display text-2xl md:text-3xl">{title}</h1>
        {subtitle && <p className="truncate text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}
