import { Check } from 'lucide-react'
import { interestName } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'

interface InterestChipProps {
  id: string
  selected: boolean
  onToggle: (id: string) => void
  size?: 'md' | 'sm'
  showIcon?: boolean
  disabled?: boolean
  wrap?: boolean
  /** Shown instead of the interest's own name, e.g. its full path in search results. */
  label?: string
}

/** Toggle chip. Selected chips gain a check mark and tint, so state never relies on colour alone. */
export function InterestChip({ id, selected, onToggle, size = 'md', showIcon = true, label, disabled, wrap }: InterestChipProps) {
  const style = styleFor(id)
  const Icon = style.icon
  const sizeClass = size === 'md' ? 'min-h-10 px-3.5 text-sm' : 'min-h-9 px-3 text-sm'
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={() => onToggle(id)}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 font-semibold transition disabled:opacity-50 ${sizeClass} ${wrap ? 'max-w-full text-left' : ''} ${selected ? `${style.border} ${style.text} ${style.soft}` : 'border-line bg-surface text-ink hover:border-ink/25'}`}
    >
      {selected ? <Check size={15} strokeWidth={2.5} className="shrink-0" aria-hidden /> : showIcon && <Icon size={15} strokeWidth={2.25} className={`shrink-0 ${style.text}`} aria-hidden />}
      {wrap ? <span className="min-w-0 py-1 wrap-anywhere">{label ?? interestName(id)}</span> : label ?? interestName(id)}
    </button>
  )
}

interface InterestTagProps {
  id: string
  onClick?: (id: string) => void
}

/** Small label naming an interest on a moment or profile. */
export function InterestTag({ id, onClick }: InterestTagProps) {
  const style = styleFor(id)
  const className = `inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-medium ${style.border} ${style.text} ${style.soft}`
  if (!onClick) return <span className={className}>{interestName(id)}</span>
  return (
    <button type="button" className={`${className} hover:brightness-95`} onClick={() => onClick(id)}>
      {interestName(id)}
    </button>
  )
}
