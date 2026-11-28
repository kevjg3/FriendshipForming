import { Flag, ShieldBan } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { toast } from '../../components/ui/Toast'
import type { Profile } from '../../data/types'
import { actConfirmed } from '../../lib/act'
import { newId, useDb, useMe } from '../../lib/store'

// Safety actions stay one tap away but in muted ink: the accent belongs to Connect.
const QUIET = 'text-ink-muted! hover:bg-canvas! hover:text-ink!'

/** What blocking or unblocking does, said the same way wherever it is offered. */
export const blockExplainer = (blocked: boolean): string => blocked
  ? 'Their posts can appear in your discovery again. Unblocking does not restore old requests.'
  : 'Their posts will be hidden from your discovery. Connection requests and one-to-one messages between you will stop. Existing group conversations stay available; you can leave a group from its Members menu.'

export function PeopleControls({ person }: { person: Profile }) {
  const db = useDb(), me = useMe()
  const [open, setOpen] = useState<'block' | 'report' | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const blocked = db.blocks.some((block) => block.blockerId === me.id && block.blockedId === person.id)
  const submit = async () => {
    if (busy || open === 'report' && !reason.trim()) return
    setBusy(true)
    try {
      const saved = open === 'block'
        ? await actConfirmed({ type: 'blockPerson', userId: me.id, otherId: person.id, blocked: !blocked })
        : await actConfirmed({ type: 'reportPerson', report: { id: newId('report'), reporterId: me.id, subjectId: person.id, reason: reason.trim(), createdAt: Date.now() } })
      if (!saved) return
      toast.success(open === 'block' ? blocked ? `${person.name} unblocked` : `${person.name} blocked` : 'Report recorded for review')
      setOpen(null); setReason('')
    } finally { setBusy(false) }
  }
  return <>
    <div className="mt-4 flex flex-wrap gap-2">
      <Button variant="ghost" size="sm" icon={ShieldBan} className={QUIET} onClick={() => setOpen('block')}>{blocked ? 'Unblock' : 'Block'} {person.name}</Button>
      <Button variant="ghost" size="sm" icon={Flag} className={QUIET} onClick={() => setOpen('report')}>Report</Button>
    </div>
    <Sheet open={open !== null} onClose={() => { if (!busy) setOpen(null) }} title={open === 'report' ? `Report ${person.name}` : `${blocked ? 'Unblock' : 'Block'} ${person.name}?`} desktop="center"
      footer={<Button full variant={open === 'block' && !blocked ? 'danger' : 'primary'} disabled={busy || open === 'report' && !reason.trim()} onClick={() => void submit()}>{busy ? 'Saving…' : open === 'report' ? 'Submit report' : blocked ? 'Unblock person' : 'Block person'}</Button>}>
      {open === 'report' ? <><p className="mb-3 text-ink-muted">Describe what happened so the community team can review it. The person you report cannot read your report.</p><label className="block font-semibold">What happened?<textarea value={reason} maxLength={1000} disabled={busy} onChange={(event) => setReason(event.target.value)} rows={5} className="mt-2 w-full rounded-xl border border-line bg-surface p-3 font-normal" /></label></>
        : <p className="text-ink-muted">{blockExplainer(blocked)}</p>}
    </Sheet>
  </>
}
