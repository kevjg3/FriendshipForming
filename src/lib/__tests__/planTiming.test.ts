import { describe, expect, it } from 'vitest'
import { planTiming, stopEndLabel } from '../planTiming'

const stop = (id: string, time: string, durationMin: number) => ({ id, title: id, time, durationMin })

describe('itinerary timing', () => {
  it('includes breaks and supports an empty itinerary', () => {
    expect(planTiming([]).spanMinutes).toBe(0)
    const timing = planTiming([stop('coffee', '14:00', 30), stop('books', '16:00', 60)])
    expect(timing.spanMinutes).toBe(180)
    expect(timing.endLabel).toBe('5:00 PM')
    expect(timing.overlaps).toEqual([])
  })
  it('detects nested and partial overlaps without treating touching stops as overlapping', () => {
    const timing = planTiming([stop('a', '14:00', 180), stop('b', '14:30', 30), stop('c', '16:30', 60), stop('d', '17:30', 30)])
    expect(timing.overlaps.map(({ stop, previous, minutes }) => [stop.id, previous.id, minutes])).toEqual([['b', 'a', 30], ['c', 'a', 30]])
    expect(timing.spanMinutes).toBe(240)
  })
  it('labels midnight and next-day finishes explicitly', () => {
    expect(stopEndLabel(stop('late', '23:00', 60))).toBe('12:00 AM next day')
    expect(planTiming([stop('late', '23:00', 180)]).endLabel).toBe('2:00 AM next day')
  })
})
