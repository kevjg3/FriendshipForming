import { Check, ChevronDown, Link2, X } from 'lucide-react'
import { useState } from 'react'
import { Label, Section } from './Section'

const BASE_BUTTON =
  'inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold transition disabled:cursor-not-allowed disabled:opacity-45'

const VARIANTS = {
  primary: 'bg-lavender text-ink hover:brightness-95 active:brightness-90',
  secondary: 'border border-ink/20 bg-surface text-ink hover:bg-canvas active:bg-line',
  ghost: 'text-lavender-ink hover:bg-lavender-soft active:bg-lavender/40',
} as const

type Variant = keyof typeof VARIANTS

/* Forced visual states so every state is visible without interacting */
const FORCED_STATE: Record<Variant, Record<string, string>> = {
  primary: { Hover: 'brightness-95', Pressed: 'brightness-90', Focus: 'outline-2 outline-offset-2 outline-lavender-ink' },
  secondary: { Hover: 'bg-canvas', Pressed: 'bg-line', Focus: 'outline-2 outline-offset-2 outline-lavender-ink' },
  ghost: { Hover: 'bg-lavender-soft', Pressed: 'bg-lavender/40', Focus: 'outline-2 outline-offset-2 outline-lavender-ink' },
}

const STATES = ['Default', 'Hover', 'Pressed', 'Focus', 'Disabled'] as const

export function ButtonSection() {
  return (
    <Section id="buttons" title="Buttons & states" note="Each row is one variant shown in every state. The last column is live — hover, click and Tab to it.">
      <div className="space-y-6 overflow-x-auto">
        {(Object.keys(VARIANTS) as Variant[]).map((variant) => (
          <div key={variant}>
            <p className="mb-2 font-semibold capitalize">{variant}</p>
            <div className="flex flex-wrap items-center gap-3">
              {STATES.map((state) => (
                <div key={state} className="flex flex-col items-start">
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={state === 'Disabled'}
                    className={`${BASE_BUTTON} ${VARIANTS[variant]} ${FORCED_STATE[variant][state] ?? ''}`}
                  >
                    <Link2 size={18} aria-hidden /> Connect moment
                  </button>
                  <Label>{state}</Label>
                </div>
              ))}
              <div className="flex flex-col items-start">
                <button type="button" className={`${BASE_BUTTON} ${VARIANTS[variant]}`}>
                  <Link2 size={18} aria-hidden /> Try me
                </button>
                <Label>Live</Label>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

const INTERESTS = [
  { name: 'Books', ring: 'border-books text-books' },
  { name: 'Coffee', ring: 'border-coffee text-coffee' },
  { name: 'Food', ring: 'border-food text-food' },
  { name: 'Music', ring: 'border-music text-music' },
  { name: 'Art', ring: 'border-art text-art' },
]

const VIEWS = ['Constellation', 'Feed', 'Stream'] as const

export function ChipToggleSection() {
  const [selected, setSelected] = useState<string[]>(['Books'])
  const [view, setView] = useState<(typeof VIEWS)[number]>('Constellation')

  const toggle = (name: string) =>
    setSelected((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]))

  return (
    <Section id="chips" title="Interest chips & view toggle">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Interest filters">
        {INTERESTS.map(({ name, ring }) => {
          const isOn = selected.includes(name)
          return (
            <button
              key={name}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggle(name)}
              className={`rounded-full border-2 px-4 py-1.5 text-sm font-semibold ${ring} ${isOn ? 'bg-current/10' : 'bg-surface'}`}
            >
              {isOn && <Check size={14} className="mr-1 inline" aria-hidden />}
              {name}
            </button>
          )
        })}
      </div>
      <Label>Selected chips get a check mark and tint, so state doesn&apos;t rely on color alone.</Label>

      <div className="mt-6 inline-flex rounded-full border border-line bg-surface p-1" role="tablist" aria-label="Explore view">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${view === v ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'}`}
          >
            {v}
          </button>
        ))}
      </div>
      <Label>Segmented toggle · selected: {view}</Label>
    </Section>
  )
}

const TIMES = ['1:30 PM', '1:45 PM', '2:00 PM', '2:15 PM', '2:30 PM', '3:00 PM']
const DURATIONS = ['30 min', '45 min', '1 hr', '1.5 hr', '2 hr']

interface PillSelectProps {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}

/* Native select so keyboard + screen readers work; chevron sits right beside the value. */
function PillSelect({ label, value, options, onChange }: PillSelectProps) {
  return (
    <label className="relative inline-flex items-center rounded-full border border-line bg-surface hover:border-ink/30">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-transparent py-1.5 pr-7 pl-3 text-base font-medium tabular-nums"
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-2.5" aria-hidden />
    </label>
  )
}

export function TimeControlSection() {
  const [time, setTime] = useState('2:00 PM')
  const [duration, setDuration] = useState('1 hr')
  return (
    <Section id="time" title="Plan time controls" note="Dropdown arrow sits directly beside each value.">
      <div className="flex flex-wrap items-center gap-2">
        <PillSelect label="Start time" value={time} options={TIMES} onChange={setTime} />
        <PillSelect label="Duration" value={duration} options={DURATIONS} onChange={setDuration} />
      </div>
    </Section>
  )
}

export function ToastSection() {
  return (
    <Section id="toasts" title="Toasts">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div role="status" className="flex items-center gap-3 rounded-card bg-sage-soft px-4 py-3 text-sage-ink shadow-soft">
          <Check size={18} aria-hidden />
          <span className="font-medium">Connection accepted</span>
        </div>
        <div role="alert" className="flex items-center gap-3 rounded-card bg-danger-soft px-4 py-3 text-danger shadow-soft">
          <X size={18} aria-hidden />
          <span className="font-medium">Couldn&apos;t send. Try again</span>
          <button type="button" className="ml-2 font-semibold underline">Retry</button>
        </div>
      </div>
    </Section>
  )
}
