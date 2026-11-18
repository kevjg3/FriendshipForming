import { useState } from 'react'
import { Button } from '../components/ui/Button'
import { momentsBy } from '../lib/selectors'
import { useDb, useMe } from '../lib/store'

/** Typing this exact word unlocks the button, so an account is never deleted by a stray tap. */
const CONFIRM_WORD = 'DELETE'

interface DeleteAccountProps {
  /** Back to the account panel without deleting anything. */
  onCancel: () => void
}

/**
 * Real accounts only: deletes the signed-in person and everything tied to them, after a typed
 * confirm. Shown in place of the account panel (not as a second dialog on top of it).
 */
export function DeleteAccount({ onCancel }: DeleteAccountProps) {
  const db = useDb()
  const me = useMe()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const momentCount = momentsBy(db, me.id).length
  const organises = db.spaces.filter((space) => space.kind === 'group' && space.ownerId === me.id).length

  const cancel = () => {
    if (!busy) onCancel()
  }

  const remove = async () => {
    if (busy || typed.trim() !== CONFIRM_WORD) return
    setBusy(true)
    setError(null)
    try {
      const live = await import('../lib/live/backend')
      const problem = await live.deleteAccount()
      if (problem) setError(problem)
    } catch {
      setError('Your account could not be deleted. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="group" aria-label="Delete your account?">
      <h3 className="font-display text-2xl">Delete your account?</h3>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-ink-muted">
        <li>Your profile{momentCount > 0 ? `, your ${momentCount} ${momentCount === 1 ? 'moment' : 'moments'}` : ''} and your messages are deleted.</li>
        <li>Your one-to-one spaces close for the other person too.</li>
        {organises > 0 && <li>Groups you organise pass to the member who joined first.</li>}
        <li className="font-semibold text-ink">This can’t be undone.</li>
      </ul>
      <label className="mt-4 block">
        <span className="font-semibold">Type {CONFIRM_WORD} to confirm</span>
        <input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 focus:border-lavender-ink focus:outline-none"
        />
      </label>
      {error && <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3 py-2 font-medium text-danger">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="danger" disabled={busy || typed.trim() !== CONFIRM_WORD} onClick={() => void remove()}>
          {busy ? 'Deleting…' : 'Delete account'}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={cancel}>Keep my account</Button>
      </div>
    </div>
  )
}
