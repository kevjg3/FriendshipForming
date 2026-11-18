import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, buttonClass } from '../../components/ui/Button'
import { Logo } from '../../app/Logo'
import { completePasswordRecovery } from '../../lib/live/backend'

export default function RecoveryPage({ valid }: { valid: boolean }) {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (password.length < 8) { setError('Use at least 8 characters.'); return }
    if (password !== confirm) { setError('The passwords do not match.'); return }
    setBusy(true)
    setError(null)
    try {
      const problem = await completePasswordRecovery(password)
      if (problem) setError(problem)
      else navigate('/', { replace: true })
    } finally { setBusy(false) }
  }
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-12">
      <div className="w-full max-w-sm space-y-5">
        <Logo size={48} />
        <h1 className="font-display text-3xl">{valid ? 'Choose a new password' : 'This reset link is no longer active'}</h1>
        {valid ? <form onSubmit={(event) => void submit(event)} className="space-y-4">
          <p className="text-ink-muted">Use at least 8 characters. Your other account details stay the same.</p>
          <label className="block font-semibold">New password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 font-normal" /></label>
          <label className="block font-semibold">Confirm new password<input type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 font-normal" /></label>
          {error && <p role="alert" className="text-danger">{error}</p>}
          <Button type="submit" disabled={busy} full>{busy ? 'Saving password…' : 'Save new password'}</Button>
        </form> : <><p className="text-ink-muted">Reset links expire and can only be used once. Return to sign in and request another email using “Forgot your password?”.</p><Link to="/" className={buttonClass()}>Back to sign in</Link></>}
      </div>
    </main>
  )
}
