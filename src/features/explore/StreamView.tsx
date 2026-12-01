import { MomentDiscussion } from '../../components/MomentDiscussion'
import { TaggedFriends } from '../../components/TaggedFriends'
import { NoMomentsState } from '../../components/NoMomentsState'
import { Bookmark, ChevronDown, ChevronUp, MapPin, Network, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toggleSave } from '../../components/MomentCard'
import { momentCta } from '../../components/momentCta'
import { SharedLine } from '../../components/SharedLine'
import { Avatar } from '../../components/ui/Avatar'
import { buttonClass, IconButton } from '../../components/ui/Button'
import type { Moment } from '../../data/types'
import { photoUrl } from '../../lib/photo'
import { discoverMoments, getProfile, isSaved } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { momentGraphHref, useExplore, useMomentSheet } from './useExplore'

const SLIDE_WIDTH = 900
const SLIDE_HEIGHT = 1500

function StreamSlide({ moment, eager }: { moment: Moment; eager: boolean }) {
  const db = useDb()
  const me = useMe()
  const sheet = useMomentSheet()
  const owner = getProfile(db, moment.ownerId)
  if (!owner) return null
  const saved = isSaved(db, me.id, moment.id)
  const cta = momentCta(db, me.id, moment)

  return (
    <section className="h-full snap-start snap-always md:py-4" aria-label={`${owner.name} at ${moment.place}`}>
      <div className="relative mx-auto h-full overflow-hidden bg-sky md:max-w-[440px] md:rounded-3xl md:shadow-lift">
        <img
          src={photoUrl(moment.photo, SLIDE_WIDTH, SLIDE_HEIGHT)}
          alt={`${moment.place}: ${moment.caption}`}
          loading={eager ? 'eager' : 'lazy'}
          draggable={false}
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-x-3 bottom-3 max-h-[calc(100%-1.5rem)] overflow-y-auto rounded-2xl bg-surface p-4 shadow-lift">
          <div className="flex items-center gap-3">
            <Link to={`/profile/${owner.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-full">
              <Avatar profile={owner} size={40} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{owner.name}</span>
                <span className="flex items-center gap-1 text-sm text-ink-muted">
                  <MapPin size={14} className="shrink-0" aria-hidden />
                  <span className="truncate">
                    {moment.place} · {moment.neighborhood}
                  </span>
                </span>
              </span>
            </Link>
          </div>
          <button type="button" className="mt-2 block text-left" onClick={() => sheet.open(moment.id)}>
            {moment.caption}
          </button>
          <TaggedFriends moment={moment} />
          <SharedLine mine={me.interestIds} theirs={moment.interestIds} className="mt-2" />
        <div className="mt-2"><MomentDiscussion key={me.id} moment={moment} compact /></div>
          <div className="mt-3 flex items-center gap-2">
            {cta?.to && (
              <Link to={cta.to} className={`${buttonClass({ variant: cta.variant })} flex-1`}>
                <cta.icon size={18} aria-hidden /> {cta.label}
              </Link>
            )}
            <IconButton icon={Bookmark} label={saved ? 'Remove from saved' : 'Save moment'} active={saved} aria-pressed={saved} onClick={() => toggleSave(me.id, moment, saved)} />
            <Link to={momentGraphHref(moment)} aria-label="See on map" title="See on map" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface hover:bg-canvas">
              <Network size={20} strokeWidth={1.9} aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * One discoverable moment at a time, best match first. Swipe on a phone;
 * use the arrow keys or the buttons on a laptop.
 */
export function StreamView() {
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const scroller = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)

  const moments = discoverMoments(db, me, explore.interests)
  const filterKey = explore.interests.join(',')

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
    setIndex(0)
  }, [filterKey])

  const go = (delta: number) => {
    const element = scroller.current
    if (!element) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollBy({ top: delta * element.clientHeight, behavior: reduce ? 'auto' : 'smooth' })
  }

  if (moments.length === 0) {
    return (
      <div className="flex h-full items-center p-4">
        <NoMomentsState interests={explore.interests} onClear={() => explore.set({ interests: [] })} />
      </div>
    )
  }

  return (
    <div className="relative h-full">
      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label="Stream of moments. Use the up and down arrow keys to move."
        className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto outline-none focus-visible:ring-2 focus-visible:ring-lavender-ink focus-visible:ring-inset"
        onScroll={(event) => setIndex(Math.round(event.currentTarget.scrollTop / Math.max(1, event.currentTarget.clientHeight)))}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return
          if (event.key === 'ArrowDown' || event.key === 'PageDown') {
            event.preventDefault()
            go(1)
          } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
            event.preventDefault()
            go(-1)
          }
        }}
      >
        {moments.map((moment, position) => (
          <StreamSlide key={moment.id} moment={moment} eager={position < 2} />
        ))}
      </div>
      <p className="pointer-events-none absolute top-3 right-3 rounded-full bg-surface px-3 py-1 text-sm font-semibold tabular-nums shadow-soft md:top-7 md:right-[calc(50%-270px)]" aria-live="polite">
        {Math.min(index + 1, moments.length)} of {moments.length}
      </p>
      {moments.length > 1 && index >= moments.length - 1 && (
        <button type="button" className={`${buttonClass({ variant: 'secondary', size: 'sm' })} absolute top-3 left-3 md:top-7 md:left-[calc(50%-208px)]`} onClick={() => {
          scroller.current?.scrollTo({ top: 0, behavior: 'instant' })
          scroller.current?.focus({ preventScroll: true })
        }}>
          <RotateCcw size={16} aria-hidden /> Back to first moment
        </button>
      )}
      <div className="absolute top-1/2 right-[calc(50%-290px)] hidden -translate-y-1/2 flex-col gap-2 md:flex">
        <IconButton icon={ChevronUp} label="Previous moment" disabled={index === 0} onClick={() => go(-1)} />
        <IconButton icon={ChevronDown} label="Next moment" disabled={index >= moments.length - 1} onClick={() => go(1)} />
      </div>
    </div>
  )
}
