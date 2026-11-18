import { expect, it } from 'vitest'
import { conflictNotice, isOutOfDate, SaveConflict } from '../conflicts'

it('recognises the server saying a save is out of date', () => {
  expect(isOutOfDate({ code: '40001', message: 'This changed since you opened it.' })).toBe(true)
  expect(isOutOfDate({ code: '42501', message: 'permission denied' })).toBe(false)
  expect(isOutOfDate(new Error('Failed to fetch'))).toBe(false)
  expect(isOutOfDate(null)).toBe(false)
})

it('explains only lost plan edits; other out-of-date saves just refresh', () => {
  expect(conflictNotice(new SaveConflict('updateStop'))).toBe('The plan changed while you were editing. Showing the latest version.')
  expect(conflictNotice(new SaveConflict('updatePlan'))).not.toBeNull()
  expect(conflictNotice(new SaveConflict('setRsvp'))).toBeNull()
  expect(conflictNotice(new SaveConflict('moveSpaceNode'))).toBeNull()
  expect(conflictNotice(new Error('other'))).toBeNull()
})
