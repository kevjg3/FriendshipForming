import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { toast } from '../../components/ui/Toast'
import type { Space } from '../../data/types'
import { actConfirmed } from '../../lib/act'
import { getProfile } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'

export function MembersSheet({ space, open, onClose }: { space: Space; open: boolean; onClose: () => void }) {
  const db = useDb(), me = useMe(), navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const successors = space.memberIds.filter((id) => id !== me.id)
  const [successor, setSuccessor] = useState('')
  const owner = space.ownerId === me.id
  const chosen = successors.includes(successor) ? successor : successors[0]
  return <Sheet open={open} onClose={() => { if (!busy) { onClose(); setLeaving(false) } }} title="Group members" desktop="center">
    <ul className="space-y-3">{[...space.memberIds, ...space.invitedIds].map((id) => {
      const person = getProfile(db, id)
      if (!person) return null
      return <li key={id} className="flex items-center gap-3"><Avatar profile={person} size={40} /><span className="min-w-0 flex-1"><span className="block font-semibold">{id === me.id ? 'You' : person.name}</span><span className="text-sm text-ink-muted">{space.ownerId === id ? 'Organiser' : space.invitedIds.includes(id) ? 'Invited' : 'Member'}</span></span>{owner && id !== me.id && <Button variant="danger" size="sm" disabled={busy} onClick={async () => {
        setBusy(true)
        try { if (await actConfirmed({ type: 'removeMember', spaceId: space.id, userId: id })) toast.success(`${person.name} removed`) }
        finally { setBusy(false) }
      }}>Remove {person.name}</Button>}</li>
    })}</ul>
    <div className="mt-6 border-t border-line pt-4">
      {!leaving ? <Button variant="danger" onClick={() => setLeaving(true)}>Leave group</Button> : <div className="space-y-3">
        <p className="text-ink-muted">Leaving removes your access to this group’s chat and plans.</p>
        {owner && (successors.length ? <label className="block font-semibold">Next organiser<select value={chosen} disabled={busy} onChange={(event) => setSuccessor(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3">{successors.map((id) => <option key={id} value={id}>{getProfile(db, id)?.name}</option>)}</select></label> : <p className="text-sm text-ink-muted">Another member needs to join before you can hand over the group.</p>)}
        <Button variant="danger" disabled={busy || owner && !chosen} onClick={async () => {
          setBusy(true)
          try { if (await actConfirmed({ type: 'leaveGroup', spaceId: space.id, userId: me.id, successorId: owner ? chosen : null })) { onClose(); navigate('/connections'); toast.success('You left the group') } }
          finally { setBusy(false) }
        }}>{busy ? 'Leaving…' : owner ? 'Transfer and leave group' : 'Confirm leave group'}</Button>
      </div>}
    </div>
  </Sheet>
}
