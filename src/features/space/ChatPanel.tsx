import { ArrowDown, CalendarPlus, Paperclip, Send } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Avatar } from '../../components/ui/Avatar'
import { Button, IconButton } from '../../components/ui/Button'
import { Photo } from '../../components/ui/Photo'
import type { Message, Moment, Space } from '../../data/types'
import { act, actConfirmed } from '../../lib/act'
import { rootsOf } from '../../lib/interests'
import type { Presence } from '../../lib/presence'
import { addableMoments, getMoment, getProfile, isBlocked, planFor, spaceMessages, spaceMoments, stopsFor } from '../../lib/selectors'
import { getMode, newId, useDb, useMe } from '../../lib/store'
import { hasOlderMessages, loadOlderMessages } from '../../lib/live/backend'
import { clockTime } from '../../lib/time'
import { useMomentSheet } from '../explore/useExplore'
import { AddMomentSheet } from './AddMomentSheet'
import { addMomentToPlan } from './planActions'

interface ChatPanelProps {
  space: Space
  presence: Presence
  /** Changing this puts the cursor in the message box (after "Say hi"). */
  focusKey?: number
}

const MESSAGE_LIMIT = 500
const MAX_STARTERS = 3

const STARTER_BY_INTEREST: Record<string, string> = {
  books: 'What are you reading right now?',
  coffee: "What's your usual order?",
  food: 'Best thing you ate this month?',
  music: "What's been on repeat for you?",
  art: 'Seen anything good lately?',
}

/** Openers built from what the people in this space actually share, so nobody stares at a blank box. */
function starters(space: Space, othersMoments: Moment[]): string[] {
  const fromMoments = othersMoments.slice(0, 2).map((moment) => `I'd love to hear about ${moment.place}!`)
  const fromInterests = rootsOf(space.interestIds).map((root) => STARTER_BY_INTEREST[root]).filter(Boolean)
  return [...fromMoments, ...fromInterests].slice(0, MAX_STARTERS)
}

/** Your own message can be deleted for everyone, after one confirming tap. */
function DeleteOwnMessage({ message }: { message: Message }) {
  const me = useMe()
  const [confirming, setConfirming] = useState(false)
  const preview = message.body ? `“${message.body.slice(0, 40)}${message.body.length > 40 ? '…' : ''}”` : 'your shared moment'
  if (!confirming) {
    return (
      <button type="button" className="rounded px-1 text-[13px] font-semibold hover:text-danger focus-visible:text-danger" aria-label={`Delete your message ${preview}`} onClick={() => setConfirming(true)}>
        Delete
      </button>
    )
  }
  return (
    <span role="group" aria-label="Delete this message for everyone?" className="flex items-center gap-1 text-[13px]">
      <span className="text-ink">Delete for everyone?</span>
      <button type="button" className="rounded px-1 font-semibold text-danger" onClick={() => void actConfirmed({ type: 'deleteMessage', messageId: message.id, userId: me.id }, "Couldn't delete that message.")}>
        Delete
      </button>
      <button type="button" className="rounded px-1 font-semibold" onClick={() => setConfirming(false)}>Cancel</button>
    </span>
  )
}

function MomentAttachment({ moment, space, mine }: { moment: Moment; space: Space; mine: boolean }) {
  const db = useDb()
  const sheet = useMomentSheet()
  const plan = planFor(db, space.id)
  const planned = plan ? stopsFor(db, plan.id).some((stop) => stop.momentId === moment.id) : false
  return (
    <div className={`mt-1 w-56 overflow-hidden rounded-2xl border bg-surface ${mine ? 'border-lavender' : 'border-line'}`}>
      <button type="button" className="block w-full text-left" onClick={() => sheet.open(moment.id)}>
        <Photo photo={moment.photo} alt={moment.caption} width={224} ratio={16 / 10} />
        <span className="block truncate px-3 pt-2 text-sm font-semibold">{moment.place}</span>
        <span className="block truncate px-3 text-[13px] text-ink-muted">{moment.neighborhood}</span>
      </button>
      <div className="p-2">
        <Button variant="ghost" size="sm" icon={CalendarPlus} disabled={planned} onClick={() => addMomentToPlan(space, moment)}>
          {planned ? 'In the plan' : 'Add to plan'}
        </Button>
      </div>
    </div>
  )
}

/** Chat inside a shared space. Messages can carry a moment, which can go straight into the plan. */
export function ChatPanel({ space, presence, focusKey = 0 }: ChatPanelProps) {
  const db = useDb()
  const me = useMe()
  const draftKey = `moment.chat-draft.${me.id}.${space.id}`
  const [text, setDraft] = useState(() => {
    try { return sessionStorage.getItem(draftKey)?.slice(0, MESSAGE_LIMIT) ?? '' } catch { return '' }
  })
  const setText = (value: string) => {
    setDraft(value)
    try {
      if (value) sessionStorage.setItem(draftKey, value)
      else sessionStorage.removeItem(draftKey)
    } catch { /* Chat still works when browser storage is unavailable. */ }
  }
  const nearBottom = useRef(true)
  const lastMessageId = useRef<string | undefined>(undefined)
  const [unread, setUnread] = useState(false)
  const [attaching, setAttaching] = useState(false)
  const [sending, setSending] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const historyHeight = useRef<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focusKey > 0) input.current?.focus()
  }, [focusKey])
  const messages = useMemo(() => spaceMessages(db, space.id), [db, space.id])
  // Messages newer than anything on screen when the chat opened rise in; history and older pages stay still.
  const [shownSince] = useState(() => messages.at(-1)?.createdAt ?? 0)
  const arriving = (message: Message) => (message.createdAt > shownSince ? 'msg-in' : '')
  const hasSpoken = messages.some((message) => !message.system && message.authorId === me.id)
  const othersMoments = spaceMoments(db, space.id).filter((moment) => moment.ownerId !== me.id)
  const typingNames = presence.typing.map((id) => getProfile(db, id)?.name).filter(Boolean)
  const blocked = space.kind === 'pair' && space.memberIds.some((id) => isBlocked(db, me.id, id))

  const scrollToLatest = () => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
    nearBottom.current = true
    setUnread(false)
    markRead()
  }

  const markRead = () => {
    if (document.visibilityState !== 'visible' || !nearBottom.current) return
    const at = messages.at(-1)?.createdAt
    const previous = db.readMarkers.find((marker) => marker.spaceId === space.id && marker.userId === me.id)?.lastReadAt ?? 0
    if (at && at > previous) act({ type: 'markRead', spaceId: space.id, userId: me.id, at })
  }
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') markRead() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [messages, me.id, space.id])

  useEffect(() => {
    const latest = messages.at(-1)
    if (historyHeight.current !== null && scroller.current) {
      scroller.current.scrollTop += scroller.current.scrollHeight - historyHeight.current
      historyHeight.current = null
      lastMessageId.current = latest?.id
      return
    }
    const changed = latest?.id !== lastMessageId.current
    const sentByMe = changed && latest?.authorId === me.id && !latest.system
    if (nearBottom.current || sentByMe) scrollToLatest()
    else if (changed) setUnread(true)
    lastMessageId.current = latest?.id
  }, [messages, typingNames.length, me.id])

  const send = async (body: string, momentId: string | null = null) => {
    if (sending || blocked) return
    const trimmed = body.trim().slice(0, MESSAGE_LIMIT)
    if (!trimmed && !momentId) return
    const message: Message = { id: newId('msg'), spaceId: space.id, authorId: me.id, body: trimmed, momentId, system: false, createdAt: Date.now() }
    setSending(true)
    try {
      if (await actConfirmed({ type: 'sendMessage', message })) setText('')
    } finally { setSending(false) }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void send(text)
    input.current?.focus()
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={scroller} onScroll={(event) => {
        const node = event.currentTarget
        nearBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 64
        if (nearBottom.current) { setUnread(false); markRead() }
      }} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" role="log" aria-label="Messages" aria-live="polite">
        {getMode() === 'live' && hasOlderMessages(space.id) && <div className="text-center"><Button variant="secondary" size="sm" disabled={loadingOlder} onClick={async () => {
          setLoadingOlder(true); setHistoryError('')
          historyHeight.current = scroller.current?.scrollHeight ?? null
          nearBottom.current = false
          try { await loadOlderMessages(space.id) } catch { setHistoryError('Older messages could not load. Please try again.'); historyHeight.current = null }
          finally { setLoadingOlder(false) }
        }}>{loadingOlder ? 'Loading…' : 'Load older messages'}</Button></div>}
        {historyError && <p role="alert" className="text-sm text-danger">{historyError}</p>}
        {messages.map((message) => {
          if (message.system) {
            return (
              <p key={message.id} className={`mx-auto w-fit max-w-full rounded-full bg-star-soft px-3 py-1 text-center text-sm font-medium text-star-ink ${arriving(message)}`}>
                {message.body}
              </p>
            )
          }
          const mine = message.authorId === me.id
          const author = getProfile(db, message.authorId)
          const moment = message.momentId ? getMoment(db, message.momentId) : undefined
          return (
            <div key={message.id} className={`flex items-end gap-2 ${mine ? 'flex-row-reverse origin-bottom-right' : 'origin-bottom-left'} ${arriving(message)}`}>
              {!mine && author && <Avatar profile={author} size={32} />}
              <div className={`flex min-w-0 max-w-[80%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
                {!mine && space.kind === 'group' && <span className="mb-0.5 text-[13px] font-semibold text-ink-muted">{author?.name}</span>}
                {message.body && (
                  <p className={`max-w-full rounded-2xl px-3.5 py-2 [overflow-wrap:anywhere] whitespace-pre-wrap ${mine ? 'rounded-br-md bg-lavender-soft' : 'rounded-bl-md border border-line bg-surface'}`}>
                    {message.body}
                  </p>
                )}
                {moment && <MomentAttachment moment={moment} space={space} mine={mine} />}
                <span className="mt-0.5 flex items-center gap-2 text-[12px] text-ink-muted">
                  <time dateTime={new Date(message.createdAt).toISOString()}>{clockTime(message.createdAt)}</time>
                  {mine && <DeleteOwnMessage message={message} />}
                </span>
              </div>
            </div>
          )
        })}
        {typingNames.length > 0 && (
          <p className="msg-in text-sm text-ink-muted">
            {typingNames.join(' and ')} {typingNames.length === 1 ? 'is' : 'are'} typing
            <span className="typing-dots" aria-hidden><span /><span /><span /></span>
          </p>
        )}
      </div>

      {unread && (
        <div className="flex justify-center py-2">
          <Button variant="secondary" size="sm" icon={ArrowDown} onClick={scrollToLatest}>
            New messages
          </Button>
        </div>
      )}

      {!hasSpoken && !blocked && (
        <div className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto px-4 pb-2" aria-label="Ways to start">
          {starters(space, othersMoments).map((starter) => (
            <button
              key={starter}
              type="button"
              className="min-h-9 shrink-0 rounded-full border border-line bg-surface px-3 text-sm font-medium hover:border-lavender"
              onClick={() => {
                setText(starter)
                input.current?.focus()
              }}
            >
              {starter}
            </button>
          ))}
        </div>
      )}

      {blocked && <p className="px-4 py-2 text-sm text-ink-muted" role="status">Messaging is unavailable while either person has blocked the other. Your previous conversation is still here.</p>}
      <form onSubmit={onSubmit} className="flex shrink-0 items-center gap-2 border-t border-line bg-canvas px-3 py-2 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]">
        <IconButton icon={Paperclip} label="Share one of your moments" disabled={blocked || sending} onClick={() => setAttaching(true)} />
        <label className="min-w-0 flex-1">
          <span className="sr-only">Message</span>
          <input
            ref={input}
            value={text}
            readOnly={sending || blocked}
            maxLength={MESSAGE_LIMIT}
            onChange={(event) => {
              setText(event.target.value)
              presence.sendTyping()
            }}
            placeholder="Write a message"
            autoComplete="off"
            enterKeyHint="send"
            className="min-h-11 w-full rounded-full border border-line bg-surface px-4 focus:border-lavender-ink focus:outline-none"
          />
        </label>
        <IconButton icon={Send} label={sending ? 'Sending message' : 'Send message'} type="submit" disabled={blocked || sending || !text.trim()} className="!border-transparent !bg-ink !text-canvas" />
      </form>

      <AddMomentSheet
        open={attaching}
        onClose={() => setAttaching(false)}
        title="Share a moment"
        hint="It appears in the chat, where anyone can add it to the plan."
        moments={[...spaceMoments(db, space.id).filter((moment) => moment.ownerId === me.id), ...addableMoments(db, space, me.id)]}
        onPick={(moment) => { void send(text, moment.id) }}
      />
    </div>
  )
}
