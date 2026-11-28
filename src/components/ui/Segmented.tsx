import type { LucideIcon } from 'lucide-react'

interface Option<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
  badge?: number
}

interface SegmentedProps<T extends string> {
  value: T
  options: ReadonlyArray<Option<T>>
  onChange: (value: T) => void
  /** Names the group for screen readers. */
  label: string
  size?: 'md' | 'sm'
  full?: boolean
}

export function Segmented<T extends string>({ value, options, onChange, label, size = 'md', full = false }: SegmentedProps<T>) {
  const itemSize = size === 'md' ? 'min-h-10 px-4 text-sm' : 'min-h-9 px-3 text-sm'
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`inline-flex rounded-full border border-line bg-surface p-1 ${full ? 'w-full' : ''}`}
      onKeyDown={(event) => {
        // Arrow keys move between options, as in any tab list; only the selected option is a Tab stop.
        const current = options.findIndex((option) => option.value === value)
        const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
        const target = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : step ? (current + step + options.length) % options.length : -1
        if (target < 0) return
        event.preventDefault()
        onChange(options[target].value)
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')
        buttons[target]?.focus()
      }}
    >
      {options.map((option) => {
        const selected = option.value === value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition ${itemSize} ${full ? 'flex-1' : ''} ${selected ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'}`}
          >
            {Icon && <Icon size={16} strokeWidth={2} aria-hidden />}
            {option.label}
            {option.badge ? (
              <span className={`rounded-full px-1.5 text-[13px] ${selected ? 'bg-canvas/20' : 'bg-lavender-soft text-lavender-ink'}`}>{option.badge}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
