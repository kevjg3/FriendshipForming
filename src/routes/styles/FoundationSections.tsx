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
  /** Its value in dark mode, when that differs. */
  dark?: string
  className: string
  use: string
}

const CORE_SWATCHES: Swatch[] = [
  { name: 'Paper', hex: '#F3F4F8', dark: '#14172B', className: 'bg-canvas', use: 'Page background' },
  { name: 'Surface', hex: '#FFFFFF', dark: '#1E2240', className: 'bg-surface', use: 'Cards, trays' },
  { name: 'Ink', hex: '#1B1E33', dark: '#FFFFFF', className: 'bg-ink', use: 'Text, primary buttons' },
  { name: 'Ink muted', hex: '#565B75', dark: '#BFC4E6', className: 'bg-ink-muted', use: 'Secondary text (AA)' },
  { name: 'Line', hex: '#DCDFE9', dark: '#3A4170', className: 'bg-line', use: 'Borders' },
  { name: 'Sky', hex: '#1D2348', className: 'bg-sky', use: 'Behind every map' },
  { name: 'Starlight', hex: '#FFC93C', dark: '#FFD66B', className: 'bg-star', use: 'Accepted, shared, Post' },
  { name: 'Starlight ink', hex: '#6B4F00', dark: '#FFE29A', className: 'bg-star-ink', use: 'Starlight as text' },
  { name: 'Periwinkle', hex: '#6E79E0', dark: '#AEB8FF', className: 'bg-lavender', use: 'Waiting, selection' },
  { name: 'Periwinkle ink', hex: '#3B45A8', dark: '#C3CAFF', className: 'bg-lavender-ink', use: 'Periwinkle as text' },
  { name: 'Scrim', hex: '#1B1E33 at 40%', dark: '#06081C at 65%', className: 'bg-scrim', use: 'Behind an open sheet' },
  { name: 'Go', hex: '#3FBF6F', dark: '#7FDC9B', className: 'bg-go', use: "Plan answer: I'm in" },
  { name: 'Go ink', hex: '#1F7A44', dark: '#B5ECC4', className: 'bg-go-ink', use: 'Go as text' },
  { name: 'Danger', hex: '#B42318', dark: '#FF8A80', className: 'bg-danger', use: "Errors, plan answer: can't" },
]

const INTEREST_SWATCHES: Swatch[] = [
  { name: 'Books', hex: '#7A5FA8', dark: '#B9A2F0', className: 'bg-books', use: 'Interest accent' },
  { name: 'Coffee', hex: '#B5643C', dark: '#F0A27A', className: 'bg-coffee', use: 'Interest accent' },
  { name: 'Food', hex: '#6B7A2C', dark: '#C2D27A', className: 'bg-food', use: 'Interest accent' },
  { name: 'Music', hex: '#2F7F86', dark: '#7FD3DA', className: 'bg-music', use: 'Interest accent' },
  { name: 'Art', hex: '#C9566B', dark: '#F28FA3', className: 'bg-art', use: 'Interest accent' },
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
            {s.dark && <p className="font-mono text-sm text-ink-muted">Dark: {s.dark}</p>}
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
      note="Maps sit on the sky; everything else is paper. Starlight and periwinkle are fills; their -ink variants are used whenever the colour is text, so contrast stays at least 4.5:1. On the sky, and everywhere in dark mode, every interest colour switches to a lighter glow."
    >
      <SwatchGrid swatches={CORE_SWATCHES} />
      <h3 className="mt-8 mb-3 font-semibold">Interest accents</h3>
      <SwatchGrid swatches={INTEREST_SWATCHES} />
    </Section>
  )
}

export function TypographySection() {
  return (
    <Section id="type" title="Typography" note="One family, Bricolage Grotesque: its narrow width at a heavy weight for display, regular width for UI and body. Minimum 14px on laptop, 16px on phone.">
      <div className="space-y-5">
        <div>
          <p className="font-display text-4xl">Moments unfolding near you</p>
          <Label>Display · Bricolage narrow 720 · 36px</Label>
        </div>
        <div>
          <p className="font-display text-2xl">A Bookish Afternoon</p>
          <Label>Page title · Bricolage narrow 720 · 24px</Label>
        </div>
        <div>
          <p className="text-xl font-semibold">Bring two moments together</p>
          <Label>Heading · Bricolage 700 · 20px</Label>
        </div>
        <div>
          <p className="text-lg font-semibold">Corner Books, Rittenhouse</p>
          <Label>Subheading · Bricolage 600 · 18px</Label>
        </div>
        <div>
          <p className="text-base">A quiet corner in the city. Found a first edition I&apos;ve been hunting for months.</p>
          <Label>Body · Bricolage 400 · 16px</Label>
        </div>
        <div>
          <p className="text-base font-medium">You both like Indie bookstores</p>
          <Label>Body emphasis · Bricolage 500 · 16px</Label>
        </div>
        <div>
          <p className="text-sm text-ink-muted">Posted 2h ago · Rittenhouse, Philadelphia</p>
          <Label>Caption · Bricolage 400 · 14px · ink-muted</Label>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink-muted">Private shared space</p>
          <Label>Section label · Bricolage 600 · 14px · sentence case</Label>
        </div>
        <div>
          <p className="text-base tabular-nums">2:00 PM – 3:00 PM</p>
          <Label>Times · tabular numerals</Label>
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
            <p className="text-sm text-ink-muted">{use}</p>
          </div>
        ))}
      </div>
    </Section>
  )
}
