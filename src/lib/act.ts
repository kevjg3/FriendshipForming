import { toast } from '../components/ui/Toast'
import type { Action } from './actions'
import { dispatch, dispatchConfirmed, getMode, getSyncState } from './store'

const SAVE_FAILED = "Couldn't save that. This browser's storage may be full: try resetting the demo data from the menu."
const NO_LONGER_APPLIES = 'That no longer applies. Someone may have changed it a moment ago.'

/**
 * Run an action from the UI. Returns true only if the change was made, so callers never show a
 * success message or move on for something that did not happen; the person is told why.
 */
export function act(action: Action, failureText: string = SAVE_FAILED): boolean {
  const result = dispatch(action)
  if (result === 'failed') toast.error(getSyncState().problem ?? (getMode() === 'demo' ? failureText : 'That change was not saved. Please try again.'))
  if (result === 'noop') toast.info(NO_LONGER_APPLIES)
  return result === 'saved' || result === 'pending'
}

/** Use before clearing a draft, announcing completion, or navigating out of a form. */
export async function actConfirmed(action: Action, failureText: string = SAVE_FAILED): Promise<boolean> {
  const result = await dispatchConfirmed(action)
  if (result === 'failed' && !getSyncState().problem) toast.error(getMode() === 'demo' ? failureText : 'That change was not saved. Your draft is still here.')
  if (result === 'noop') toast.info(NO_LONGER_APPLIES)
  return result === 'saved'
}
