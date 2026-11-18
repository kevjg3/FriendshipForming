import type { Plan, PlanStop } from '../data/types'

const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')

/** One event per stop; times follow the same device-local dates shown by the plan editor. */
export function calendarText(plan: Plan, stops: PlanStop[], now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moment//Shared plans//EN', 'CALSCALE:GREGORIAN']
  for (const stop of stops) {
    const start = new Date(`${plan.date}T${stop.time}:00`)
    if (Number.isNaN(start.getTime())) continue
    const end = new Date(start.getTime() + stop.durationMin * 60_000)
    lines.push('BEGIN:VEVENT', `UID:${escape(`${plan.id}-${stop.id}`)}@moment`, `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${escape(stop.title)}`,
      `LOCATION:${escape(stop.place)}`, `DESCRIPTION:${escape(plan.title)}`, 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  // RFC 5545 folds lines at 75 octets, including multibyte characters.
  return lines.map((line) => {
    let result = '', width = 0
    for (const char of line) {
      const bytes = new TextEncoder().encode(char).length
      if (width + bytes > 75) { result += '\r\n '; width = 1 }
      result += char; width += bytes
    }
    return result
  }).join('\r\n') + '\r\n'
}

export function downloadCalendar(plan: Plan, stops: PlanStop[]): void {
  const url = URL.createObjectURL(new Blob([calendarText(plan, stops)], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url; link.download = `${plan.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 60) || 'moment-plan'}.ics`
  document.body.appendChild(link); link.click(); link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
