import { Clapperboard, Heart, LayoutGrid, Network, Search, X } from 'lucide-react'
import { demoMenu } from '../../app/ui'
import { Logo } from '../../app/Logo'
import { Avatar } from '../../components/ui/Avatar'
import { InterestChip } from '../../components/ui/Chip'
import { Segmented } from '../../components/ui/Segmented'
import { formatInterests, rootOf } from '../../lib/interests'
import { rankedRoots } from '../../lib/selectors'
import { getMode, useDb, useMe } from '../../lib/store'
import { interestBrowser } from '../../app/ui'
import { useExplore, type ExploreMode } from './useExplore'

/** Interest chips shown before "All interests". */
const MAX_CHIPS = 10

const MODES = [
  { value: 'constellation', label: 'Constellation', icon: Network },
  { value: 'feed', label: 'Feed', icon: LayoutGrid },
  { value: 'stream', label: 'Stream', icon: Clapperboard },
] as const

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

  return (
    <header className="shrink-0 border-b border-line bg-canvas pt-safe">
      <div className="flex items-center gap-3 px-4 pt-3 md:px-6">
        <span className="flex items-center gap-2 md:hidden">
          <Logo size={32} />
          <span className="font-display text-2xl">Moment</span>
        </span>
        <h1 className="hidden font-display text-3xl md:block">Explore</h1>
        {getMode() === 'demo' && (
          <button
            type="button"
            onClick={demoMenu.open}
            title="Sample people and posts, saved only in this browser"
            className="rounded-full border border-dashed border-ink/30 px-2.5 py-1 text-[12px] font-semibold text-ink-muted hover:bg-surface"
          >
            Demo data
          </button>
        )}
        <div className="ml-auto hidden md:block">
          <Segmented label="Explore view" value={explore.mode} options={MODES} onChange={(mode: ExploreMode) => explore.set({ mode })} />
        </div>
        <button type="button" onClick={demoMenu.open} aria-label={getMode() === 'live' ? 'Your account' : `Viewing as ${me.name}. Open demo controls`} className="ml-auto rounded-full md:hidden">
          <Avatar profile={me} size={36} />
        </button>
      </div>
      <div className="px-4 pt-3 md:hidden">
        <Segmented label="Explore view" value={explore.mode} options={MODES} onChange={(mode: ExploreMode) => explore.set({ mode })} full size="sm" />
      </div>
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4 py-3 md:px-6" role="group" aria-label="Filter by interest">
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
        <button
          type="button"
          onClick={interestBrowser.open}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-dashed border-ink/30 bg-surface px-3.5 text-sm font-semibold text-ink hover:bg-canvas"
        >
          <Search size={15} aria-hidden /> All interests
        </button>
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
    </header>
  )
}
