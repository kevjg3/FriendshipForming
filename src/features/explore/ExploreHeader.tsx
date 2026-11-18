import { Clapperboard, Heart, LayoutGrid, Network, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { demoMenu } from '../../app/ui'
import { Logo } from '../../app/Logo'
import { Avatar } from '../../components/ui/Avatar'
import { InterestChip } from '../../components/ui/Chip'
import { Segmented } from '../../components/ui/Segmented'
import { formatInterests, rootOf } from '../../lib/interests'
import { rankedRoots } from '../../lib/selectors'
import { getMode, useDb, useMe } from '../../lib/store'
import { useExplore, type ExploreMode } from './useExplore'

/** Interest chips shown before "All interests". */
const MAX_CHIPS = 10

const MODES = [
  { value: 'constellation', label: 'Constellation', icon: Network },
  { value: 'feed', label: 'Feed', icon: LayoutGrid },
  { value: 'stream', label: 'Stream', icon: Clapperboard },
] as const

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
  const guideKey = `moment.guide-dismissed.${me.id}`
  const [dismissed, setDismissed] = useState(() => { try { return localStorage.getItem(guideKey) === 'yes' } catch { return false } })
  const dismissGuide = () => {
    setDismissed(true)
    try { localStorage.setItem(guideKey, 'yes') } catch { /* Guide may show again next time. */ }
  }
  // Picking an interest is the guide's first step: once someone has done it, the guide has done its job.
  const pickedInterest = explore.interests.length > 0
  useEffect(() => {
    if (pickedInterest && !dismissed) dismissGuide()
    // dismissGuide only writes state and storage; re-running for it would change nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedInterest, dismissed])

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
      {!dismissed && explore.mode === 'constellation' && <div className="mx-4 mt-2 flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-sm text-ink-muted md:mx-6">
        <p className="flex-1"><strong className="text-ink">Start with something you love.</strong> Pick an interest, open a moment, then connect with one of yours.</p>
        <button type="button" aria-label="Dismiss getting started guide" className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-canvas" onClick={dismissGuide}><X size={18} aria-hidden /></button>
      </div>}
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
        <button
          type="button"
          onClick={() => explore.openBrowser('all')}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-dashed border-ink/30 bg-surface px-3.5 text-sm font-semibold text-ink hover:bg-canvas"
        >
          <Search size={15} aria-hidden /> Browse all interests
        </button>
      </div>
    </header>
  )
}
