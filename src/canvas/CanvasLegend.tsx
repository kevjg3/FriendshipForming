import { Info } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { IconButton } from '../components/ui/Button'
import { LINK_MEANING, LINK_STYLE, type LinkKind } from './edges'

interface CanvasLegendProps {
  /** The kinds of line this map draws, in the order to explain them. */
  kinds: readonly LinkKind[]
}

const SWATCH = { width: 36, height: 10 }

/** One line drawn exactly as the map draws it, so the key and the map always match. */
function Swatch({ kind }: { kind: LinkKind }) {
  const style = LINK_STYLE[kind]
  return (
    // Drawn on a patch of night sky, in the map's own colours.
    <span className="sky flex shrink-0 rounded-md bg-canvas px-1.5 py-1.5">
      <svg width={SWATCH.width} height={SWATCH.height} aria-hidden>
        <line
          x1="2" y1={SWATCH.height / 2} x2={SWATCH.width - 2} y2={SWATCH.height / 2}
          stroke={style.stroke} strokeWidth={style.width} strokeDasharray={style.dash} strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

/**
 * "What do the lines mean?": a small key opened from the map's controls. Closed by default so the
 * map stays uncluttered; Escape or the button closes it again.
 */
export function CanvasLegend({ kinds }: CanvasLegendProps) {
  const [open, setOpen] = useState(false)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="relative">
      <IconButton icon={Info} label="Map key" className={open ? '!bg-lavender-soft' : ''} aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)} />
      {open && (
        <div id={id} role="group" aria-label="Map key" className="paper absolute top-0 right-full mr-2 w-64 rounded-card border border-line bg-surface p-3 text-ink shadow-lift">
          <p className="text-sm font-semibold">What the lines mean</p>
          <ul className="mt-2 space-y-2">
            {kinds.map((kind) => (
              <li key={kind} className="flex items-center gap-2.5 text-sm">
                <Swatch kind={kind} />
                <span>{LINK_MEANING[kind]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
