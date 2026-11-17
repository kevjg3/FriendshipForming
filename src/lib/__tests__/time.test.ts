import { describe, expect, it } from 'vitest'
import { addMinutes, dateOptions, formatDate, formatDuration, formatTime, nextSaturday, TIME_OPTIONS, timeAgo } from '../time'

describe('time helpers', () => {
  it('formats 24h times for display', () => {
    expect(formatTime('14:00')).toBe('2:00 PM')
    expect(formatTime('00:15')).toBe('12:15 AM')
    expect(formatTime('12:30')).toBe('12:30 PM')
  })

  it('adds minutes and wraps at midnight', () => {
    expect(addMinutes('14:00', 90)).toBe('15:30')
    expect(addMinutes('23:30', 60)).toBe('00:30')
  })

  it('formats durations', () => {
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(60)).toBe('1 hr')
    expect(formatDuration(90)).toBe('1.5 hr')
  })

  it('offers quarter-hour slots from 8 AM to 11 PM', () => {
    expect(TIME_OPTIONS[0]).toBe('08:00')
    expect(TIME_OPTIONS[TIME_OPTIONS.length - 1]).toBe('23:00')
    expect(TIME_OPTIONS).toContain('14:15')
  })

  it('builds date options and finds the next Saturday', () => {
    const wednesday = new Date(2026, 10, 18, 12).getTime()
    expect(dateOptions(wednesday, 3)).toEqual(['2026-11-18', '2026-11-19', '2026-11-20'])
    expect(nextSaturday(wednesday)).toBe('2026-11-21')
    expect(nextSaturday(new Date(2026, 10, 21, 9).getTime())).toBe('2026-11-21')
    expect(formatDate('2026-11-21')).toBe('Sat, Nov 21')
  })

  it('describes how long ago something happened', () => {
    const now = 1_000_000_000_000
    expect(timeAgo(now - 20_000, now)).toBe('just now')
    expect(timeAgo(now - 5 * 60_000, now)).toBe('5m ago')
    expect(timeAgo(now - 3 * 3_600_000, now)).toBe('3h ago')
    expect(timeAgo(now - 2 * 86_400_000, now)).toBe('2d ago')
  })
})

describe('ranking', () => {
  it('puts the closest match first and newer moments ahead on a tie', async () => {
    const { rankMoments, momentScore, personScore } = await import('../score')
    const viewer = { id: 'v', name: 'V', avatar: '', neighborhood: 'Fishtown', bio: '', interestIds: ['used-rare'] }
    const moment = (id: string, interestIds: string[], createdAt: number, neighborhood = 'Old City') => ({
      id, ownerId: 'o', photo: 'p', caption: '', place: '', neighborhood, date: '2026-11-01', interestIds, activity: '', createdAt,
    })
    const ranked = rankMoments(viewer, [moment('far', ['vinyl'], 5), moment('old', ['books'], 1), moment('new', ['books'], 2), moment('near', ['used-rare'], 0)])
    expect(ranked.map((item) => item.id)).toEqual(['near', 'new', 'old', 'far'])
    expect(momentScore(viewer, moment('local', ['vinyl'], 0, 'Fishtown'))).toBe(1)
    expect(personScore(viewer, { ...viewer, id: 'w', interestIds: ['staff-picks'] })).toBe(5)
  })
})
