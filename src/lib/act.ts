import { toast } from '../components/ui/Toast'
import type { Action } from './actions'
import { dispatch } from './store'

const SAVE_FAILED = "Couldn't save that. This browser's storage may be full: try resetting the demo data from the menu."
const NO_LONGER_APPLIES = 'That no longer applies. Someone may have changed it a moment ago.'

/**
 * Run an action from the UI. Returns true only if the change was made, so callers never show a
 * success message or move on for something that did not happen; the person is told why.
 */
export function act(action: Action, failureText: string = SAVE_FAILED): boolean {
  const result = dispatch(action)
  if (result === 'failed') toast.error(failureText)
  if (result === 'noop') toast.info(NO_LONGER_APPLIES)
  return result === 'saved'
}
