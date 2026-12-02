import { useState } from 'react'
import { Heart, MessageCircle, PartyPopper, ThumbsUp, Trash2 } from 'lucide-react'
import type { Moment } from '../data/types'
import { act, actConfirmed } from '../lib/act'
import { getProfile, isBlocked } from '../lib/selectors'
import { newId, useDb, useUserId } from '../lib/store'
import { Sheet } from './ui/Sheet'
import { Button } from './ui/Button'

const choices = { Like: ThumbsUp, Love: Heart, Celebrate: PartyPopper } as const

export function MomentDiscussion({ moment, compact = false }: { moment: Moment; compact?: boolean }) {
  const db = useDb()
  const userId = useUserId()
  const [draft, setDraft] = useState('')
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)
  if (isBlocked(db, userId, moment.ownerId)) return null

  const visible = (row: { momentId: string; userId: string }) =>
    row.momentId === moment.id && !isBlocked(db, userId, row.userId)
  const reactions = db.reactions.filter(visible)
  const comments = db.comments.filter(visible).sort((a, b) => a.createdAt - b.createdAt)

  const thread = <div className="space-y-3">
    {comments.length > 0 && <ul className="space-y-2">
      {comments.map(comment => <li key={comment.id} className="break-words text-sm">
        <div className="flex items-center justify-between gap-2"><strong>{getProfile(db, comment.userId)?.name ?? 'Member'}</strong>
          {(comment.userId === userId || moment.ownerId === userId) && <Button variant="ghost" size="sm" icon={Trash2}
            aria-label="Delete comment" title="Delete comment"
            onClick={() => act({ type: 'deleteComment', commentId: comment.id, userId })} />}
        </div>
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
  </div>

  return <section aria-label="Reactions and comments" className={compact ? undefined : "space-y-3"}>
    <div className="flex flex-wrap gap-1.5">
      {(Object.keys(choices) as (keyof typeof choices)[]).map(kind => {
        const matching = reactions.filter(r => r.kind === kind)
        const selected = matching.some(r => r.userId === userId)
        return <Button key={kind} size="sm" icon={choices[kind]} variant={selected ? 'primary' : 'secondary'}
          title={kind} aria-label={`${kind} ${matching.length}`} aria-pressed={selected} onClick={() => act({ type: 'react', reaction: { userId, momentId: moment.id, kind }, remove: selected })}>
          {!compact && kind} {matching.length}
        </Button>
      })}
      {/* Set apart from the reactions, and worded, so it does not read as a fourth reaction. */}
      {compact && <Button size="sm" variant="ghost" icon={MessageCircle} className="ml-auto !px-2"
        aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {comments.length === 0 ? 'Comment' : `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}`}
      </Button>}
    </div>
    {compact ? open && <Sheet open onClose={() => setOpen(false)} title={`Comments (${comments.length})`}>{thread}</Sheet> : <>
      <h3 className="font-semibold">Comments ({comments.length})</h3>
      {thread}
    </>}
  </section>
}
