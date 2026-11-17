import type { PlanStop } from '../data/types'
import { formatTime, fromMinutes, toMinutes } from './time'

type TimedStop = Pick<PlanStop, 'id' | 'title' | 'time' | 'durationMin'>

/** Keep midnight explicit instead of making a late-night stop look like it ends earlier. */
export function stopEndLabel(stop: TimedStop): string {
  const end = toMinutes(stop.time) + stop.durationMin
  return `${formatTime(fromMinutes(end))}${end >= 1440 ? ' next day' : ''}`
}

/** Use the whole itinerary's span, including breaks; detect nested overlaps as well as adjacent ones. */
export function planTiming(stops: readonly TimedStop[]) {
  const ordered = [...stops].sort((a, b) => toMinutes(a.time) - toMinutes(b.time))
  let latest: TimedStop | undefined
  let end = 0
  const overlaps: { stop: TimedStop; previous: TimedStop; minutes: number }[] = []
  for (const stop of ordered) {
    const start = toMinutes(stop.time)
    if (latest && start < end) overlaps.push({ stop, previous: latest, minutes: Math.min(end - start, stop.durationMin) })
    const stopEnd = start + stop.durationMin
    if (stopEnd > end) { end = stopEnd; latest = stop }
  }
  return {
    overlaps,
    spanMinutes: ordered.length ? end - toMinutes(ordered[0].time) : 0,
    endLabel: latest ? stopEndLabel(latest) : '',
  }
}
