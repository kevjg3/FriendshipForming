import { ShieldBan, UserMinus, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '../../components/ui/Avatar'
import { Button, buttonClass } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { toast } from '../../components/ui/Toast'
import type { Profile, Space } from '../../data/types'
import { actConfirmed } from '../../lib/act'
import { getProfile } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { blockExplainer } from '../profile/PeopleControls'

interface ConnectionSheetProps {
  space: Space
  open: boolean
  onClose: () => void
  /** Opened from their profile: only the confirmation to end, and you stay on the profile after. */
  endOnly?: boolean
}

/** Which page of the sheet is showing: the overview, or one of its two confirmations. */
type Step = 'details' | 'end' | 'block'

/**
 * A one-to-one space's details: who it is with, and the ways to step back. The friendly action
 * (their profile) comes first; the ones that cost something sit below a divider in red, and each
 * goes through its own confirming page, so nothing is ended in one tap.
 */
export function ConnectionSheet({ space, open, onClose, endOnly = false }: ConnectionSheetProps) {
  const db = useDb()
  const me = useMe()
  const firstStep: Step = endOnly ? 'end' : 'details'
  const [step, setStep] = useState<Step>(firstStep)
  const [busy, setBusy] = useState(false)
  const other = getProfile(db, space.memberIds.find((id) => id !== me.id) ?? '')
  const close = () => {
    if (busy) return
    onClose()
    setStep(firstStep)
  }

  if (!other) return null
  const blocked = db.blocks.some((block) => block.blockerId === me.id && block.blockedId === other.id)
  const title = step === 'end' ? `End your connection with ${other.name}?`
    : step === 'block' ? `${blocked ? 'Unblock' : 'Block'} ${other.name}?`
    : `Your connection with ${other.name}`

  return (
    <Sheet open={open} onClose={close} title={title} desktop="center"
      footer={step === 'details' ? undefined : <Confirm step={step} other={other} space={space} blocked={blocked} busy={busy} setBusy={setBusy} leaveSpace={!endOnly} onBack={endOnly ? close : () => setStep('details')} onDone={close} />}>
      {step === 'details' && <Details other={other} blocked={blocked} onStep={setStep} />}
      {step === 'end' && (
        <ul className="list-disc space-y-1.5 pl-5 text-ink-muted">
          <li>This shared space closes for both of you: the chat, the moments board and the plan.</li>
          <li>Your posts stay on your profile.</li>
          <li>You can connect with {other.name} again later.</li>
        </ul>
      )}
      {step === 'block' && <p className="text-ink-muted">{blockExplainer(blocked)}</p>}
    </Sheet>
  )
}

function Details({ other, blocked, onStep }: { other: Profile; blocked: boolean; onStep: (step: Step) => void }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar profile={other} size={48} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{other.name}</span>
          {other.neighborhood && <span className="text-sm text-ink-muted">{other.neighborhood}</span>}
        </span>
        <Link to={`/profile/${other.id}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
          <UserRound size={16} aria-hidden /> View profile
        </Link>
      </div>
      <div className="mt-6 flex flex-col items-start gap-2 border-t border-line pt-4">
        <Button variant="ghost" size="sm" icon={ShieldBan} className="text-danger! hover:bg-danger-soft!" onClick={() => onStep('block')}>
          {blocked ? 'Unblock' : 'Block'} {other.name}
        </Button>
        <Button variant="danger" size="sm" icon={UserMinus} onClick={() => onStep('end')}>End connection</Button>
      </div>
    </div>
  )
}

interface ConfirmProps {
  step: Exclude<Step, 'details'>
  other: Profile
  space: Space
  blocked: boolean
  busy: boolean
  setBusy: (busy: boolean) => void
  /** The space's own page has nothing left to show once the connection ends. */
  leaveSpace: boolean
  onBack: () => void
  onDone: () => void
}

function Confirm({ step, other, space, blocked, busy, setBusy, leaveSpace, onBack, onDone }: ConfirmProps) {
  const me = useMe()
  const navigate = useNavigate()
  const run = async () => {
    if (busy) return
    setBusy(true)
    try {
      if (step === 'end') {
        if (!await actConfirmed({ type: 'endConnection', spaceId: space.id, userId: me.id }, "Couldn't end the connection. Please try again.")) return
        if (leaveSpace) navigate('/chats', { replace: true })
        toast.info(`Connection with ${other.name} ended`)
      } else {
        if (!await actConfirmed({ type: 'blockPerson', userId: me.id, otherId: other.id, blocked: !blocked })) return
        toast.success(`${other.name} ${blocked ? 'unblocked' : 'blocked'}`)
      }
    } finally {
      setBusy(false)
    }
    onDone()
  }
  // Unblocking gives something back, so only ending and blocking get the solid red button.
  const label = step === 'end' ? busy ? 'Ending…' : 'End connection' : busy ? 'Saving…' : blocked ? 'Unblock person' : 'Block person'
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant={step === 'block' && blocked ? 'primary' : 'destructive'} disabled={busy} onClick={() => void run()}>{label}</Button>
      <Button variant="ghost" disabled={busy} onClick={onBack}>{step === 'end' ? 'Keep it' : 'Back'}</Button>
    </div>
  )
}
