import { CalendarPlus, ChevronRight } from 'lucide-react'
import { forwardRef } from 'react'
import type { Space } from '../../data/types'
import { photoUrl } from '../../lib/photo'
import { getMoment, planFor, planIsLocked, planIsSet, stopsFor } from '../../lib/selectors'
import { useDb } from '../../lib/store'
import { formatTime } from '../../lib/time'

interface PlanTrayProps {
  space: Space
  /** A moment is being dragged somewhere on the canvas. */
  dragging: boolean
  /** The dragged moment is over the tray right now. */
  over: boolean
  /** The full plan is open beside the map: the tray only needs to be somewhere to drop moments. */
  planOpen?: boolean
  onOpen: () => void
}

export const TRAY_HEIGHT = 92

/**
 * The plan tray docked under the shared constellation. Dropping a moment here turns it into a stop
 * on the plan; the tray shows the stops so far and opens the full plan.
 */
export const PlanTray = forwardRef<HTMLDivElement, PlanTrayProps>(function PlanTray({ space, dragging, over, planOpen = false, onOpen }, ref) {
  const db = useDb()
  const plan = planFor(db, space.id)
  const stops = plan ? stopsFor(db, plan.id) : []
  const set = plan ? planIsSet(plan, space) : false
  const locked = plan ? planIsLocked(plan) : false
  const border = over ? 'border-lavender-ink bg-lavender-soft' : dragging ? 'border-lavender border-dashed bg-surface' : 'border-line bg-surface'

  return (
    <div
      ref={ref}
      style={{ height: TRAY_HEIGHT }}
      className={`absolute inset-x-3 bottom-3 z-10 flex items-center gap-3 rounded-card border-2 px-3 shadow-lift transition-colors md:inset-x-5 md:bottom-5 ${border}`}
    >
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${set ? 'bg-star text-sky' : 'bg-lavender-soft text-lavender-ink'}`}>
        <CalendarPlus size={20} aria-hidden />
      </span>
      {over ? (
        <p className="flex-1 font-semibold text-lavender-ink">Release to add it to the plan</p>
      ) : planOpen ? (
        <p className="min-w-0 flex-1">
          <span className="block font-semibold">{locked ? (set ? 'Plan is set' : 'Waiting on answers') : dragging ? 'Drop it here to plan it' : 'Add to the plan'}</span>
          <span className="block truncate text-sm text-ink-muted">{locked ? 'Choose a change in the plan to add stops.' : 'Drag a moment down here to add it as a stop.'}</span>
        </p>
      ) : stops.length === 0 ? (
        <p className="min-w-0 flex-1">
          <span className="block font-semibold">{dragging ? 'Drop it here to plan it' : 'Plan tray'}</span>
          <span className="block truncate text-sm text-ink-muted">Drag a moment down here, or select one and choose “Add to plan”.</span>
        </p>
      ) : (
        <ol className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto" aria-label="Stops in the plan">
          {stops.map((stop) => {
            const moment = stop.momentId ? getMoment(db, stop.momentId) : undefined
            return (
              <li key={stop.id} className="pop-in flex shrink-0 items-center gap-2 rounded-full border border-line bg-canvas py-1 pr-3 pl-1">
                {moment ? (
                  <img src={photoUrl(moment.photo, 72, 72)} alt="" className="size-9 rounded-full object-cover" />
                ) : (
                  <span className="flex size-9 items-center justify-center rounded-full bg-lavender-soft text-[13px] font-bold text-lavender-ink">+</span>
                )}
                <span className="leading-tight">
                  <span className="block max-w-36 truncate text-sm font-semibold">{stop.title}</span>
                  <span className="block text-[13px] text-ink-muted tabular-nums">{formatTime(stop.time)}</span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
      {!planOpen && <button type="button" onClick={onOpen} className="flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 font-semibold text-lavender-ink hover:bg-lavender-soft">
        {stops.length > 0 ? `Plan · ${stops.length}` : 'Open plan'}
        <ChevronRight size={18} aria-hidden />
      </button>}
    </div>
  )
})
