import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { CalendarCheck, Check, Clock, Link2, Users } from 'lucide-react'
import { createContext, useContext, type CSSProperties, type MouseEvent } from 'react'
import { interestName } from '../lib/interests'
import { styleFor } from '../lib/interestStyle'
import { avatarUrl, photoUrl } from '../lib/photo'
import { initialOf } from '../components/ui/Avatar'

/** What dragging something over this node would do. */
export type DropState = 'candidate' | 'valid' | 'invalid'

interface NodeState extends Record<string, unknown> {
  dim?: boolean
  subdued?: boolean
  drop?: DropState
  active?: boolean
  highlighted?: boolean
  halo?: boolean
  fresh?: boolean
}

interface InterestData extends NodeState {
  matchCount?: number
  interestId: string
  count: number
  /** Shown instead of the count, e.g. for an interest only you have posted in so far. */
  note?: string
  /** One of your interests (picked at sign-up or posted in): tagged, so it is clear the map follows your choices. */
  mine?: boolean
}

/**
 * Long names people give interests get a smaller size so they stay inside the circle. `cap` is the
 * most the name may grow (as a share of the circle's width) to stay readable when zoomed out.
 */
function nameSize(name: string): { base: string; cap: string } {
  const longestWord = Math.max(...name.split(/\s+/).map((word) => word.length))
  if (name.length > 18 || longestWord > 9) return { base: '13px', cap: '12cqw' }
  if (name.length > 10 || longestWord > 7) return { base: '16px', cap: '15cqw' }
  return { base: '20px', cap: '22cqw' }
}

/** CSS variables read by `.map-text`: never below `min`, never wider than `max` allows. */
const fit = (min: string, max: string): CSSProperties => ({ '--map-text-min': min, '--map-text-max': max }) as CSSProperties
interface MergedData extends NodeState {
  a: string
  b: string
  count: number
}
interface ClusterData extends NodeState {
  interests: string[]
  count: number
}
interface TopicData extends NodeState {
  interestId: string
  count: number
}
export interface MomentData extends NodeState {
  match?: boolean
  photo: string
  /** Read by screen readers; also shown under the node unless `quiet`. */
  title: string
  subtitle?: string
  accent: string
  mine?: boolean
  /** Small badge on the corner, e.g. "You". */
  tag?: string
  /** Hide the label under the node (used where nodes sit close together). */
  quiet?: boolean
  /** Keep the second label line even when zoomed out (when it is the reason to pick this node). */
  keepSubtitle?: boolean
  /** Widest the label may be on screen at the default zoom. */
  labelWidth?: number
  inPlan?: boolean
  /** Spoken name when the visible label is shortened (e.g. only the shared interest on a phone). */
  ariaLabel?: string
  /** Identifies a photo that can receive a post dragged from outside the canvas. */
  discoveryTarget?: boolean
  relation?: 'friend' | 'pending'
}
interface PersonData extends NodeState {
  match?: boolean
  name: string
  avatar: string
  me?: boolean
  relation?: 'friend' | 'pending' | 'none'
  picked?: boolean
  detail?: string
  labelWidth?: number
}
interface GroupData extends NodeState {
  name: string
  avatars: string[]
  count: number
  member?: boolean
  /** Put the name above the hull (for groups on the top edge), so it points away from the people. */
  labelAbove?: boolean
}
export type CanvasNode = Node<Record<string, unknown>>

interface CanvasActions {
  activate: (id: string, modifiers: { shift: boolean }) => void
}

export const CanvasContext = createContext<CanvasActions>({ activate: () => undefined })

function useActivate(id: string) {
  const { activate } = useContext(CanvasContext)
  return (event: MouseEvent) => activate(id, { shift: event.shiftKey })
}

/* Edges attach to one invisible point at the node's centre, so lines run centre to centre. */
const CENTER: CSSProperties = {
  top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 1, height: 1, minWidth: 0, minHeight: 0,
  border: 0, opacity: 0, pointerEvents: 'none',
}

function Anchors() {
  return (
    <>
      <Handle type="source" position={Position.Top} isConnectable={false} style={CENTER} />
      <Handle type="target" position={Position.Top} isConnectable={false} style={CENTER} />
    </>
  )
}

function stateClass(data: NodeState, outline = true): string {
  const drop =
    data.drop === 'valid'
      ? 'drop-valid outline-[3px] outline-lavender outline-offset-4'
      : data.drop === 'invalid'
        ? 'outline-[3px] outline-dashed outline-danger outline-offset-4'
        : data.drop === 'candidate'
          ? 'outline-2 outline-dashed outline-lavender outline-offset-4'
          : ''
  return [
    'node-body relative',
    data.dim ? 'opacity-30' : '',
    data.subdued ? 'opacity-65' : '',
    data.active ? `is-active ${outline ? 'outline-[3px] outline-lavender outline-offset-4' : ''}`
      : data.highlighted && outline ? 'outline-2 outline-lavender/65 outline-offset-4' : '',
    data.halo ? 'halo' : '',
    data.fresh ? 'pop-in' : '',
    outline ? drop : '',
  ].join(' ')
}

const BUTTON = 'flex size-full cursor-[inherit] flex-col items-center justify-center rounded-full outline-offset-4'

function MatchBadge() {
  return (
    <span aria-hidden className="map-steady pointer-events-none absolute bottom-[8%] left-1/2 z-[1] inline-flex w-max -translate-x-1/2 items-center gap-1 rounded-full border border-lavender bg-surface px-1.5 text-sm leading-tight font-semibold text-lavender-ink">
      <Link2 size={13} aria-hidden /> Match
    </span>
  )
}

function DiscoveryBadge({ relation, match, compact }: { relation?: 'friend' | 'pending'; match?: boolean; compact: boolean }) {
  if (!relation && !match) return null
  const Icon = relation === 'friend' ? Check : relation === 'pending' ? Clock : Link2
  const label = relation === 'friend' ? 'Connected' : relation === 'pending' ? 'Pending request' : 'Can connect'
  return (
    <span
      aria-hidden
      title={label}
      className={`map-steady pointer-events-none absolute -top-1 -right-1 grid origin-bottom-left place-items-center rounded-full border-2 border-canvas ${compact ? 'size-[18px]' : 'size-6'} ${relation === 'friend' ? 'bg-star text-sky' : 'bg-lavender-soft text-lavender-ink'}`}
    >
      <Icon size={compact ? 10 : 14} strokeWidth={2.5} />
    </span>
  )
}

/** Top-level interest: a labelled circle with its icon and how many moments are nearby. */
function InterestNode({ id, data }: NodeProps<Node<InterestData>>) {
  const style = styleFor(data.interestId)
  const Icon = style.icon
  const name = nameSize(interestName(data.interestId))
  const countLabel = data.note ?? `${data.count} ${data.count === 1 ? 'moment' : 'moments'}`
  return (
    <div className={`${stateClass(data)} node-fit size-full rounded-full border-4 bg-surface shadow-soft ${style.border}`}>
      <button type="button" className={BUTTON} onClick={useActivate(id)} aria-label={`${interestName(data.interestId)} ${countLabel}${data.mine ? ', one of your interests' : ''}${data.matchCount ? `, ${data.matchCount} ${data.matchCount === 1 ? 'match' : 'matches'}` : ''}`} aria-pressed={Boolean(data.active)}>
        {/* The icon is pinned near the top so the name and count centre together; the count then sits where
            the circle is wide enough for 15cqw ("16 moments" inside the ring, and at least 14px on a laptop). */}
        <Icon size={16} className={`absolute top-[10%] left-1/2 -translate-x-1/2 ${style.text}`} aria-hidden />
        <span className="map-text line-clamp-2 max-w-full px-1 font-display leading-tight break-words" style={fit(name.base, name.cap)}>{interestName(data.interestId)}</span>{' '}
        <span className="map-text whitespace-nowrap text-ink-muted" style={fit('10px', '15cqw')}>{countLabel}</span>
      </button>
      {/* Hidden on the open interest: its topic pills ring the top of the circle, and its sheet names it. */}
      {data.mine && !data.active && (
        <span className="map-steady pointer-events-none absolute -top-2.5 left-1/2 origin-bottom -translate-x-1/2 rounded-full bg-canvas px-1.5 text-sm leading-tight font-medium text-ink-muted" aria-hidden>
          Yours
        </span>
      )}
      <Anchors />
    </div>
  )
}

/** Two interests combined: a Venn pair whose starlit overlap holds the shared moments. */
function MergedNode({ id, data }: NodeProps<Node<MergedData>>) {
  const left = styleFor(data.a)
  const right = styleFor(data.b)
  const LeftIcon = left.icon
  const RightIcon = right.icon
  const label = `${interestName(data.a)} + ${interestName(data.b)}`
  return (
    <div className={`${stateClass(data, false)} node-fit size-full rounded-[70px]`}>
      <button type="button" className="relative block size-full cursor-[inherit] rounded-[70px] focus-visible:outline-none focus-visible:[&_path.venn-outline]:opacity-100" onClick={useActivate(id)} aria-label={`${data.count} ${data.count === 1 ? 'moment' : 'moments'} matching both ${label}`}>
        <svg viewBox="0 0 220 140" className="size-full overflow-visible" aria-hidden>
          <circle cx="80" cy="70" r="62" fill="var(--color-surface)" stroke={left.color} strokeWidth="4" />
          <circle cx="140" cy="70" r="62" fill="var(--color-surface)" stroke={right.color} strokeWidth="4" />
          <path d="M110 15.74A62 62 0 0 1 110 124.26A62 62 0 0 1 110 15.74Z" fill="var(--color-star)" />
          <circle cx="80" cy="70" r="62" fill="none" stroke={left.color} strokeWidth="4" />
          <circle cx="140" cy="70" r="62" fill="none" stroke={right.color} strokeWidth="4" />
          <path d="M110 15.74 A62 62 0 1 0 110 124.26 A62 62 0 1 0 110 15.74Z" fill="none" stroke="var(--color-lavender)" strokeWidth={data.drop === 'valid' ? 7 : 4} strokeDasharray={data.drop === 'candidate' ? '7 5' : undefined} className={`venn-outline ${data.drop ? 'opacity-100' : 'opacity-0'}`} />
        </svg>
        <LeftIcon size={22} className={`absolute top-1/2 left-[16%] -translate-y-1/2 ${left.text}`} aria-hidden />
        <RightIcon size={22} className={`absolute top-1/2 right-[16%] -translate-y-1/2 ${right.text}`} aria-hidden />
        <span className="absolute inset-0 flex items-center justify-center font-display text-4xl leading-none text-sky tabular-nums">{data.count}</span>
      </button>
      <span title={label} className="map-steady pointer-events-none absolute top-full left-1/2 mt-1 w-max max-w-56 origin-top -translate-x-1/2 truncate rounded-full bg-canvas px-3 py-1 text-sm font-semibold text-ink">{label}</span>
      <Anchors />
    </div>
  )
}

function ClusterNode({ id, data }: NodeProps<Node<ClusterData>>) {
  const names = data.interests.map(interestName)
  return (
    <div className={`${stateClass(data)} size-full rounded-3xl`}>
      <button
        type="button"
        onClick={useActivate(id)}
        aria-label={`${data.count} ${data.count === 1 ? 'moment' : 'moments'} matching all of ${names.join(', ')}`}
        className="flex size-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-lavender bg-surface px-3 text-ink"
      >
        <span className="flex max-w-full flex-wrap justify-center gap-1.5">
          {data.interests.map((interest) => {
            const style = styleFor(interest)
            return <span key={interest} className={`max-w-[10rem] truncate rounded-full border px-2 py-0.5 text-base font-semibold ${style.border} ${style.text}`}>{interestName(interest)}</span>
          })}
        </span>
        <span className="rounded-full bg-star px-3 py-1 font-semibold text-sky tabular-nums">{data.count} {data.count === 1 ? 'moment' : 'moments'}</span>
      </button>
      <Anchors />
    </div>
  )
}

/** Subtopic or preference under an interest. */
function TopicNode({ id, data }: NodeProps<Node<TopicData>>) {
  const style = styleFor(data.interestId)
  return (
    <div className={`${stateClass(data, false)} rounded-full`}>
      <button
        type="button"
        onClick={useActivate(id)}
        aria-pressed={Boolean(data.active)}
        className={`map-steady flex min-h-9 cursor-[inherit] items-center gap-1.5 rounded-full border-2 bg-surface px-3 text-sm font-semibold whitespace-nowrap outline-offset-2 ${style.border} ${style.text} ${data.active ? 'outline-2 outline-lavender' : ''}`}
      >
        {interestName(data.interestId)}
        <span className="rounded-full bg-canvas px-1.5 text-sm text-ink tabular-nums">{data.count}</span>
      </button>
      <Anchors />
    </div>
  )
}

const LABEL_BASE = 'node-label pointer-events-none absolute left-1/2 w-max max-w-32 -translate-x-1/2 text-center leading-tight'
const LABEL = `${LABEL_BASE} top-full mt-1.5`
const LABEL_ABOVE = `${LABEL_BASE} node-label-above bottom-full mb-1.5`

/** A moment: a circular photo, ringed in its interest colour, labelled with who and where. */
function MomentNode({ id, data, width }: NodeProps<Node<MomentData>>) {
  const size = width ?? 72
  const halo = data.discoveryTarget && (data.drop === 'candidate' || data.drop === 'valid')
  return (
    <div className={`${stateClass(halo ? { ...data, drop: undefined } : data)} size-full rounded-full`}>
      {halo && <span aria-hidden className={`pointer-events-none absolute -inset-1.5 rounded-full ring-2 ${data.drop === 'valid' ? 'ring-lavender shadow-[0_0_18px_6px_#aeb8ff66]' : 'ring-lavender/70 shadow-[0_0_12px_3px_#aeb8ff44]'}`} />}
      <button
        type="button"
        onClick={useActivate(id)}
        data-discovery-target={data.discoveryTarget ? id : undefined}
        aria-label={data.ariaLabel ?? `${data.title}${data.subtitle ? `, ${data.subtitle}` : ''}${data.match ? ', Match' : ''}${data.mine ? ' (your moment)' : data.tag ? `, ${data.tag}` : ''}`}
        className={`${BUTTON} overflow-hidden border-[3px] bg-line shadow-soft`}
        style={{ borderColor: data.mine ? 'var(--color-ink)' : data.accent }}
      >
        <img src={photoUrl(data.photo, size * 2, size * 2)} alt="" draggable={false} className="pointer-events-none size-full rounded-full object-cover" />
      </button>
      {data.discoveryTarget ? <DiscoveryBadge relation={data.relation} match={data.match} compact={size < 58} /> : data.match && <MatchBadge />}
      {data.tag && (
        <span className="map-steady pointer-events-none absolute -top-1 -right-1 origin-bottom-left rounded-full bg-ink px-1.5 py-0.5 text-sm font-semibold text-canvas">{data.tag}</span>
      )}
      {data.inPlan && (
        <span className="pointer-events-none absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full bg-star text-sky" title="In the plan">
          <CalendarCheck size={14} aria-hidden />
        </span>
      )}
      {!data.quiet && (
        <span className={LABEL} style={data.labelWidth ? { maxWidth: `calc(${data.labelWidth}px / var(--label-scale, 1))` } : undefined}>
          <span className={`block truncate text-sm ${data.mine && !data.tag ? 'text-ink-muted' : 'font-semibold'}`}>{data.title}</span>
          {data.subtitle && <span className={`${data.keepSubtitle ? '' : 'node-sub'} block truncate text-sm text-ink-muted`}>{data.subtitle}</span>}
        </span>
      )}
      <Anchors />
    </div>
  )
}

const RELATION_RING: Record<NonNullable<PersonData['relation']>, string> = {
  friend: 'ring-[3px] ring-star',
  pending: 'ring-[3px] ring-lavender ring-offset-2 ring-offset-canvas',
  none: 'ring-2 ring-line',
}

/** A person: an avatar, ringed by how you relate to them. */
function PersonNode({ id, data, width }: NodeProps<Node<PersonData>>) {
  const size = width ?? 60
  const ring = data.me ? 'ring-[3px] ring-ink ring-offset-2 ring-offset-canvas' : RELATION_RING[data.relation ?? 'none']
  const relation = data.me ? 'you' : data.relation === 'friend' ? 'connected' : data.relation === 'pending' ? 'request pending' : 'not connected yet'
  return (
    <div className={`${stateClass(data)} size-full rounded-full`}>
      <button type="button" onClick={useActivate(id)} aria-label={`${data.name}, ${relation}${data.detail ? `, ${data.detail}` : ''}${data.match ? ', Match' : ''}${data.picked ? ', selected' : ''}`} className={`${BUTTON} ${ring} bg-line`}>
        {data.avatar ? (
          <img src={avatarUrl(data.avatar, size * 2)} alt="" draggable={false} className="pointer-events-none size-full rounded-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center rounded-full bg-lavender-soft font-display text-lavender-ink" style={{ fontSize: Math.round(size * 0.42) }}>
            {initialOf(data.name)}
          </span>
        )}
      </button>
      {data.detail && !data.picked
        ? <DiscoveryBadge relation={data.relation === 'none' ? undefined : data.relation} match={data.match} compact={size < 58} />
        : data.match && !data.picked && <MatchBadge />}
      {data.picked && (
        <span className="pointer-events-none absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full bg-lavender-ink text-surface">
          <Check size={14} strokeWidth={3} aria-hidden />
        </span>
      )}
      {data.relation === 'friend' && !data.picked && !data.detail && (
        <span className="pointer-events-none absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-star text-sky" title="Connected">
          <Check size={12} strokeWidth={3} aria-hidden />
        </span>
      )}
      <span className={`${LABEL} text-sm font-semibold`} style={data.labelWidth ? { maxWidth: `calc(${data.labelWidth}px / var(--label-scale, 1))` } : undefined}>
        {data.labelWidth ? <span className="block truncate">{data.name}</span> : data.me ? 'You' : data.name}
        {data.detail && <span className="node-sub block truncate font-medium text-ink-muted">{data.detail}</span>}
      </span>
      <Anchors />
    </div>
  )
}

/** A group: a labelled hull holding its members' faces. */
function GroupNode({ id, data }: NodeProps<Node<GroupData>>) {
  return (
    <div className={`${stateClass(data)} rounded-[28px]`}>
      <button
        type="button"
        onClick={useActivate(id)}
        aria-label={`Group: ${data.name}, ${data.count} members${data.member ? ', you are a member' : ''}`}
        className={`flex min-h-12 cursor-[inherit] items-center gap-2 rounded-[28px] border-2 border-dashed px-3 py-1.5 whitespace-nowrap shadow-soft outline-offset-4 ${data.member ? 'border-star-ink bg-star-soft' : 'border-ink/40 bg-surface'}`}
      >
        <Users size={18} aria-hidden />
        <span className="flex">
          {data.avatars.slice(0, 3).map((avatar, index) => (
            <img key={`${index}-${avatar}`} src={avatarUrl(avatar, 56)} alt="" draggable={false} className={`size-7 rounded-full border-2 border-surface object-cover ${index > 0 ? '-ml-2' : ''}`} />
          ))}
        </span>
        <span className="map-text font-semibold tabular-nums" style={fit('14px', '26px')}>{data.count}</span>
      </button>
      <span className={`${data.labelAbove ? LABEL_ABOVE : LABEL} node-label-group text-sm font-semibold`}>{data.name}</span>
      <Anchors />
    </div>
  )
}

/** Dashed outline left behind while a node is being dragged, showing where it came from. */
function GhostNode() {
  return <div className="pointer-events-none size-full rounded-full border-2 border-dashed border-ink/25" aria-hidden />
}

export const NODE_TYPES = {
  interest: InterestNode,
  merged: MergedNode,
  cluster: ClusterNode,
  topic: TopicNode,
  moment: MomentNode,
  person: PersonNode,
  group: GroupNode,
  ghost: GhostNode,
}
