import { Users } from 'lucide-react'
import { formatInterests, sharedInterests } from '../lib/interests'

interface SharedLineProps {
  mine: readonly string[]
  theirs: readonly string[]
  prefix?: string
  className?: string
}

/** "You share Indie bookstores": the human reason two people or moments belong together. */
export function SharedLine({ mine, theirs, prefix = 'You share', className = '' }: SharedLineProps) {
  const shared = sharedInterests(mine, theirs)
  if (shared.length === 0) return null
  return (
    <p className={`flex items-start gap-1.5 text-sm font-medium text-lavender-ink ${className}`}>
      <Users size={16} className="mt-0.5 shrink-0" aria-hidden />
      <span>
        {prefix} {formatInterests(shared, 3)}
      </span>
    </p>
  )
}
