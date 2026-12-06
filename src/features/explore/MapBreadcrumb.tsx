import { ArrowLeft, Images, Users } from 'lucide-react'
import { Segmented } from '../../components/ui/Segmented'
import { useIsDesktop } from '../../lib/hooks'
import { formatInterests } from '../../lib/interests'
import { MAX_MAP_INTERESTS, useExplore, type GraphView } from './useExplore'

export type InsideView = Exclude<GraphView, 'interests'>

const INSIDE_VIEWS = [
  { value: 'moments', label: 'Moments', icon: Images },
  { value: 'people', label: 'People', icon: Users },
] as const

/* Text only on a phone, so the bar fits beside the zoom buttons. */
const PHONE_INSIDE_VIEWS = INSIDE_VIEWS.map(({ value, label }) => ({ value, label }))

/**
 * Where you are once you have gone into an interest: back out to every interest, the interest you
 * are in, and whether you are looking at its moments or its people. The interest map itself has
 * no bar, so it reads as the starting point rather than one of three equal tabs.
 */
export function MapBreadcrumb({ view }: { view: InsideView }) {
  const explore = useExplore()
  const isDesktop = useIsDesktop()
  const where = explore.interests.length > 0 ? formatInterests(explore.interests, MAX_MAP_INTERESTS) : 'Everyone'

  return (
    <nav aria-label="Where you are on the map" className="absolute top-3 right-16 left-3 z-10 flex min-w-0 items-center gap-2">
      <button
        type="button"
        // Keep the interest selected, so its card is open again when you land back on the interest map.
        onClick={() => explore.set({ view: 'interests', focus: null })}
        aria-label="Back to all interests"
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface pr-3.5 pl-3 text-sm font-semibold text-ink shadow-soft hover:bg-canvas"
      >
        <ArrowLeft size={17} aria-hidden />
        <span className="hidden md:inline">All interests</span>
      </button>
      <p className="min-w-0 truncate rounded-full bg-surface px-3 py-2 text-sm font-semibold text-ink shadow-soft" title={where} aria-live="polite">
        {where}
      </p>
      <div className="shrink-0">
        <Segmented
          label="Show"
          size="sm"
          value={view}
          options={isDesktop ? INSIDE_VIEWS : PHONE_INSIDE_VIEWS}
          onChange={(next: InsideView) => explore.set({ view: next, focus: null })}
        />
      </div>
    </nav>
  )
}
