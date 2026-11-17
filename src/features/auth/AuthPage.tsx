import { LogIn, MailCheck, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Logo } from '../../app/Logo'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { sendPasswordReset, signIn, signUp } from '../../lib/live/backend'

type Mode = 'signIn' | 'signUp'
const MIN_PASSWORD = 8
const INPUT = 'mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 focus:border-lavender-ink focus:outline-none'

const credentials = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters.`),
})

/** Sign in or create an account. Shown to anyone who is not signed in when real accounts are in use. */
export default function AuthPage() {
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setNotice(null)
    const parsed = credentials.safeParse({ email, password })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your email and password.')
      return
    }
    setBusy(true)
    if (mode === 'signIn') {
      const problem = await signIn(parsed.data.email, parsed.data.password)
      if (problem) setError(problem)
    } else {
      const result = await signUp(parsed.data.email, parsed.data.password)
      if (result.error) setError(result.error)
      else if (result.confirmEmail) setNotice(`We sent a link to ${parsed.data.email}. Open it to confirm your account, then sign in here.`)
    }
    setBusy(false)
  }

  const reset = async () => {
    setError(null)
    const parsed = credentials.shape.email.safeParse(email)
    if (!parsed.success) {
      setError('Enter your email above first, then choose “Forgot your password?”.')
      return
    }
    setBusy(true)
    const problem = await sendPasswordReset(parsed.data)
    setBusy(false)
    if (problem) setError(problem)
    else setNotice(`If there is an account for ${parsed.data}, a link to set a new password is on its way.`)
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10 pt-safe">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3">
          <Logo size={44} />
          <span className="font-display text-3xl">Moment</span>
        </div>
        <h1 className="mt-6 font-display text-3xl leading-tight">Meet people through the things you both love.</h1>
        <p className="mt-2 text-ink-muted">Share small moments, find where your interests overlap, and turn a connection into a plan.</p>

        <div className="mt-6">
          <Segmented
            label="Sign in or create an account"
            value={mode}
            full
            onChange={(next: Mode) => {
              setMode(next)
              setError(null)
              setNotice(null)
            }}
            options={[
              { value: 'signIn', label: 'Sign in', icon: LogIn },
              { value: 'signUp', label: 'Create account', icon: UserPlus },
            ]}
          />
        </div>

        <form onSubmit={(event) => void submit(event)} noValidate className="mt-5 space-y-4">
          <label className="block">
            <span className="font-semibold">Email</span>
            <input type="email" value={email} autoComplete="email" inputMode="email" onChange={(event) => setEmail(event.target.value)} className={INPUT} />
          </label>
          <label className="block">
            <span className="font-semibold">Password</span>
            <input
              type="password"
              value={password}
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              onChange={(event) => setPassword(event.target.value)}
              className={INPUT}
              aria-describedby="password-hint"
            />
            {mode === 'signUp' && (
              <span id="password-hint" className="text-sm text-ink-muted">
                At least {MIN_PASSWORD} characters.
              </span>
            )}
          </label>
          {error && (
            <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 font-medium text-danger">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="flex gap-2 rounded-xl bg-sage-soft px-3 py-2 font-medium text-sage-ink">
              <MailCheck size={18} className="mt-0.5 shrink-0" aria-hidden /> {notice}
            </p>
          )}
          <Button type="submit" full disabled={busy} icon={mode === 'signIn' ? LogIn : UserPlus}>
            {busy ? 'One moment…' : mode === 'signIn' ? 'Sign in' : 'Create account'}
          </Button>
          {mode === 'signIn' && (
            <Button variant="ghost" size="sm" full disabled={busy} onClick={() => void reset()}>
              Forgot your password?
            </Button>
          )}
        </form>
      </div>
    </main>
  )
}
