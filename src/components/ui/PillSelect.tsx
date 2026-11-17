import { ChevronDown } from 'lucide-react'

interface PillSelectProps<T extends string | number> {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
  disabled?: boolean
}

/**
 * A native select styled as a pill, with the arrow directly beside the value. Native so the phone's
 * own picker, the keyboard and screen readers all work without extra code.
 */
export function PillSelect<T extends string | number>({ label, value, options, onChange, disabled = false }: PillSelectProps<T>) {
  const numeric = typeof value === 'number'
  return (
    <label className={`relative inline-flex min-h-10 items-center rounded-full border border-line bg-surface ${disabled ? 'opacity-60' : 'hover:border-ink/30'}`}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange((numeric ? Number(event.target.value) : event.target.value) as T)}
        className="appearance-none rounded-full bg-transparent py-1.5 pr-8 pl-3.5 font-medium tabular-nums"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-2.5" aria-hidden />
    </label>
  )
}
