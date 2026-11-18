import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Moment } from '../data/types'
import { actConfirmed } from '../lib/act'
import { momentDeleteEffects } from '../lib/selectors'
import { useDb, useMe } from '../lib/store'
import { cleanupMomentPhoto } from '../lib/upload'
import { Button } from './ui/Button'
import { toast } from './ui/Toast'

const LIST = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })
const formatList = (items: string[]) => LIST.format(items)

interface DeleteMomentProps {
  moment: Moment
  /** Called once the moment is gone (e.g. to close the sheet showing it). */
  onDeleted: () => void
}

/**
 * Deleting your own moment, in two steps. The second step says exactly what else changes (which
 * shared spaces lose the photo, whose requests are withdrawn) before anything is removed for good.
 */
export function DeleteMoment({ moment, onDeleted }: DeleteMomentProps) {
  const db = useDb()
  const me = useMe()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const effects = momentDeleteEffects(db, me.id, moment.id)
  const confirmRef = useRef<HTMLDivElement>(null)

  // The confirm opens at the bottom of a long sheet: bring all of it on screen.
  useEffect(() => {
    if (confirming) confirmRef.current?.scrollIntoView({ block: 'nearest' })
  }, [confirming])

  const remove = async () => {
    if (busy) return
    setBusy(true)
    try {
      if (!await actConfirmed({ type: 'deleteMoment', momentId: moment.id }, "Couldn't delete this moment. Please try again.")) return
      onDeleted()
      toast.info('Moment deleted')
      void cleanupMomentPhoto(moment.photo)
    } finally {
      setBusy(false)
    }
  }

  if (!confirming) {
    return (
      <Button variant="danger" size="sm" icon={Trash2} onClick={() => setConfirming(true)}>
        Delete this moment
      </Button>
    )
  }

  const spaceNames = effects.spaces.map((space) => (space.kind === 'pair' ? `your space with ${space.name}` : space.name))
  return (
    <div ref={confirmRef} role="group" aria-label="Delete this moment?" className="space-y-3 rounded-xl bg-danger-soft p-3">
      <p className="font-semibold text-danger">Delete this moment for good?</p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
        {spaceNames.length > 0 && <li>It will be removed from {formatList(spaceNames)}. Your chats and plans there stay.</li>}
        {effects.pending.length > 0 && <li>Your request with {formatList(effects.pending)} will be withdrawn.</li>}
        <li>This can’t be undone.</li>
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" size="sm" disabled={busy} onClick={() => void remove()}>
          {busy ? 'Deleting…' : 'Delete permanently'}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
          Keep it
        </Button>
      </div>
    </div>
  )
}
