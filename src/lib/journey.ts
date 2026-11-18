import type { Db, Id } from '../data/types'
import { lastActivity } from './selectors'

/** The path a new person takes: find an interest, connect through a moment, say hi, make a plan. */
export const JOURNEY_STEPS = ['interest', 'connect', 'hello', 'plan'] as const
export type JourneyStep = (typeof JOURNEY_STEPS)[number]

export interface Journey {
  done: Record<JourneyStep, boolean>
  /** The first unfinished step, or null once a plan has been proposed. */
  next: JourneyStep | null
  /** 1-based position of `next` (the total once finished). */
  step: number
  total: number
  /** The shared space the "say hi" and "plan" steps happen in: your most recently active one. */
  spaceId: Id | null
}

/** What only this browser knows: picking an interest leaves no trace in the shared data. */
export interface JourneySeen {
  pickedInterest: boolean
}

/**
 * Where someone is in the journey, read entirely from the shared data (plus one local flag),
 * so it stays right across devices and never needs its own storage. Sending a request counts as
 * connecting: the step is finished by your own action, not by waiting on someone else.
 */
export function journey(db: Db, meId: Id, seen: JourneySeen): Journey {
  const spaces = db.spaces.filter((space) => space.memberIds.includes(meId))
  const spaceIds = new Set(spaces.map((space) => space.id))
  const connect = spaces.length > 0 || db.connections.some((request) => request.fromUserId === meId)
  const done: Record<JourneyStep, boolean> = {
    interest: seen.pickedInterest || connect,
    connect,
    hello: db.messages.some((message) => message.authorId === meId && !message.system && spaceIds.has(message.spaceId)),
    plan: db.plans.some((plan) => spaceIds.has(plan.spaceId) && (plan.status === 'proposed' || plan.status === 'archived')),
  }
  const next = JOURNEY_STEPS.find((step) => !done[step]) ?? null
  const latest = spaces.reduce<{ id: Id; at: number } | null>((best, space) => {
    const at = lastActivity(db, space)
    return !best || at > best.at ? { id: space.id, at } : best
  }, null)
  return {
    done,
    next,
    step: next ? JOURNEY_STEPS.indexOf(next) + 1 : JOURNEY_STEPS.length,
    total: JOURNEY_STEPS.length,
    spaceId: latest?.id ?? null,
  }
}
