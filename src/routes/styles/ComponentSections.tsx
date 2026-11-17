import { Bookmark, BookOpen, Coffee, GripVertical, Link2, MapPin, Network, Users } from 'lucide-react'
import { Label, Section } from './Section'

/* Fixed Unsplash photos so placeholders match the content they illustrate */
const PHOTOS: Record<string, string> = {
  'corner-books': 'photo-1507842217343-583bb7270b66',
  'juniper-coffee': 'photo-1495474472287-4d71bcdd2085',
  'alex-avatar': 'photo-1500648767791-00dcc994a43e',
  'maya-avatar': 'photo-1494790108377-be9c29b29330',
  'group-a': 'photo-1438761681033-6461ffad8d80',
  'group-b': 'photo-1506794778202-cad84cf45f1d',
  'group-c': 'photo-1500648767791-00dcc994a43e',
}

const PHOTO = (key: string, w = 600, h = 750): string =>
  `https://images.unsplash.com/${PHOTOS[key]}?w=${w}&h=${h}&fit=crop&auto=format`

export function FeedCardSection() {
  return (
    <Section id="feed-card" title="Feed card">
      <article className="max-w-sm overflow-hidden rounded-card border border-line bg-surface shadow-soft">
        <header className="flex items-center gap-3 p-4">
          <img src={PHOTO('alex-avatar', 80, 80)} alt="" className="size-10 rounded-full object-cover" />
          <div>
            <p className="font-semibold">Alex</p>
            <p className="flex items-center gap-1 text-sm text-ink-muted">
              <MapPin size={14} aria-hidden /> Rittenhouse, Philadelphia
            </p>
          </div>
        </header>
        <img src={PHOTO('corner-books')} alt="Bookstore shelves at Corner Books" className="aspect-[4/5] w-full object-cover" draggable={false} />
        <div className="space-y-3 p-4">
          <p>A quiet corner in the city. Found a first edition I&apos;ve been hunting for.</p>
          <div className="flex gap-2">
            <span className="rounded-full border border-books px-3 py-0.5 text-sm font-medium text-books">Books</span>
            <span className="rounded-full border border-books/40 px-3 py-0.5 text-sm text-books">Indie bookstores</span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button type="button" className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-ink py-2.5 font-semibold text-canvas">
              <Link2 size={18} aria-hidden /> Connect moment
            </button>
            <button type="button" aria-label="Save moment" className="rounded-full border border-line p-2.5 hover:bg-canvas">
              <Bookmark size={18} aria-hidden />
            </button>
            <button type="button" aria-label="Show in constellation" className="rounded-full border border-line p-2.5 hover:bg-canvas">
              <Network size={18} aria-hidden />
            </button>
          </div>
        </div>
      </article>
    </Section>
  )
}

const CLUSTER_STATES = [
  { label: 'Idle', className: 'border-books' },
  { label: 'Selected', className: 'border-books ring-4 ring-books/25 scale-105' },
  { label: 'Dragging', className: 'border-books scale-110 shadow-lift rotate-2' },
  { label: 'Valid target', className: 'border-lavender ring-8 ring-lavender/40' },
  { label: 'Invalid drop', className: 'border-danger border-dashed opacity-70' },
]

function ClusterNode({ className, label }: { className: string; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className={`flex size-24 flex-col items-center justify-center rounded-full border-4 bg-surface text-books transition ${className}`}>
        <BookOpen size={22} aria-hidden />
        <span className="text-sm font-semibold text-ink">Books</span>
        <span className="text-[13px] text-ink-muted">18 nearby</span>
      </div>
      <Label>{label}</Label>
    </div>
  )
}

export function NodeSection() {
  return (
    <Section id="nodes" title="Graph nodes" note="Shown on the sky, as on every map. Each node type differs by shape and icon, not only colour.">
      <div className="sky rounded-card p-5">
      <h3 className="mb-3 font-semibold">Interest cluster states</h3>
      <div className="flex flex-wrap gap-6">
        {CLUSTER_STATES.map((s) => (
          <ClusterNode key={s.label} {...s} />
        ))}
        <div className="flex flex-col items-center">
          <div className="flex h-24 items-center rounded-full border-4 border-star bg-surface px-5">
            <BookOpen size={20} className="text-books" aria-hidden />
            <span className="mx-2 font-semibold">Books + Coffee</span>
            <Coffee size={20} className="text-coffee" aria-hidden />
          </div>
          <Label>Merged · 7 moments · Separate</Label>
        </div>
      </div>

      <h3 className="mt-8 mb-3 font-semibold">Node types</h3>
      <div className="flex flex-wrap items-end gap-8">
        <div className="flex flex-col items-center">
          <img src={PHOTO('corner-books', 160, 160)} alt="" className="size-20 rounded-full border-4 border-books object-cover" />
          <Label>Moment · circular photo</Label>
        </div>
        <div className="flex flex-col items-center">
          <div className="relative">
            <img src={PHOTO('maya-avatar', 120, 120)} alt="" className="size-14 rounded-full object-cover ring-2 ring-ink ring-offset-2 ring-offset-canvas" />
          </div>
          <Label>Person · avatar + ring</Label>
        </div>
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1 rounded-[28px] border-2 border-dashed border-music bg-music/10 px-3 py-2">
            <Users size={18} className="text-music" aria-hidden />
            {['a', 'b', 'c'].map((s) => (
              <img key={s} src={PHOTO(`group-${s}`, 80, 80)} alt="" className="-ml-1 size-8 rounded-full border-2 border-surface object-cover" />
            ))}
            <span className="ml-1 text-sm font-semibold">Vinyl Circle · 5</span>
          </div>
          <Label>Group · hull with members</Label>
        </div>
      </div>
      </div>
    </Section>
  )
}

const EDGES = [
  { label: 'Suggested', stroke: 'var(--color-ink-muted)', dash: '2 6', width: 1.5, className: '' },
  { label: 'Pending', stroke: 'var(--color-lavender)', dash: '8 8', width: 2.5, className: 'edge-pending' },
  { label: 'Accepted', stroke: 'var(--color-star)', dash: undefined, width: 3, className: '' },
]

export function EdgeSection() {
  return (
    <Section id="edges" title="Connection edges">
      <div className="sky space-y-4 rounded-card p-5">
        {EDGES.map((e) => (
          <div key={e.label} className="flex items-center gap-4">
            <svg width="220" height="20" aria-hidden>
              <line x1="4" y1="10" x2="216" y2="10" stroke={e.stroke} strokeWidth={e.width} strokeDasharray={e.dash} strokeLinecap="round" className={e.className} />
            </svg>
            <span className="font-medium">{e.label}</span>
          </div>
        ))}
        <span className="inline-block rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium shadow-soft">
          You both like <span className="text-lavender-ink">Indie bookstores</span>
        </span>
        <Label>Why-label pill shown on an edge</Label>
      </div>
    </Section>
  )
}

export function PlanCardSection() {
  return (
    <Section id="plan" title="Plan stop card & empty state">
      <div className="flex flex-col gap-6 md:flex-row">
        <div className="flex max-w-md flex-1 items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-soft">
          <GripVertical size={18} className="text-ink-muted" aria-label="Drag to reorder" />
          <img src={PHOTO('juniper-coffee', 120, 120)} alt="" className="size-14 rounded-xl object-cover" />
          <div className="flex-1">
            <p className="font-semibold">Coffee &amp; new reads</p>
            <p className="flex items-center gap-1 text-sm text-ink-muted">
              <MapPin size={14} aria-hidden /> Juniper Coffee · 3:00 PM
            </p>
          </div>
        </div>
        <div className="flex max-w-md flex-1 flex-col items-center justify-center rounded-card border-2 border-dashed border-line p-6 text-center">
          <p className="font-semibold">No stops yet</p>
          <p className="text-sm text-ink-muted">Drag a moment here or tap “Add to plan”.</p>
        </div>
      </div>
    </Section>
  )
}
