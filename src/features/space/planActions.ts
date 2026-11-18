import { toast } from '../../components/ui/Toast'
import type { PlanTemplate } from '../../data/templates'
import type { Id, Moment, Plan, Space } from '../../data/types'
import type { Action } from '../../lib/actions'
import { act } from '../../lib/act'
import { nextStopTime } from '../../lib/actions'
import { rootsOf } from '../../lib/interests'
import { getProfile, planFor, planIsLocked, stopsFor } from '../../lib/selectors'
import { getDb, getMode, getUserId, newId } from '../../lib/store'
import { fallbackActivity } from '../../lib/suggest'
import { nextSaturday } from '../../lib/time'

const DEFAULT_DURATION = 60

/** A line in the space's chat recording something that happened to the plan. */
export function announce(space: Space, body: string): void {
  if (getMode() === 'live') return // The database records authoritative plan events.
  act({ type: 'sendMessage', message: { id: newId('msg'), spaceId: space.id, authorId: getUserId(), body, momentId: null, system: true, createdAt: Date.now() } })
}

/**
 * Every edit to a plan goes through here. Changing a plan that was already proposed sends it back to
 * a draft and clears everyone's answers (they said yes to something else), so the chat says why.
 */
export function changePlan(space: Space, action: Action): boolean {
  const before = planFor(getDb(), space.id)
  if (!act(action)) return false
  if (before?.status === 'proposed') {
    const name = getProfile(getDb(), getUserId())?.name ?? 'Someone'
    announce(space, `${name} changed “${before.title}”, so it is a draft again and needs everyone's answer`)
  }
  return true
}

/**
 * Reopen a proposed plan for editing, telling the chat why. The one way to unlock a plan: answers
 * are cleared only when someone has chosen to change it.
 */
export function reopenForChanges(space: Space, plan: Plan): boolean {
  if (!act({ type: 'reopenPlan', planId: plan.id })) return false
  const name = getProfile(getDb(), getUserId())?.name ?? 'Someone'
  announce(space, `${name} reopened “${plan.title}” to make changes`)
  return true
}

/** The space's plan when it can take new stops; otherwise explains why not and offers to reopen it. */
function editablePlan(space: Space): Plan | undefined {
  const plan = ensurePlan(space)
  if (!plan || !planIsLocked(plan)) return plan
  const cancelled = plan.status === 'cancelled'
  const label = cancelled ? 'Reschedule' : plan.proposedBy === getUserId() ? 'Edit the plan' : 'Suggest a change'
  toast.info(cancelled ? 'This plan was cancelled' : 'This plan is waiting on answers', {
    label,
    run: () => { reopenForChanges(space, plan) },
  })
  return undefined
}

const TITLE_WORD: Record<string, string> = {
  books: 'A Bookish Afternoon',
  coffee: 'A Slow Coffee Afternoon',
  food: 'A Good Meal Out',
  music: 'A Night of Music',
  art: 'An Afternoon of Art',
}

/** A starting title that reflects what the space is about, so a plan never opens as "Untitled". */
export function defaultPlanTitle(space: Space): string {
  const root = rootsOf(space.interestIds.slice(0, 1))[0] ?? rootsOf(space.interestIds)[0]
  return (root && TITLE_WORD[root]) || 'Our Plan'
}

/** The space's plan, created on first use. Reads the latest data so it is safe right after a dispatch. */
export function ensurePlan(space: Space): Plan | undefined {
  const existing = planFor(getDb(), space.id)
  if (existing) return existing
  const created = act({
    type: 'createPlan',
    plan: { id: newId('p'), spaceId: space.id, title: defaultPlanTitle(space), date: nextSaturday(Date.now()), status: 'draft', proposedBy: null, rsvps: {} },
  })
  return created ? planFor(getDb(), space.id) : undefined
}

/** Turn a moment in the space into a stop on the plan. Returns true if a stop was added. */
export function addMomentToPlan(space: Space, moment: Moment): boolean {
  const plan = editablePlan(space)
  if (!plan) return false
  const stops = stopsFor(getDb(), plan.id)
  if (stops.some((stop) => stop.momentId === moment.id)) {
    toast.info('That moment is already in the plan')
    return false
  }
  const title = moment.activity || fallbackActivity(moment.interestIds)
  const added = changePlan(space, {
    type: 'addStop',
    stop: { id: newId('stop'), planId: plan.id, momentId: moment.id, title, place: moment.place, time: nextStopTime(stops), durationMin: DEFAULT_DURATION },
  })
  if (added) toast.success(`Added “${title}” to the plan`)
  return added
}

export function addTemplateToPlan(space: Space, template: PlanTemplate): boolean {
  const plan = editablePlan(space)
  if (!plan) return false
  const stops = stopsFor(getDb(), plan.id)
  return changePlan(space, {
    type: 'addStop',
    stop: { id: newId('stop'), planId: plan.id, momentId: null, title: template.title, place: template.place, time: nextStopTime(stops), durationMin: template.durationMin },
  })
}

export function addBlankStop(space: Space): Id | null {
  const plan = editablePlan(space)
  if (!plan) return null
  const stops = stopsFor(getDb(), plan.id)
  const id = newId('stop')
  const added = changePlan(space, {
    type: 'addStop',
    stop: { id, planId: plan.id, momentId: null, title: 'New stop', place: '', time: nextStopTime(stops), durationMin: DEFAULT_DURATION },
  })
  return added ? id : null
}
