import { Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { AvatarStack } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { InterestTag } from '../../components/ui/Chip'
import { Sheet } from '../../components/ui/Sheet'
import { toast } from '../../components/ui/Toast'
import type { Id, Profile } from '../../data/types'
import { actConfirmed } from '../../lib/act'
import { commonInterests, interestName, sharedInterests } from '../../lib/interests'
import { photoUrl } from '../../lib/photo'
import { momentsBy } from '../../lib/selectors'
import { newId, useDb, useMe } from '../../lib/store'

interface GroupSheetProps {
  open: boolean
  onClose: () => void
  invitees: Profile[]
  onCreated: () => void
}

const NAME_LIMIT = 40
const MAX_GROUP_INTERESTS = 4

/** Start a group from several people at once. Each of them chooses whether to join. */
export function GroupSheet({ open, onClose, invitees, onCreated }: GroupSheetProps) {
  const db = useDb()
  const me = useMe()
  const navigate = useNavigate()
  const everyone = commonInterests([me.interestIds, ...invitees.map((person) => person.interestIds)])
  // If the whole group has nothing in common yet, start from what the organiser shares with each person.
  const interests = (everyone.length > 0 ? everyone : [...new Set(invitees.flatMap((person) => sharedInterests(me.interestIds, person.interestIds)))]).slice(0, MAX_GROUP_INTERESTS)
  const suggestedName = interests.length > 0 ? `${interestName(interests[0])} circle` : 'New circle'
  const [name, setName] = useState(suggestedName)
  const [openerId, setOpenerId] = useState<Id | null>(null)
  const [isPublic, setIsPublic] = useState(true)
  const [sending, setSending] = useState(false)
  const mine = momentsBy(db, me.id)

  useEffect(() => {
    if (open) {
      setName(suggestedName)
      setOpenerId(null)
    }
    // Reset only when the sheet opens for a new set of people.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, suggestedName])

  const create = async () => {
    const trimmed = name.trim()
    if (!trimmed || sending) return
    setSending(true)
    try {
    const id = newId('g')
    const created = await actConfirmed({
      type: 'createGroup',
      openerMomentId: openerId,
      at: Date.now(),
      space: {
        id, kind: 'group', name: trimmed, ownerId: me.id, memberIds: [me.id], invitedIds: invitees.map((person) => person.id),
        requestedIds: [], interestIds: interests, isPublic, createdAt: Date.now(),
      },
    })
    if (!created) return
    toast.success(`Invited ${invitees.map((person) => person.name).join(' and ')} to ${trimmed}`)
    onCreated()
    onClose()
    navigate(`/space/${id}`)
    } finally { setSending(false) }
  }

  return (
    <Sheet
      open={open}
      onClose={() => { if (!sending) onClose() }}
      title="Start a group"
      desktop="center"
      footer={
        <Button full icon={Send} disabled={sending || !name.trim() || invitees.length < 2} onClick={() => void create()}>
          {sending ? 'Sending invitations…' : `Send ${invitees.length} invitations`}
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <AvatarStack profiles={[me, ...invitees]} size={40} max={6} />
          <p className="text-ink-muted">You, {invitees.map((person) => person.name).join(', ')}</p>
        </div>

        <label className="block">
          <span className="font-semibold">Group name</span>
          <input
            value={name}
            maxLength={NAME_LIMIT}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 focus:border-lavender-ink focus:outline-none"
          />
        </label>

        <div>
          <p className="font-semibold">{everyone.length > 0 ? 'What you all share' : 'What you share with them'}</p>
          {interests.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {interests.map((id) => (
                <InterestTag key={id} id={id} />
              ))}
            </div>
          ) : (
            <p className="mt-1 text-sm text-ink-muted">Nothing in common yet. The group can still find its own thing.</p>
          )}
        </div>

        {mine.length > 0 && (
          <fieldset>
            <legend className="font-semibold">Open with one of your moments (optional)</legend>
            <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
              {mine.map((moment) => {
                const chosen = openerId === moment.id
                return (
                  <button
                    key={moment.id}
                    type="button"
                    aria-pressed={chosen}
                    aria-label={`Open with your moment at ${moment.place}`}
                    onClick={() => setOpenerId(chosen ? null : moment.id)}
                    className={`shrink-0 rounded-2xl border-[3px] p-0.5 ${chosen ? 'border-lavender-ink' : 'border-transparent'}`}
                  >
                    <img src={photoUrl(moment.photo, 144, 144)} alt="" className="size-[72px] rounded-xl object-cover" />
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}

        <label className="flex items-start gap-3">
          <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} className="mt-1 size-5 accent-[var(--color-lavender-ink)]" />
          <span>
            <span className="block font-semibold">Let others ask to join</span>
            <span className="block text-sm text-ink-muted">The group shows on the People map. You approve each request.</span>
          </span>
        </label>
      </div>
    </Sheet>
  )
}
