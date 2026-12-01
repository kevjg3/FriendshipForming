import type { Action } from '../actions'

/**
 * When the server refuses a save because what this device showed was out of date, retrying cannot
 * help. The save is dropped and the latest data is loaded instead. A lost plan edit is worth a word,
 * because the person was in the middle of changing something, and so is an interest that comes back
 * after being deleted; anything else just refreshes.
 */
const OUT_OF_DATE = '40001'

const PLAN_EDITS: ReadonlySet<Action['type']> = new Set<Action['type']>([
  'updatePlan', 'addStop', 'updateStop', 'removeStop', 'reorderStops', 'proposePlan', 'reopenPlan', 'cancelPlan', 'archivePlan',
])

export class SaveConflict extends Error {
  readonly actionType: Action['type']
  constructor(actionType: Action['type']) {
    super('This save was out of date.')
    this.name = 'SaveConflict'
    this.actionType = actionType
  }
}

export function isOutOfDate(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === OUT_OF_DATE
}

export function conflictNotice(error: unknown): string | null {
  if (error instanceof SaveConflict && error.actionType === 'deleteInterest') return 'That interest wasn’t deleted. It may be in use, or your profile may have changed.'
  if (!(error instanceof SaveConflict) || !PLAN_EDITS.has(error.actionType)) return null
  return 'The plan changed while you were editing. Showing the latest version.'
}
