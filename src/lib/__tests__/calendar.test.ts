import { expect, it } from 'vitest'
import { calendarText, easternToUtc, googleCalendarUrl } from '../calendar'

it('exports escaped events with next-day ends, stable identities and folded UTF-8 lines', () => {
  const result = calendarText({ id: 'p', spaceId: 's', title: 'Books, coffee; friends', date: '2026-11-21', status: 'proposed', proposedBy: 'maya', rsvps: {} }, [
    { id: 'stop', planId: 'p', momentId: null, title: 'Read\nand chat ' + 'é'.repeat(50), place: 'Books, Inc.; upstairs', time: '23:00', durationMin: 120 },
  ], new Date('2026-11-17T12:00:00Z'))
  expect(result).toContain('UID:p-stop@moment')
  expect(result).toContain('Read\\nand chat')
  expect(result).toContain('LOCATION:Books\\, Inc.\\; upstairs')
  expect(result).toContain('DESCRIPTION:Books\\, coffee\\; friends')
  expect(result.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
  const start = result.match(/DTSTART:(\d+T\d+Z)/)![1]
  const end = result.match(/DTEND:(\d+T\d+Z)/)![1]
  const parse = (value: string) => Date.parse(value.replace(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/, '$1-$2-$3T$4:$5:$6Z'))
  expect(parse(end) - parse(start)).toBe(2 * 60 * 60_000)
})

const plan = { id: 'p', spaceId: 's', title: 'Saturday books', date: '2026-11-21', status: 'proposed' as const, proposedBy: 'maya', rsvps: {} }
const stop = (id: string, time: string, durationMin: number, title = id, place = `${id} place`) => ({ id, planId: 'p', momentId: null, title, place, time, durationMin })

it('reads plan times as Eastern time, across standard and daylight time', () => {
  expect(easternToUtc('2026-11-21', '19:00')?.toISOString()).toBe('2026-11-22T00:00:00.000Z')
  expect(easternToUtc('2026-07-04', '19:00')?.toISOString()).toBe('2026-07-04T23:00:00.000Z')
  expect(easternToUtc('2026-11-01', '12:00')?.toISOString()).toBe('2026-11-01T17:00:00.000Z')
  expect(easternToUtc('not-a-date', '19:00')).toBeNull()
})

it('writes Eastern times into the .ics file whatever the device time zone', () => {
  const result = calendarText(plan, [stop('a', '23:00', 60)], new Date('2026-11-17T12:00:00Z'))
  expect(result).toContain('DTSTART:20261122T040000Z')
  expect(result).toContain('DTEND:20261122T050000Z')
})

it('builds one Google Calendar event spanning every stop', () => {
  const url = new URL(googleCalendarUrl(plan, [stop('b', '21:00', 120, 'Late dessert', 'Sweet Spot'), stop('a', '19:00', 60, 'Bookstore', 'Books, Inc.')])!)
  expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render')
  expect(url.searchParams.get('action')).toBe('TEMPLATE')
  expect(url.searchParams.get('text')).toBe('Saturday books')
  expect(url.searchParams.get('dates')).toBe('20261122T000000Z/20261122T040000Z')
  expect(url.searchParams.get('ctz')).toBe('America/New_York')
  expect(url.searchParams.get('location')).toBe('Books, Inc.')
  expect(url.searchParams.get('details')).toBe('7:00 PM · Bookstore · Books, Inc.\n9:00 PM · Late dessert · Sweet Spot')
})

it('has no Google Calendar link when no stop has a usable time', () => {
  expect(googleCalendarUrl(plan, [])).toBeNull()
  expect(googleCalendarUrl({ ...plan, date: '' }, [stop('a', '19:00', 60)])).toBeNull()
})
