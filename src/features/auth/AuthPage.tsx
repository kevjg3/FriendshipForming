import { LogIn, MailCheck, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { sendPasswordReset, signIn, signUp } from '../../lib/live/backend'
import { describeError } from '../../lib/live/client'
import { SkyConstellation, SkyHero, SkyWordmark } from './SkyHero'

type Mode = 'signIn' | 'signUp'
const MIN_PASSWORD = 8
const INPUT = 'mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 focus:border-lavender-ink focus:outline-none'

const credentials = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters.`),
})

/** The headline and one line of explanation: on the sky on a laptop, on paper on a phone. */
function Pitch() {
  return (
    <>
      <h1 className="font-display text-[2rem] leading-[1.05] md:text-6xl">Meet people through the things you both love.</h1>
      <p className="mt-3 max-w-md text-ink-muted md:text-lg">Share small moments, find where your interests overlap, and turn a connection into a plan.</p>
    </>
  )
}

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
    if (busy) return
    setError(null)
    setNotice(null)
    const parsed = credentials.safeParse({ email, password })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your email and password.')
      return
    }
    setBusy(true)
    try {
    if (mode === 'signIn') {
      const problem = await signIn(parsed.data.email, parsed.data.password)
      if (problem) setError(problem)
    } else {
      const result = await signUp(parsed.data.email, parsed.data.password)
      if (result.error) setError(result.error)
      else if (result.confirmEmail) setNotice(`We sent a link to ${parsed.data.email}. Open it to confirm your account and continue on Moment.`)
    }
    } catch (error) { setError(describeError(error)) }
    finally { setBusy(false) }
  }

  const reset = async () => {
    if (busy) return
    setError(null)
    const parsed = credentials.shape.email.safeParse(email)
    if (!parsed.success) {
      setError('Enter your email above first, then choose “Forgot your password?”.')
      return
    }
    setBusy(true)
    try {
    const problem = await sendPasswordReset(parsed.data)
    if (problem) setError(problem)
    else setNotice(`If there is an account for ${parsed.data}, a link to set a new password is on its way.`)
    } catch (error) { setError(describeError(error)) }
    finally { setBusy(false) }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-canvas md:grid md:grid-cols-[minmax(26rem,2fr)_3fr]">
      {/* The sky: a band on a phone, the right-hand panel on a laptop. */}
      <section className="sky relative flex h-64 shrink-0 flex-col justify-between overflow-hidden px-5 pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] pb-6 md:order-2 md:h-auto md:px-14 md:py-12">
        <SkyHero />
        <div className="relative">
          <SkyWordmark />
        </div>
        <SkyConstellation />
        <div className="relative hidden max-w-xl md:block">
          <Pitch />
        </div>
      </section>

      <div className="flex flex-1 items-center justify-center px-5 pt-6 pb-8 md:px-12 md:py-8">
        <div className="w-full max-w-sm">
          {/* On a phone the pitch sits on paper under the sky band, so the stars stay clear. */}
          <div className="mb-6 md:hidden">
            <Pitch />
          </div>
          <div>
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
              <p role="status" className="flex gap-2 rounded-xl bg-star-soft px-3 py-2 font-medium text-star-ink">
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
      </div>
    </main>
  )
}
