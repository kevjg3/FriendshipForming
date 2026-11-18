import { expect, it } from 'vitest'
import { calendarText } from '../calendar'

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
