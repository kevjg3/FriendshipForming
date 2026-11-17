import { BookOpen, Coffee, Hash, Music, Palette, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import type { RootId } from '../data/taxonomy'
import { rootOf } from './interests'

export interface InterestStyle {
  icon: LucideIcon
  /** Accent as small text (AA contrast on the canvas colour). */
  text: string
  border: string
  bg: string
  soft: string
  /** CSS colour for SVG strokes and inline styles. */
  color: string
}

/* Full class names are spelled out so Tailwind can see them. */
const STARTER_STYLE: Record<RootId, InterestStyle> = {
  books: { icon: BookOpen, text: 'text-books-ink', border: 'border-books', bg: 'bg-books', soft: 'bg-books/10', color: 'var(--color-books)' },
  coffee: { icon: Coffee, text: 'text-coffee-ink', border: 'border-coffee', bg: 'bg-coffee', soft: 'bg-coffee/10', color: 'var(--color-coffee)' },
  food: { icon: UtensilsCrossed, text: 'text-food-ink', border: 'border-food', bg: 'bg-food', soft: 'bg-food/10', color: 'var(--color-food)' },
  music: { icon: Music, text: 'text-music-ink', border: 'border-music', bg: 'bg-music', soft: 'bg-music/10', color: 'var(--color-music)' },
  art: { icon: Palette, text: 'text-art-ink', border: 'border-art', bg: 'bg-art', soft: 'bg-art/10', color: 'var(--color-art)' },
}

/** Interests people create get one of these, chosen from the name so it never changes. */
const PALETTE: InterestStyle[] = [
  { icon: Hash, text: 'text-i1-ink', border: 'border-i1', bg: 'bg-i1', soft: 'bg-i1/10', color: 'var(--color-i1)' },
  { icon: Hash, text: 'text-i2-ink', border: 'border-i2', bg: 'bg-i2', soft: 'bg-i2/10', color: 'var(--color-i2)' },
  { icon: Hash, text: 'text-i3-ink', border: 'border-i3', bg: 'bg-i3', soft: 'bg-i3/10', color: 'var(--color-i3)' },
  { icon: Hash, text: 'text-i4-ink', border: 'border-i4', bg: 'bg-i4', soft: 'bg-i4/10', color: 'var(--color-i4)' },
  { icon: Hash, text: 'text-i5-ink', border: 'border-i5', bg: 'bg-i5', soft: 'bg-i5/10', color: 'var(--color-i5)' },
  { icon: Hash, text: 'text-i6-ink', border: 'border-i6', bg: 'bg-i6', soft: 'bg-i6/10', color: 'var(--color-i6)' },
]

function hash(text: string): number {
  let value = 0
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0
  return value
}

/** Colour and icon for an interest, taken from its top-level interest. */
export function styleFor(interestId: string): InterestStyle {
  const root = rootOf(interestId) ?? interestId
  return root in STARTER_STYLE ? STARTER_STYLE[root as RootId] : PALETTE[hash(root) % PALETTE.length]
}
