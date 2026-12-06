import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, Clock, TriangleAlert, CalendarCheck, CalendarPlus, Check, Download, GripVertical, Lightbulb, MapPin, Pencil, Plus, Send, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../../components/ui/Avatar'
import { Button, buttonClass, IconButton, type ButtonVariant } from '../../components/ui/Button'
import { PillSelect } from '../../components/ui/PillSelect'
import { toast } from '../../components/ui/Toast'
import { PLAN_TEMPLATES } from '../../data/templates'
import type { Plan, PlanStop, Profile, Rsvp, Space } from '../../data/types'
import { act, actConfirmed } from '../../lib/act'
import { downloadCalendar, googleCalendarEvents } from '../../lib/calendar'
import { formatInterests } from '../../lib/interests'
import { photoUrl } from '../../lib/photo'
import { planTiming, stopEndLabel } from '../../lib/planTiming'
import { getMoment, getProfile, planFor, planHistory, planIsLocked, planIsSet, spaceMoments, stopsFor } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { suggestPlanIdeas } from '../../lib/suggest'
import { dateOptions, DURATION_OPTIONS, formatDate, formatDuration, formatTime, TIME_OPTIONS } from '../../lib/time'
import { addBlankStop, addMomentToPlan, addTemplateToPlan, announce, changePlan, ensurePlan, reopenForChanges } from './planActions'

interface PlanPanelProps {
  space: Space
}

const TIME_CHOICES = TIME_OPTIONS.map((value) => ({ value, label: formatTime(value) }))

/** The dropdown must always be able to show the stored value, even one outside the usual list. */
function withValue<T extends string | number>(choices: ReadonlyArray<{ value: T; label: string }>, value: T, label: string) {
  return choices.some((choice) => choice.value === value) ? choices : [{ value, label }, ...choices]
}
const DURATION_CHOICES = DURATION_OPTIONS.map((value) => ({ value, label: formatDuration(value) }))
const FIELD = 'w-full text-ellipsis rounded-lg border border-transparent bg-transparent px-2 py-1 hover:border-line focus:border-lavender-ink focus:bg-surface focus:outline-none'

interface EditableTextProps {
  value: string
  label: string
  placeholder?: string
  className?: string
  allowEmpty?: boolean
  onCommit: (value: string) => void
}

/** Text that saves when you leave the field, so half-typed words are never sent to the other person. */
function EditableText({ value, label, placeholder, className = '', allowEmpty = false, onCommit }: EditableTextProps) {
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setDraft(value)
  }, [value, focused])
  const commit = () => {
    setFocused(false)
    const next = draft.trim()
    if (next !== value && (next || allowEmpty)) onCommit(next)
    else setDraft(value)
  }
  return (
    <input
      aria-label={label}
      value={draft}
      placeholder={placeholder}
      maxLength={80}
      onFocus={() => setFocused(true)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      className={`${FIELD} ${className}`}
    />
  )
}

interface StopRowProps {
  space: Space
  stop: PlanStop
  index: number
  count: number
  /** The plan is out for answers: show the stop, don't offer to change it. */
  locked: boolean
  onMove: (from: number, to: number) => void
}

const ALWAYS = () => true

function StopRow({ space, stop, index, count, locked, onMove }: StopRowProps) {
  const db = useDb()
  // Glide to a new place however the order changed: dragged, Up/Down buttons, or someone else's edit.
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id, animateLayoutChanges: ALWAYS })
  const moment = stop.momentId ? getMoment(db, stop.momentId) : undefined
  const update = (patch: Partial<Pick<PlanStop, 'title' | 'place' | 'time' | 'durationMin'>>) => changePlan(space, { type: 'updateStop', stopId: stop.id, patch })

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`pop-in rounded-card border border-line bg-surface p-2.5 ${isDragging ? 'relative z-10 shadow-lift' : 'shadow-soft'}`}
    >
      <div className="flex items-start gap-2">
        {!locked && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Reorder ${stop.title}. Press space, then use the arrow keys.`}
            className="mt-1 flex size-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-ink-muted hover:bg-canvas active:cursor-grabbing"
          >
            <GripVertical size={18} aria-hidden />
          </button>
        )}
        {moment ? (
          <img src={photoUrl(moment.photo, 112, 112)} alt="" className="mt-0.5 size-12 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="mt-0.5 flex size-12 shrink-0 items-center justify-center rounded-xl bg-lavender-soft text-lavender-ink">
            <MapPin size={20} aria-hidden />
          </span>
        )}
        {locked ? (
          <div className="min-w-0 flex-1 px-2 py-1 [overflow-wrap:anywhere]">
            <p className="font-semibold">{stop.title}</p>
            {stop.place && <p className="text-ink-muted">{stop.place}</p>}
            <p className="mt-1 text-sm font-medium tabular-nums">
              {formatTime(stop.time)} – {stopEndLabel(stop)} · {formatDuration(stop.durationMin)}
            </p>
          </div>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <EditableText value={stop.title} label="Activity" className="font-semibold" onCommit={(title) => update({ title })} />
              <EditableText value={stop.place} label="Place" placeholder="Add a place" allowEmpty className="text-base text-ink-muted" onCommit={(place) => update({ place })} />
            </div>
            <IconButton icon={X} label={`Remove ${stop.title}`} tone="plain" onClick={() => changePlan(space, { type: 'removeStop', stopId: stop.id }) && toast.info('Stop removed', { label: 'Undo', run: () => changePlan(space, { type: 'addStop', stop }) })} />
          </>
        )}
      </div>
      {!locked && (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <PillSelect label={`Start time for ${stop.title}`} value={stop.time} options={withValue(TIME_CHOICES, stop.time, formatTime(stop.time))} onChange={(time) => update({ time })} />
            <PillSelect label={`How long ${stop.title} takes`} value={stop.durationMin} options={DURATION_CHOICES} onChange={(durationMin) => update({ durationMin })} />
            <span className="ml-auto flex shrink-0">
              <IconButton icon={ArrowUp} label={`Move ${stop.title} earlier`} tone="plain" disabled={index === 0} onClick={() => onMove(index, index - 1)} />
              <IconButton icon={ArrowDown} label={`Move ${stop.title} later`} tone="plain" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} />
            </span>
          </div>
          <p className="mt-1 px-2 text-xs text-ink-muted">Ends at {stopEndLabel(stop)}</p>
        </>
      )}
      {stop.place && <a className="mt-1 inline-flex min-h-9 items-center gap-1 px-2 text-sm font-semibold text-lavender-ink underline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.place}, ${moment?.neighborhood ?? ''}, Philadelphia`)}`} target="_blank" rel="noopener noreferrer">Directions <MapPin size={14} aria-hidden /></a>}
    </li>
  )
}

// A chosen answer reads at a glance: green for in, yellow for maybe, red for can't.
const RSVP_CHOICES: Array<{ value: Rsvp; label: string; variant: ButtonVariant }> = [
  { value: 'going', label: "I'm in", variant: 'go' },
  { value: 'maybe', label: 'Maybe', variant: 'star' },
  { value: 'no', label: "Can't make it", variant: 'destructive' },
]
const RSVP_LABEL: Record<Rsvp, string> = { going: 'In', maybe: 'Maybe', no: "Can't" }
const RSVP_TEXT: Record<Rsvp, string> = { going: 'font-semibold text-go-ink', maybe: 'font-semibold text-star-ink', no: 'font-semibold text-danger' }


/** Each stop opens in Google Calendar in a new tab, filled in; one .ics file has them all, for Apple Calendar and Outlook. */
function CalendarActions({ plan, stops }: { plan: Plan; stops: PlanStop[] }) {
  const events = googleCalendarEvents(plan, stops)
  if (!events.length) return null
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {events.map(({ stop, url }) => (
          <a key={stop.id} href={url} target="_blank" rel="noopener noreferrer" className={`${buttonClass({ variant: 'secondary', size: 'sm' })} max-w-full !rounded-2xl py-1.5 text-left`}>
            <CalendarPlus size={16} strokeWidth={2} className="shrink-0" aria-hidden />
            {/* Titles can be 80 characters, so the label wraps, even inside one long word. */}
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {events.length === 1 ? 'Add to Google Calendar' : `Add ${stop.title} · ${formatTime(stop.time)} to Google Calendar`}
            </span>
          </a>
        ))}
        <Button variant="ghost" size="sm" icon={Download} onClick={() => downloadCalendar(plan, stops)}>Other calendar (.ics)</Button>
      </div>
      <p className="mt-1 text-sm text-ink-muted">Times are Eastern (ET).</p>
    </div>
  )
}

function Status({ plan, space, members, firstTime }: { plan: Plan; space: Space; members: Profile[]; firstTime: string | null }) {
  const db = useDb()
  const me = useMe()
  const set = planIsSet(plan, space)
  const proposer = members.find((member) => member.id === plan.proposedBy)
  const iProposed = plan.proposedBy === me.id
  const others = members.filter((member) => member.id !== plan.proposedBy)

  if (plan.status === 'draft') return null
  if (plan.status === 'cancelled') return <div className="rounded-card border border-line bg-surface p-3" role="status"><p className="font-semibold">Plan cancelled</p><p className="mt-1 text-sm text-ink-muted">This plan is no longer going ahead. You can reschedule or keep it in your history.</p><Button variant="secondary" size="sm" className="mt-3" onClick={() => act({ type: 'reopenPlan', planId: plan.id })}>Reschedule</Button></div>
  return (
    <div aria-live="polite">
      <p className={`flex items-center gap-2 font-semibold ${set ? 'text-star-ink' : 'text-lavender-ink'}`}>
        {set ? <CalendarCheck size={18} aria-hidden /> : <Send size={18} aria-hidden />}
        {set
          ? `Plan set · ${formatDate(plan.date)}${firstTime ? ` at ${formatTime(firstTime)}` : ''}`
          : iProposed
            ? `Proposed to ${others.map((member) => member.name).join(', ')}`
            : `${proposer?.name ?? 'Someone'} proposed this plan`}
      </p>
      {set && <CalendarActions plan={plan} stops={stopsFor(db, plan.id)} />}
      <ul className="mt-2 flex flex-wrap gap-2">
        {members.map((member) => {
          const answer = plan.rsvps[member.id]
          return (
            <li key={member.id} className="flex items-center gap-1.5 rounded-full bg-surface py-0.5 pr-2.5 pl-0.5 text-sm">
              <Avatar profile={member} size={24} />
              <span className="font-medium">{member.id === me.id ? 'You' : member.name}</span>
              <span className={answer ? RSVP_TEXT[answer] : 'text-ink-muted'}>{answer ? RSVP_LABEL[answer] : 'Waiting'}</span>
            </li>
          )
        })}
      </ul>
      {!iProposed && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Your answer">
          {RSVP_CHOICES.map((choice) => {
            const chosen = plan.rsvps[me.id] === choice.value
            return (
              <Button
                key={choice.value}
                size="sm"
                variant={chosen ? choice.variant : 'secondary'}
                icon={chosen ? Check : undefined}
                aria-pressed={chosen}
                onClick={() => {
                  if (!act({ type: 'setRsvp', planId: plan.id, userId: me.id, rsvp: chosen ? null : choice.value })) return
                  if (!chosen) announce(space, `${me.name}: ${choice.label.toLowerCase()} for “${plan.title}”`)
                }}
              >
                {choice.label}
              </Button>
            )
          })}
        </div>
      )}
      <Button
        variant="ghost"
        size="sm"
        icon={Pencil}
        className="mt-2"
        onClick={() => reopenForChanges(space, plan)}
      >
        {iProposed ? 'Edit the plan' : 'Suggest a change'}
      </Button>
      <Button variant="ghost" size="sm" className="mt-2" onClick={() => {
        if (act({ type: 'cancelPlan', planId: plan.id })) announce(space, `${me.name} cancelled “${plan.title}”`)
      }}>Cancel plan</Button>
    </div>
  )
}

/**
 * The plan for a shared space: stops made from moments, in time order, that everyone in the space
 * can edit. Ideas below are rule-based matches to the interests the members share.
 */
export function PlanPanel({ space }: PlanPanelProps) {
  const db = useDb()
  const me = useMe()
  const plan = planFor(db, space.id)
  const history = planHistory(db, space.id)
  const stops = plan ? stopsFor(db, plan.id) : []
  const members = space.memberIds.map((id) => getProfile(db, id)).filter((profile): profile is Profile => Boolean(profile))
  const shared = spaceMoments(db, space.id)
  const unplanned = shared.filter((moment) => !stops.some((stop) => stop.momentId === moment.id))
  const ideaSpace = space.kind === 'pair'
    ? { ...space, interestIds: [...new Set([...space.interestIds, ...shared.flatMap((moment) => moment.interestIds)])] }
    : space
  const ideas = suggestPlanIdeas(db, ideaSpace, members, stops, PLAN_TEMPLATES, shared.map((moment) => moment.place))
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const everyone = space.memberIds.length > 2 ? 'you all' : 'you both'
  const timing = planTiming(stops)
  const dates = dateOptions(Date.now())
  const dateChoices = (plan && !dates.includes(plan.date) ? [plan.date, ...dates] : dates).map((value) => ({ value, label: formatDate(value) }))
  const locked = plan ? planIsLocked(plan) : false

  const move = (from: number, to: number) => {
    if (!plan) return
    if (from < 0 || to < 0 || from >= stops.length || to >= stops.length) return
    changePlan(space, { type: 'reorderStops', planId: plan.id, orderedIds: arrayMove(stops.map((stop) => stop.id), from, to) })
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const ids = stops.map((stop) => stop.id)
    move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
  }

  const propose = () => {
    if (!plan) return
    if (!act({ type: 'proposePlan', planId: plan.id, userId: me.id })) return
    announce(space, `${me.name} proposed “${plan.title}” for ${formatDate(plan.date)}`)
    toast.success('Plan proposed')
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="space-y-4 px-4 py-4">
        {plan ? (
          <section aria-label={plan.title} className={plan.status === 'proposed'
            ? `space-y-4 rounded-card border p-3 ${planIsSet(plan, space) ? 'border-star bg-star-soft' : 'border-lavender bg-lavender-soft'}`
            : 'space-y-4'}>
            <div>
              <p className="text-sm font-semibold text-ink-muted">{plan.status === 'proposed' ? (planIsSet(plan, space) ? 'Confirmed plan' : 'Plan proposed') : 'Your plan'}</p>
              {locked ? (
                <h2 className="font-display text-2xl">{plan.title}</h2>
              ) : (
                <EditableText value={plan.title} label="Plan title" className="-ml-2 font-display text-2xl" onCommit={(title) => changePlan(space, { type: 'updatePlan', planId: plan.id, patch: { title } })} />
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {locked ? (
                  <span className="font-semibold">{formatDate(plan.date)}</span>
                ) : (
                  <PillSelect label="Date" value={plan.date} options={dateChoices} onChange={(date) => changePlan(space, { type: 'updatePlan', planId: plan.id, patch: { date } })} />
                )}
                {stops.length > 0 && (
                  <span className="text-sm text-ink-muted">
                    {stops.length} {stops.length === 1 ? 'stop' : 'stops'} · {formatDuration(timing.spanMinutes)} together
                  </span>
                )}
              </div>
            </div>

            {stops.length > 0 && (
              <div className="rounded-card border border-line bg-surface p-3">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Clock size={16} className="shrink-0 text-lavender-ink" aria-hidden />
                  {formatTime(stops[0].time)} – {timing.endLabel}
                </p>
                {timing.overlaps.length > 0 ? (
                  <div className="mt-2 border-t border-line pt-2" role="status">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-danger">
                      <TriangleAlert size={16} className="shrink-0" aria-hidden /> Some stops overlap
                    </p>
                    <ul className="mt-1 space-y-1 text-sm text-ink-muted">
                      {timing.overlaps.map(({ stop, previous, minutes }) => (
                        <li key={stop.id}>“{stop.title}” overlaps “{previous.title}” by {minutes} min.</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-sm text-ink-muted">Adjust a start time or duration to leave room between stops.</p>
                  </div>
                ) : (
                  !locked && stops.length > 1 && <p className="mt-1 text-sm text-ink-muted">Leave a little time to get between places.</p>
                )}
              </div>
            )}

            {stops.length === 0 ? (
              <p className="rounded-card border-2 border-dashed border-line p-5 text-center text-ink-muted">
                No stops yet. Drag a moment into the plan tray, or add one below.
              </p>
            ) : (
              <>
                {!locked && stops.length > 1 && <p className="text-sm text-ink-muted">Drag or use the arrows to reorder. Times stay in order.</p>}
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                  <SortableContext items={stops.map((stop) => stop.id)} strategy={verticalListSortingStrategy} disabled={locked}>
                    <ol className="space-y-2" aria-label="Stops, in order">
                      {stops.map((stop, index) => (
                        <StopRow key={stop.id} space={space} stop={stop} index={index} count={stops.length} locked={locked} onMove={move} />
                      ))}
                    </ol>
                  </SortableContext>
                </DndContext>
              </>
            )}

            <Status plan={plan} space={space} members={members} firstTime={stops[0]?.time ?? null} />
            {(planIsSet(plan, space) || plan.status === 'cancelled') && <Button variant="secondary" full onClick={async () => {
              if (await actConfirmed({ type: 'archivePlan', planId: plan.id })) toast.success('Plan saved in your history. Start another whenever you’re ready.')
            }}>Archive and make another plan</Button>}

            {plan.status === 'draft' && (
              <div>
                <Button full icon={Send} disabled={stops.length === 0} onClick={propose}>
                  Propose plan
                </Button>
                {stops.length === 0 && <p className="mt-1 text-center text-sm text-ink-muted">Add at least one stop to propose it.</p>}
              </div>
            )}
          </section>
        ) : (
          <div className="rounded-card border-2 border-dashed border-line p-6 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-lavender-soft text-lavender-ink">
              <CalendarPlus size={22} aria-hidden />
            </span>
            <p className="mt-3 font-display text-xl">Make it real</p>
            <p className="mt-1 text-ink-muted">Turn the moments you share into a plan with times and places.</p>
            <Button className="mt-3" icon={CalendarPlus} onClick={() => ensurePlan(space)}>
              Start a plan
            </Button>
          </div>
        )}

        {locked && plan?.status === 'proposed' && (
          <p className="text-sm text-ink-muted">
            To change a stop or add one, choose “{plan.proposedBy === me.id ? 'Edit the plan' : 'Suggest a change'}” above. Everyone will be asked again.
          </p>
        )}

        {!locked && unplanned.length > 0 && (
          <section aria-labelledby="from-moments">
            <h3 id="from-moments" className="text-sm font-semibold">
              From your shared moments
            </h3>
            <ul className="mt-2 space-y-2">
              {unplanned.map((moment) => {
                // Two people can share a moment at the same place: whose it is tells them apart.
                const ownerName = getProfile(db, moment.ownerId)?.name
                const whose = moment.ownerId === me.id ? 'Your moment' : ownerName ? `${ownerName}'s moment` : 'Their moment'
                const what = moment.activity || moment.place
                return (
                  <li key={moment.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2">
                    <img src={photoUrl(moment.photo, 96, 96)} alt="" className="size-11 shrink-0 rounded-xl object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{what}</span>
                      <span className="block truncate text-sm text-ink-muted">{moment.place} · {whose}</span>
                    </span>
                    <Button variant="secondary" size="sm" icon={Plus} aria-label={`Add ${what} (${whose.toLowerCase()}) to the plan`} onClick={() => addMomentToPlan(space, moment)}>
                      Add
                    </Button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {!locked && ideas.length > 0 && (
          <section aria-labelledby="ideas">
            <h3 id="ideas" className="flex items-center gap-1.5 text-sm font-semibold">
              <Lightbulb size={16} aria-hidden /> Ideas based on what {everyone} like
            </h3>
            <ul className="mt-2 space-y-2">
              {ideas.map(({ template, because, source }) => (
                <li key={template.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{template.title}</span>
                    <span className="block truncate text-sm text-ink-muted">
                      {[template.place, template.neighborhood].filter(Boolean).join(' · ') || 'Choose a place together'}
                    </span>
                    <span className="block text-sm text-lavender-ink">
                      {source === 'history' ? 'From a past plan in this space'
                        : source === 'moment' ? `From a moment tagged ${formatInterests(because, 2)}`
                        : `Because ${everyone} like ${formatInterests(because, 2)}`}
                    </span>
                  </span>
                  <Button variant="secondary" size="sm" icon={Plus} aria-label={`Add ${template.title}${template.place ? ` at ${template.place}` : ''} to the plan`} onClick={() => addTemplateToPlan(space, template) && toast.success(`Added “${template.title}”`)}>
                    Add
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!locked && (
          <Button variant="ghost" icon={Plus} onClick={() => addBlankStop(space)}>
            Add your own stop
          </Button>
        )}
        {history.length > 0 && (
          <section className="border-t border-line pt-4" aria-label="Past plans">
            <h3 className="font-display text-xl">Past plans</h3>
            <ul className="mt-3 space-y-2">
              {history.map(past => {
                const pastStops = stopsFor(db, past.id)
                return (
                  <li key={past.id} className="rounded-card border border-line bg-surface p-3">
                    <p className="font-semibold">{past.title}</p>
                    <p className="text-sm text-ink-muted">{formatDate(past.date)} · {pastStops.length} stops</p>
                    <Button variant="ghost" size="sm" className="mt-1" onClick={() => downloadCalendar(past, pastStops)}>Export itinerary</Button>
                    {pastStops.some(stop => !stop.momentId) && (
                      <details className="mt-2 text-sm">
                        <summary className="cursor-pointer font-semibold">Share a stop as a moment</summary>
                        <ul>
                          {pastStops.filter(stop => !stop.momentId).map(stop => (
                            <li key={stop.id}>
                              <Link className="inline-flex min-h-11 items-center text-lavender-ink underline" to={`/post?stop=${encodeURIComponent(stop.id)}`}>
                                {stop.title}{stop.place && ` · ${stop.place}`}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
