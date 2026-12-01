import { expect, it } from 'vitest'
import { calendarText, easternToUtc, googleCalendarEvents } from '../calendar'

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

it('exports the proposed stops individually and leaves the break free', () => {
  const events = googleCalendarEvents(plan, [
    stop('b', '21:00', 120, 'Late dessert', 'Sweet Spot'),
    stop('a', '19:00', 60, 'Bookstore', 'Books, Inc.'),
  ]).map(event => new URL(event.url))
  expect(events.map(url => url.searchParams.get('dates'))).toEqual([
    '20261122T000000Z/20261122T010000Z',
    '20261122T020000Z/20261122T040000Z',
  ])
  expect(events.map(url => url.searchParams.get('location'))).toEqual(['Books, Inc.', 'Sweet Spot'])
  expect(events.map(url => url.searchParams.get('text'))).toEqual(['Bookstore', 'Late dessert'])
})

it('has no Google Calendar events without a usable date and time', () => {
  expect(googleCalendarEvents(plan, [])).toEqual([])
  expect(googleCalendarEvents({ ...plan, date: '' }, [stop('a', '19:00', 60)])).toEqual([])
})
