import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { toast } from '../../components/ui/Toast'
import type { Space } from '../../data/types'
import { actConfirmed } from '../../lib/act'
import { getProfile } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'

interface EndConnectionSheetProps {
  space: Space
  open: boolean
  onClose: () => void
}

/** Ending a one-to-one connection: says plainly what disappears, for whom, and that it is not forever. */
export function EndConnectionSheet({ space, open, onClose }: EndConnectionSheetProps) {
  const db = useDb()
  const me = useMe()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const other = getProfile(db, space.memberIds.find((id) => id !== me.id) ?? '')
  const name = other?.name ?? 'them'

  const end = async () => {
    if (busy) return
    setBusy(true)
    try {
      if (!await actConfirmed({ type: 'endConnection', spaceId: space.id, userId: me.id }, "Couldn't end the connection. Please try again.")) return
      onClose()
      navigate('/chats', { replace: true })
      toast.info(`Connection with ${name} ended`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={() => { if (!busy) onClose() }}
      title={`End your connection with ${name}?`}
      desktop="center"
      footer={
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" disabled={busy} onClick={() => void end()}>{busy ? 'Ending…' : 'End connection'}</Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>Keep it</Button>
        </div>
      }
    >
      <ul className="list-disc space-y-1.5 pl-5 text-ink-muted">
        <li>This shared space closes for both of you: the chat, the moments board and the plan.</li>
        <li>Your posts stay on your profile.</li>
        <li>You can connect with {name} again later.</li>
      </ul>
    </Sheet>
  )
}
