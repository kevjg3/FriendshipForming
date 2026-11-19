import { Clapperboard, Heart, LayoutGrid, Network, Search, X } from 'lucide-react'
import { demoMenu } from '../../app/ui'
import { JourneyGuide } from '../../components/JourneyGuide'
import { Logo } from '../../app/Logo'
import { Avatar } from '../../components/ui/Avatar'
import { InterestChip } from '../../components/ui/Chip'
import { Segmented } from '../../components/ui/Segmented'
import { formatInterests, rootOf } from '../../lib/interests'
import { rankedRoots } from '../../lib/selectors'
import { getMode, useDb, useMe } from '../../lib/store'
import { useExplore, type ExploreMode } from './useExplore'

/** Interest chips shown before "All interests": a short row, so the views and the moments come first. */
const MAX_CHIPS = 6

const MODES = [
  { value: 'feed', label: 'Feed', icon: LayoutGrid },
  { value: 'constellation', label: 'Map', icon: Network },
  { value: 'stream', label: 'Stream', icon: Clapperboard },
] as const

/**
 * One line under the switch saying what the open view is for. The Feed has none: its first line
 * already says what it picked and why, and on a phone the room goes to the first moment.
 */
const MODE_CAPTIONS: Record<ExploreMode, string | null> = {
  feed: null,
  constellation: 'See how interests overlap. Drag one onto another.',
  stream: 'One photo at a time. Swipe, or use the arrow keys.',
}

/* Text only on a phone, so the switch fits beside the mark and your avatar. */
const PHONE_MODES = MODES.map(({ value, label }) => ({ value, label }))

/**
 * Explore's controls. The interest chips are the same selection the constellation shows as a
 * merged pair, so choosing two chips is the tap alternative to dragging two clusters together.
 */
export function ExploreHeader() {
  const me = useMe()
  const explore = useExplore()
  const db = useDb()
  const selectedRoots = new Set(explore.interests.map(rootOf))
  // Interests in use here, yours first; anything selected stays visible even if it is not in the top few.
  const chipIds = [...new Set([...explore.interests.map(rootOf).filter((id): id is string => Boolean(id)), ...rankedRoots(db, me)])].slice(0, MAX_CHIPS)
  const forYou = explore.interests.length === 0
  const demo = getMode() === 'demo'

  return (
    <header className="shrink-0 bg-canvas pt-safe">
      {/* Phone: one row for the mark, the view switch and your account; chips below. */}
      <div className="flex items-center gap-2.5 px-4 pt-3 md:gap-3 md:px-6">
        <span className="shrink-0 md:hidden">
          <Logo size={34} />
        </span>
        <h1 className="sr-only font-display text-4xl leading-none md:not-sr-only">Explore</h1>
        {demo && (
          <button
            type="button"
            onClick={demoMenu.open}
            title="Sample people and posts, saved only in this browser"
            className="hidden rounded-full border border-dashed border-ink/30 px-2.5 py-1 text-[12px] font-semibold text-ink-muted hover:bg-surface md:inline-block"
          >
            Demo data
          </button>
        )}
        <div className="ml-auto hidden md:block">
          <Segmented label="Explore view" value={explore.mode} options={MODES} onChange={(mode: ExploreMode) => explore.set({ mode })} />
        </div>
        <div className="min-w-0 flex-1 md:hidden">
          <Segmented label="Explore view" value={explore.mode} options={PHONE_MODES} onChange={(mode: ExploreMode) => explore.set({ mode })} full size="sm" />
        </div>
        <button
          type="button"
          onClick={demoMenu.open}
          aria-label={demo ? `Viewing as ${me.name}, demo data. Open demo controls` : 'Your account'}
          className="relative shrink-0 rounded-full md:hidden"
        >
          <Avatar profile={me} size={36} />
          {demo && (
            <span aria-hidden className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border border-dashed border-ink/40 bg-canvas px-1 text-[11px] leading-tight font-semibold text-ink-muted">
              Demo
            </span>
          )}
        </button>
      </div>
      {/* The map's line is laptop-only: on a phone the first-visit tip says it, and the map needs the height. */}
      {MODE_CAPTIONS[explore.mode] && (
        <p className={`mx-4 mt-1.5 text-sm text-ink-muted md:mx-6 ${explore.mode === 'constellation' ? 'hidden md:block' : ''}`}>{MODE_CAPTIONS[explore.mode]}</p>
      )}
      <div className="mx-4 mt-2 empty:hidden md:mx-6">
        {/* On the map the guide folds into a pill, so the canvas keeps the room. */}
        <JourneyGuide key={explore.mode === 'constellation' ? 'map' : 'list'} compact={explore.mode === 'constellation'} pickedInterest={explore.interests.length > 0} onPickInterest={() => explore.openBrowser('all')} />
      </div>
      <div className="flex items-center gap-2 px-3 py-2 md:px-6">
        <div className="no-scrollbar flex items-center gap-2 min-w-0 flex-1 overflow-x-auto py-1" role="group" aria-label="Filter by interest">
          <button
            type="button"
            aria-pressed={forYou}
            onClick={() => explore.set({ interests: [], focus: null })}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 text-sm font-semibold ${forYou ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface text-ink hover:bg-canvas'}`}
          >
            <Heart size={15} aria-hidden /> For you
          </button>
          {chipIds.map((id) => (
            <InterestChip key={id} id={id} selected={selectedRoots.has(id)} onToggle={explore.toggleInterest} />
          ))}
          {explore.interests.length === 2 && (
            <button
              type="button"
              onClick={() => explore.set({ interests: [], focus: null })}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-lavender-soft px-3.5 text-sm font-semibold text-lavender-ink hover:brightness-95"
            >
              <X size={15} aria-hidden /> Separate {formatInterests(explore.interests)}
            </button>
          )}
        </div>
        {/* Icon-only on a phone, so a selected chip is never hidden behind it. */}
        <button
          type="button"
          onClick={() => explore.openBrowser('all')}
          aria-label="Browse all interests"
          className="inline-flex size-10 shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-dashed border-ink/30 bg-surface text-sm font-semibold text-ink hover:bg-canvas md:size-auto md:min-h-10 md:px-3.5"
        >
          <Search size={15} aria-hidden /> <span className="hidden md:inline">Browse all interests</span>
        </button>
      </div>
    </header>
  )
}
