import {
  Bookmark,
  CalendarPlus,
  Check,
  ChevronDown,
  Compass,
  GripVertical,
  HandHeart,
  Lightbulb,
  Link2,
  MapPin,
  MessageCircle,
  Network,
  Plus,
  Rss,
  User,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Label, Section } from './Section'

interface Swatch {
  name: string
  hex: string
  className: string
  use: string
}

const CORE_SWATCHES: Swatch[] = [
  { name: 'Canvas', hex: '#F8F7F4', className: 'bg-canvas', use: 'Page background' },
  { name: 'Surface', hex: '#FFFFFF', className: 'bg-surface', use: 'Cards, trays' },
  { name: 'Ink', hex: '#252525', className: 'bg-ink', use: 'Primary text' },
  { name: 'Ink muted', hex: '#5A5A5A', className: 'bg-ink-muted', use: 'Secondary text (AA)' },
  { name: 'Line', hex: '#E4E1DA', className: 'bg-line', use: 'Borders, edges' },
  { name: 'Lavender', hex: '#A99BEF', className: 'bg-lavender', use: 'Primary action, pending' },
  { name: 'Lavender ink', hex: '#4F3FB0', className: 'bg-lavender-ink', use: 'Lavender as text' },
  { name: 'Sage', hex: '#A8C9B0', className: 'bg-sage', use: 'Accepted connection' },
  { name: 'Sage ink', hex: '#35603F', className: 'bg-sage-ink', use: 'Sage as text' },
  { name: 'Danger', hex: '#B42318', className: 'bg-danger', use: 'Errors' },
]

const INTEREST_SWATCHES: Swatch[] = [
  { name: 'Books', hex: '#7A5FA8', className: 'bg-books', use: 'Interest accent' },
  { name: 'Coffee', hex: '#B5643C', className: 'bg-coffee', use: 'Interest accent' },
  { name: 'Food', hex: '#6B7A2C', className: 'bg-food', use: 'Interest accent' },
  { name: 'Music', hex: '#2F7F86', className: 'bg-music', use: 'Interest accent' },
  { name: 'Art', hex: '#C9566B', className: 'bg-art', use: 'Interest accent' },
]

function SwatchGrid({ swatches }: { swatches: Swatch[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {swatches.map((s) => (
        <div key={s.name} className="overflow-hidden rounded-card border border-line bg-surface">
          <div className={`h-16 ${s.className}`} />
          <div className="p-3">
            <p className="font-semibold">{s.name}</p>
            <p className="font-mono text-sm text-ink-muted">{s.hex}</p>
            <p className="text-sm text-ink-muted">{s.use}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export function ColorSection() {
  return (
    <Section
      id="colors"
      title="Colors"
      note="Lavender and sage are fills; their -ink variants are used whenever the color is text, so contrast stays at least 4.5:1."
    >
      <SwatchGrid swatches={CORE_SWATCHES} />
      <h3 className="mt-8 mb-3 font-semibold">Interest accents</h3>
      <SwatchGrid swatches={INTEREST_SWATCHES} />
    </Section>
  )
}

export function TypographySection() {
  return (
    <Section id="type" title="Typography" note="Fraunces for display titles, Inter for UI and body. Minimum 14px on laptop, 16px on phone.">
      <div className="space-y-5">
        <div>
          <p className="font-display text-4xl">Moments unfolding near you</p>
          <Label>Display · Fraunces 600 · 36px</Label>
        </div>
        <div>
          <p className="font-display text-2xl">A Bookish Afternoon</p>
          <Label>Page title · Fraunces 600 · 24px</Label>
        </div>
        <div>
          <p className="text-xl font-bold">Bring two moments together</p>
          <Label>Heading · Inter 700 · 20px</Label>
        </div>
        <div>
          <p className="text-lg font-semibold">Corner Books, Rittenhouse</p>
          <Label>Subheading · Inter 600 · 18px</Label>
        </div>
        <div>
          <p className="text-base">A quiet corner in the city. Found a first edition I&apos;ve been hunting for months.</p>
          <Label>Body · Inter 400 · 16px</Label>
        </div>
        <div>
          <p className="text-base font-medium">You both like Indie bookstores</p>
          <Label>Body emphasis · Inter 500 · 16px</Label>
        </div>
        <div>
          <p className="text-sm text-ink-muted">Posted 2h ago · Rittenhouse, Philadelphia</p>
          <Label>Caption · Inter 400 · 14px · ink-muted</Label>
        </div>
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-wider text-ink-muted">Private shared space</p>
          <Label>Overline label · Inter 600 · 13px · uppercase</Label>
        </div>
        <div>
          <p className="text-base tabular-nums">2:00 PM – 3:00 PM</p>
          <Label>Times · Inter tabular numerals</Label>
        </div>
      </div>
    </Section>
  )
}

const ICONS: Array<{ Icon: LucideIcon; name: string; use: string }> = [
  { Icon: Compass, name: 'Compass', use: 'Explore' },
  { Icon: Rss, name: 'Rss', use: 'Feed' },
  { Icon: Network, name: 'Network', use: 'Constellation' },
  { Icon: Link2, name: 'Link2', use: 'Connect moment' },
  { Icon: UserPlus, name: 'UserPlus', use: 'Add person' },
  { Icon: Users, name: 'Users', use: 'Group / invite' },
  { Icon: HandHeart, name: 'HandHeart', use: 'Accept connection' },
  { Icon: MessageCircle, name: 'MessageCircle', use: 'Chat' },
  { Icon: User, name: 'User', use: 'Profile' },
  { Icon: Bookmark, name: 'Bookmark', use: 'Save' },
  { Icon: CalendarPlus, name: 'CalendarPlus', use: 'Make a plan' },
  { Icon: Lightbulb, name: 'Lightbulb', use: 'Plan idea' },
  { Icon: MapPin, name: 'MapPin', use: 'Location' },
  { Icon: Plus, name: 'Plus', use: 'Post / add stop' },
  { Icon: GripVertical, name: 'GripVertical', use: 'Reorder' },
  { Icon: ChevronDown, name: 'ChevronDown', use: 'Dropdown' },
  { Icon: Check, name: 'Check', use: 'Success' },
  { Icon: X, name: 'X', use: 'Close / remove' },
]

export function IconSection() {
  return (
    <Section id="icons" title="Icons" note="lucide-react outline icons, 1.75 stroke. No star or sparkle icons on social actions.">
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {ICONS.map(({ Icon, name, use }) => (
          <div key={name} className="flex flex-col items-center gap-2 rounded-card border border-line bg-surface p-4 text-center">
            <Icon size={24} strokeWidth={1.75} aria-hidden />
            <p className="text-sm font-medium">{name}</p>
            <p className="text-[13px] text-ink-muted">{use}</p>
          </div>
        ))}
      </div>
    </Section>
  )
}
