import { MomentDiscussion } from './MomentDiscussion'
import { TaggedFriends } from './TaggedFriends'
import { ConnectionTip } from './ConnectionTip'
import { Bookmark, MapPin, MessageCircle, Network } from 'lucide-react'
import { Link } from 'react-router'
import type { Moment } from '../data/types'
import { act } from '../lib/act'
import { momentGraphHref, useMomentSheet } from '../features/explore/useExplore'
import { useNow } from '../lib/hooks'
import { getProfile, isSaved, pairSpace } from '../lib/selectors'
import { useDb, useMe } from '../lib/store'
import { timeAgo } from '../lib/time'
import { momentCta } from './momentCta'
import { SharedLine } from './SharedLine'
import { Avatar } from './ui/Avatar'
import { buttonClass, IconButton } from './ui/Button'
import { InterestTag } from './ui/Chip'
import { Photo } from './ui/Photo'
import { toast } from './ui/Toast'

interface MomentCardProps {
  moment: Moment
  eager?: boolean
}

export function toggleSave(userId: string, moment: Moment, wasSaved: boolean): void {
  const saved = act({ type: 'toggleSave', userId, momentId: moment.id })
  if (!saved) return
  const undo = { label: 'Undo', run: () => act({ type: 'toggleSave', userId, momentId: moment.id }) }
  if (wasSaved) toast.info('Removed from your saved moments', undo)
  else toast.success('Saved to your moments', undo)
}

/** The two round buttons that end a moment's actions: save it, and see it on the map. */
export function SaveAndMapButtons({ moment }: { moment: Moment }) {
  const db = useDb()
  const me = useMe()
  const saved = isSaved(db, me.id, moment.id)
  return (
    <>
      <IconButton icon={Bookmark} label={saved ? 'Remove from saved' : 'Save moment'} active={saved} aria-pressed={saved} onClick={() => toggleSave(me.id, moment, saved)} />
      <Link to={momentGraphHref(moment)} aria-label="See on map" title="See on map" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface hover:bg-canvas">
        <Network size={20} strokeWidth={1.9} aria-hidden />
      </Link>
    </>
  )
}

/** Feed card: who, where, the photo, why it is relevant to you, and one clear next step. */
export function MomentCard({ moment, eager = false }: MomentCardProps) {
  const db = useDb()
  const me = useMe()
  const now = useNow()
  const sheet = useMomentSheet()
  const owner = getProfile(db, moment.ownerId)
  if (!owner) return null
  const cta = momentCta(db, me.id, moment)
  const space = pairSpace(db, me.id, owner.id)

  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-soft">
      <header className="flex items-center gap-3 p-3.5">
        <Link to={`/profile/${owner.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-full">
          <Avatar profile={owner} size={40} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{owner.id === me.id ? 'You' : owner.name}</span>
            <span className="flex items-center gap-1 truncate text-sm text-ink-muted">
              <MapPin size={14} className="shrink-0" aria-hidden />
              <span className="truncate">
                {moment.place} · {moment.neighborhood}
              </span>
            </span>
          </span>
        </Link>
        {space && (
          <Link to={`/space/${space.id}`} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-star-soft px-3 text-sm font-semibold text-star-ink hover:brightness-95">
            <MessageCircle size={15} aria-hidden /> Connected
          </Link>
        )}
      </header>
      <button type="button" className="block w-full" onClick={() => sheet.open(moment.id)} aria-label={`Open ${owner.name}'s moment at ${moment.place}`}>
        <Photo photo={moment.photo} alt={`${moment.place}: ${moment.caption}`} width={480} ratio={4 / 3} eager={eager} />
      </button>
      <div className="flex flex-1 flex-col gap-3 p-3.5">
        <p>{moment.caption}</p>
        <TaggedFriends moment={moment} />
        <div className="mt-2"><MomentDiscussion key={me.id} moment={moment} compact /></div>
        {owner.id !== me.id && <SharedLine mine={me.interestIds} theirs={moment.interestIds} />}
        {cta?.hint && (
          // Below the button on phones, so the first one stays above the bottom navigation.
          <div className="max-md:order-last"><ConnectionTip hint={cta.hint} action={cta.hintAction} /></div>
        )}
        <div className="mt-auto flex items-center gap-2 pt-1">
          {cta?.to ? (
            <Link to={cta.to} className={`${buttonClass({ variant: cta.variant })} flex-1`}>
              <cta.icon size={18} aria-hidden /> {cta.label}
            </Link>
          ) : (
            <span className="flex min-h-11 flex-1 items-center rounded-full bg-canvas px-4 text-sm font-semibold text-ink-muted">Your moment</span>
          )}
          <SaveAndMapButtons moment={moment} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {moment.interestIds.map((id) => <InterestTag key={id} id={id} />)}
        </div>
        <p className="text-sm text-ink-muted">{timeAgo(moment.createdAt, now)}</p>
      </div>
    </article>
  )
}
