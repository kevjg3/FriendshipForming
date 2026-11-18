import { Undo2 } from 'lucide-react'
import { DEFAULT_USER_ID } from '../data/people'
import { toast } from '../components/ui/Toast'
import { getProfile } from '../lib/selectors'
import { getMode, useDb, useMe } from '../lib/store'

/**
 * Demo only: after stepping into another sample person (e.g. "reply as Priya"), say so on every
 * screen and offer the way back, so nobody loses track of whose app they are looking at.
 */
export function DemoIdentityBar() {
  const db = useDb()
  const me = useMe()
  if (getMode() !== 'demo' || me.id === DEFAULT_USER_ID) return null
  const home = getProfile(db, DEFAULT_USER_ID)
  if (!home) return null

  const switchBack = async () => {
    const { switchUser } = await import('../lib/demo')
    switchUser(home.id)
    toast.info(`Back to ${home.name}`)
  }

  return (
    <div role="status" className="flex shrink-0 items-center justify-center gap-3 border-b border-dashed border-ink/30 bg-lavender-soft px-4 py-1.5 pt-[calc(env(safe-area-inset-top,0px)+0.375rem)] text-sm text-lavender-ink">
      <span className="min-w-0 truncate">
        Demo: viewing as <strong className="font-semibold">{me.name}</strong>
      </span>
      <button type="button" onClick={() => void switchBack()} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-surface px-3 font-semibold text-ink hover:bg-canvas">
        <Undo2 size={15} aria-hidden /> Switch back to {home.name}
      </button>
    </div>
  )
}
