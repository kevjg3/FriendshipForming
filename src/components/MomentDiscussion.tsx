import { useState } from 'react'
import { Heart, PartyPopper, ThumbsUp } from 'lucide-react'
import type { Moment } from '../data/types'
import { act, actConfirmed } from '../lib/act'
import { getProfile, isBlocked } from '../lib/selectors'
import { newId, useDb, useUserId } from '../lib/store'
import { Button } from './ui/Button'

const choices = { Like: ThumbsUp, Love: Heart, Celebrate: PartyPopper } as const

export function MomentDiscussion({ moment }: { moment: Moment }) {
  const db = useDb()
  const userId = useUserId()
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  if (isBlocked(db, userId, moment.ownerId)) return null

  const visible = (row: { momentId: string; userId: string }) =>
    row.momentId === moment.id && !isBlocked(db, userId, row.userId)
  const reactions = db.reactions.filter(visible)
  const comments = db.comments.filter(visible).sort((a, b) => a.createdAt - b.createdAt)

  return <section aria-label="Reactions and comments" className="space-y-3">
    <div className="flex flex-wrap gap-2">
      {(Object.keys(choices) as (keyof typeof choices)[]).map(kind => {
        const matching = reactions.filter(r => r.kind === kind)
        const selected = matching.some(r => r.userId === userId)
        return <Button key={kind} size="sm" icon={choices[kind]} variant={selected ? 'primary' : 'secondary'}
          aria-pressed={selected} onClick={() => act({ type: 'react', reaction: { userId, momentId: moment.id, kind }, remove: selected })}>
          {kind} {matching.length}
        </Button>
      })}
    </div>
    <h3 className="font-semibold">Comments ({comments.length})</h3>
    {comments.length > 0 && <ul className="space-y-2">
      {comments.map(comment => <li key={comment.id} className="break-words text-sm">
        <strong>{getProfile(db, comment.userId)?.name ?? 'Member'}</strong>
        <p className="whitespace-pre-wrap">{comment.body}</p>
      </li>)}
    </ul>}
    <form className="flex items-end gap-2" onSubmit={async event => {
      event.preventDefault()
      if (sending || !draft.trim()) return
      setSending(true)
      const saved = await actConfirmed({ type: 'comment', comment: {
        id: newId('comment'), momentId: moment.id, userId, body: draft.trim(), createdAt: Date.now(),
      } })
      if (saved) setDraft('')
      setSending(false)
    }}>
      <textarea aria-label="Add a comment" placeholder="Add a comment…" rows={2} maxLength={500} disabled={sending}
        className="min-w-0 flex-1 rounded-xl border border-line bg-surface p-2 text-sm"
        value={draft} onChange={event => setDraft(event.target.value)} />
      <Button type="submit" size="sm" disabled={sending || !draft.trim()}>Post comment</Button>
    </form>
  </section>
}
