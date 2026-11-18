import type { Plan, PlanStop } from '../data/types'
import { formatTime } from './time'

/** Every plan time is a wall-clock time in this zone, whatever the viewer's device says. */
export const PLAN_TIME_ZONE = 'America/New_York'
const GOOGLE_CALENDAR = 'https://calendar.google.com/calendar/render'

const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')

const zoneParts = new Intl.DateTimeFormat('en-US', {
  timeZone: PLAN_TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
})

/** How far the plan zone's wall clock is ahead of UTC at a given instant (negative for Eastern). */
function zoneOffsetMs(instant: number): number {
  const part = Object.fromEntries(zoneParts.formatToParts(instant).map(({ type, value }) => [type, Number(value)]))
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second) - instant
}

/** Converts a plan date (YYYY-MM-DD) and time (HH:MM) in Eastern time to the real instant. */
export function easternToUtc(date: string, time: string): Date | null {
  const wallClock = Date.parse(`${date}T${time}:00Z`)
  if (Number.isNaN(wallClock)) return null
  // Second pass corrects the offset when the first guess lands across a daylight-saving switch.
  const guess = wallClock - zoneOffsetMs(wallClock)
  return new Date(wallClock - zoneOffsetMs(guess))
}

interface TimedStop { stop: PlanStop; start: Date; end: Date }

function timedStops(plan: Plan, stops: PlanStop[]): TimedStop[] {
  return stops.flatMap((stop) => {
    const start = easternToUtc(plan.date, stop.time)
    return start ? [{ stop, start, end: new Date(start.getTime() + stop.durationMin * 60_000) }] : []
  }).sort((a, b) => a.start.getTime() - b.start.getTime())
}

/** A Google Calendar "add event" link: one event from the first stop's start to the last stop's end. */
export function googleCalendarUrl(plan: Plan, stops: PlanStop[]): string | null {
  const timed = timedStops(plan, stops)
  if (timed.length === 0) return null
  const end = Math.max(...timed.map((item) => item.end.getTime()))
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: plan.title,
    dates: `${stamp(timed[0].start)}/${stamp(new Date(end))}`,
    ctz: PLAN_TIME_ZONE,
    location: timed[0].stop.place,
    details: timed.map(({ stop }) => [formatTime(stop.time), stop.title, stop.place].filter(Boolean).join(' · ')).join('\n'),
  })
  return `${GOOGLE_CALENDAR}?${params}`
}

/** One event per stop, in Eastern time. */
export function calendarText(plan: Plan, stops: PlanStop[], now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moment//Shared plans//EN', 'CALSCALE:GREGORIAN']
  for (const { stop, start, end } of timedStops(plan, stops)) {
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
