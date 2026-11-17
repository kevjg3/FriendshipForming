const MINUTE = 60_000

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function fromMinutes(total: number): string {
  const clamped = ((total % 1440) + 1440) % 1440
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`
}

export function addMinutes(time: string, minutes: number): string {
  return fromMinutes(toMinutes(time) + minutes)
}

/** "14:00" → "2:00 PM" */
export function formatTime(time: string): string {
  const total = toMinutes(time)
  const hours = Math.floor(total / 60)
  const suffix = hours >= 12 ? 'PM' : 'AM'
  return `${hours % 12 === 0 ? 12 : hours % 12}:${String(total % 60).padStart(2, '0')} ${suffix}`
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = minutes / 60
  return Number.isInteger(hours) ? `${hours} hr` : `${hours.toFixed(1)} hr`
}

const FIRST_SLOT = 8 * 60
/** Latest time a stop can start (11 PM). */
export const LAST_SLOT = 23 * 60
const SLOT_STEP = 15

export const TIME_OPTIONS: string[] = Array.from(
  { length: (LAST_SLOT - FIRST_SLOT) / SLOT_STEP + 1 },
  (_, index) => fromMinutes(FIRST_SLOT + index * SLOT_STEP),
)

export const DURATION_OPTIONS = [30, 45, 60, 90, 120, 180] as const

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** "2026-11-21" → "Sat, Nov 21" */
export function formatDate(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

/** Calendar arithmetic (not 24-hour steps), so a daylight-saving change never skips or repeats a day. */
function addDays(now: number, days: number): Date {
  const date = new Date(now)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function dateOptions(now: number, days = 21): string[] {
  return Array.from({ length: days }, (_, index) => toIsoDate(addDays(now, index)))
}

/** The coming Saturday (today if it is Saturday). */
export function nextSaturday(now: number): string {
  const SATURDAY = 6
  return toIsoDate(addDays(now, (SATURDAY - new Date(now).getDay() + 7) % 7))
}

export function timeAgo(timestamp: number, now: number): string {
  const minutes = Math.max(0, Math.round((now - timestamp) / MINUTE))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function clockTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
