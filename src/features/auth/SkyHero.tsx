import { Logo } from '../../app/Logo'
import { styleFor } from '../../lib/interestStyle'
import { interestName } from '../../lib/interests'

type Layout = 'band' | 'panel'

/** A star in the drawing: an interest, placed in percent of the band (phone) or panel (laptop). */
interface Star {
  id: string
  band: [number, number]
  panel: [number, number]
}

const STARS: Star[] = [
  { id: 'books', band: [22, 58], panel: [22, 30] },
  { id: 'coffee', band: [62, 28], panel: [52, 18] },
  { id: 'music', band: [87, 54], panel: [80, 34] },
  { id: 'art', band: [65, 82], panel: [66, 62] },
  { id: 'food', band: [39, 86], panel: [32, 60] },
]

/* Faint lines between neighbouring interests; the starlight line is the connection being made. */
const LINES: Array<[string, string]> = [
  ['coffee', 'music'],
  ['music', 'art'],
  ['art', 'food'],
  ['food', 'books'],
  ['books', 'art'],
]
const STARLIGHT: [string, string] = ['books', 'coffee']

/* Background specks, placed by a fixed formula so the sky looks the same on every visit. */
const SPECKS = Array.from({ length: 46 }, (_, index) => ({
  x: (index * 37.3) % 100,
  y: (index * 61.7 + 13) % 100,
  size: index % 5 === 0 ? 2 : 1,
}))

const STAR_SIZE: Record<Layout, string> = {
  band: 'size-16 [&>svg]:size-4 text-[13px]',
  panel: 'size-[clamp(5rem,9vw,7.5rem)] [&>svg]:size-[clamp(1.1rem,1.6vw,1.5rem)] text-[clamp(1rem,1.5vw,1.35rem)]',
}

function point(id: string, layout: Layout): [number, number] {
  const star = STARS.find((item) => item.id === id) ?? STARS[0]
  return star[layout]
}

interface LineProps {
  from: string
  to: string
  layout: Layout
  className: string
}

/* Percent coordinates (no viewBox) keep strokes crisp and let the starlight line draw in by length. */
function Line({ from, to, layout, className }: LineProps) {
  const [x1, y1] = point(from, layout)
  const [x2, y2] = point(to, layout)
  return <line x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`} pathLength={1} className={className} />
}

function Constellation({ layout, className }: { layout: Layout; className: string }) {
  return (
    <div className={`absolute inset-0 ${className}`}>
      <svg className="absolute inset-0 size-full">
        {LINES.map(([from, to]) => (
          <Line key={`${from}-${to}`} from={from} to={to} layout={layout} className="stroke-line [stroke-width:1.5]" />
        ))}
        <Line from={STARLIGHT[0]} to={STARLIGHT[1]} layout={layout} className="starlight-draw stroke-star [stroke-linecap:round] [stroke-width:3.5]" />
      </svg>
      {STARS.map((star) => {
        const style = styleFor(star.id)
        const Icon = style.icon
        const [x, y] = star[layout]
        return (
          <span
            key={star.id}
            className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-[3px] bg-surface shadow-soft ${style.border} ${STAR_SIZE[layout]}`}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <Icon className={style.text} strokeWidth={2} />
            <span className="font-display leading-tight">{interestName(star.id)}</span>
          </span>
        )
      })}
    </div>
  )
}

/**
 * The sign-in page's sky: the starter interests drawn as a constellation, with the line between two
 * of them drawing in once. Decorative only; the headline carries the message.
 */
export function SkyHero() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {SPECKS.map((speck, index) => (
        <span key={index} className="absolute rounded-full bg-white/40" style={{ left: `${speck.x}%`, top: `${speck.y}%`, width: speck.size, height: speck.size }} />
      ))}
      <Constellation layout="band" className="md:hidden" />
      <Constellation layout="panel" className="hidden md:block" />
    </div>
  )
}

/** Mark and name, set on the sky. */
export function SkyWordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <Logo size={40} />
      <span className="font-display text-3xl">Moment</span>
    </div>
  )
}
