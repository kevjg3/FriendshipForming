import { Component, type ReactNode } from 'react'
import { buttonClass } from '../components/ui/Button'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas p-6 text-center">
      <h1 className="font-display text-3xl">Let’s get you back</h1>
      <p className="max-w-sm text-ink-muted">This screen couldn’t open. Reload to try again. Drafts saved in this tab will still be here.</p>
      <button type="button" className={buttonClass()} onClick={() => window.location.reload()}>Reload this page</button>
      <a href="/" className={buttonClass({ variant: 'secondary' })}>Back to Explore</a>
    </main>
  }
}
