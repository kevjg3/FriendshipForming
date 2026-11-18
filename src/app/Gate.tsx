import { RotateCw } from 'lucide-react'
import { lazy, type ReactNode } from 'react'
import { Button } from '../components/ui/Button'
import { useAppStatus } from '../lib/store'
import { Logo } from './Logo'
import { SyncNotice } from './SyncNotice'
import { useLocation } from 'react-router'

const AuthPage = lazy(() => import('../features/auth/AuthPage'))
const OnboardingPage = lazy(() => import('../features/auth/OnboardingPage'))
const RecoveryPage = lazy(() => import('../features/auth/RecoveryPage'))

function Splash({ children }: { children?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-canvas p-6 text-center">
      <span className="animate-pulse">
        <Logo size={56} />
      </span>
      {children}
    </main>
  )
}

/** Shows the app once it is ready; until then: signing in, setting up a profile, loading, or a problem. */
export function Gate({ children }: { children: ReactNode }) {
  const { status, error } = useAppStatus()
  const { pathname } = useLocation()
  if (status === 'recovering') return <RecoveryPage valid />
  if (pathname === '/reset-password' && status !== 'loading') return <RecoveryPage valid={false} />
  if (status === 'ready') return children
  if (status === 'signedOut') return <AuthPage />
  if (status === 'needsProfile') return <><SyncNotice /><OnboardingPage /></>
  if (status === 'error') {
    return (
      <Splash>
        <p role="alert" className="max-w-sm font-medium">
          {error ?? 'Something went wrong while loading.'}
        </p>
        <Button icon={RotateCw} onClick={() => window.location.reload()}>
          Try again
        </Button>
      </Splash>
    )
  }
  return (
    <Splash>
      <p className="text-ink-muted" role="status">
        Loading…
      </p>
    </Splash>
  )
}
