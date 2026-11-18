import { useEffect } from 'react'
import { useSyncState } from '../lib/store'
import { Button } from '../components/ui/Button'

/** Persistent feedback survives navigation and stays visible until a failed save is resolved. */
export function SyncNotice() {
  const state = useSyncState()
  useEffect(() => {
    if (!state.pending) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [state.pending])
  if (!state.pending && !state.problem && state.connection !== 'reconnecting') return null
  return (
    <div role={state.problem ? 'alert' : 'status'} className={`sync-notice relative z-[65] flex shrink-0 flex-wrap items-center justify-center gap-3 border-b px-4 py-2 text-sm ${state.problem ? 'border-danger/30 bg-danger-soft text-danger' : 'border-line bg-surface text-ink-muted'}`}>
      <span>{state.problem ?? (state.pending ? `Saving ${state.pending === 1 ? 'your change' : 'your changes'}… Keep this tab open.` : 'Live updates are reconnecting. We’ll check for changes automatically.')}</span>
      {state.retry && <Button size="sm" variant="secondary" onClick={state.retry}>Retry saving</Button>}
      {state.discard && <Button size="sm" variant="ghost" onClick={state.discard}>Reload server state</Button>}
    </div>
  )
}
