import { Panel, ViewportPortal } from '@xyflow/react'
import { useEffect, useState } from 'react'
import { midpoint, ring, type Point } from '../../canvas/geometry'
import { discoverySpacing } from './discoveryLayout'

interface CommunityRegion {
  id: string
  outline: string
  color: string
  size: number
}

function hullSide(points: readonly Point[]) {
  const side: Point[] = []
  for (const point of points) {
    while (side.length >= 2) {
      const a = side[side.length - 2]
      const b = side[side.length - 1]
      if ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 0) break
      side.pop()
    }
    side.push(point)
  }
  return side.slice(0, -1)
}

/** Round the outline around member photos and leave room for the lines of text beneath them. */
export function buildCommunityRegions(
  items: readonly { id: string; cluster: string; diameter: number }[], positions: ReadonlyMap<string, Point>,
  colorFor: (cluster: string) => string = () => 'var(--color-lavender)',
) {
  const groups = new Map<string, { color: string; size: number; samples: Point[] }>()
  for (const { id, cluster, diameter } of items) {
    const position = positions.get(id)
    if (!position) continue
    const key = cluster || id
    const group = groups.get(key) ?? { color: colorFor(cluster), size: 0, samples: [] }
    group.samples.push(...ring({ x: position.x, y: position.y + 9 }, diameter / 2 + 26, 10, undefined, diameter / 2 + 32))
    group.size++
    groups.set(key, group)
  }
  return [...groups].map(([id, { color, size, samples }]) => {
    const points = samples.sort((a, b) => a.x - b.x || a.y - b.y)
    const hull = [...hullSide(points), ...hullSide([...points].reverse())]
    const start = midpoint(hull[hull.length - 1], hull[0])
    const arcs = hull.map((point, index) => {
      const next = midpoint(point, hull[(index + 1) % hull.length])
      return `Q ${point.x} ${point.y} ${next.x} ${next.y}`
    })
    return { id, color, size, outline: `M ${start.x} ${start.y} ${arcs.join(' ')} Z` }
  })
}

export function CommunityRegions({ regions, focused, label, hidden, diameter, wide, onRegionHover }: {
  regions: CommunityRegion[]
  focused?: string
  label?: string
  hidden?: boolean
  diameter: number
  wide: boolean
  onRegionHover?: (id: string | null) => void
}) {
  const [layer, setLayer] = useState<SVGSVGElement | null>(null)
  const { unit, horizontalScale } = discoverySpacing(diameter, wide)
  const active = hidden ? undefined : regions.find(({ id }) => id === focused)

  useEffect(() => {
    const svg = layer
    const canvas = svg?.closest<HTMLDivElement>('.react-flow')
    if (!svg || !canvas || !onRegionHover || hidden) return
    let active: string | null = null
    const report = (id: string | null) => {
      if (id === active) return
      active = id
      onRegionHover(id)
    }
    const clear = () => report(null)
    const preview = (event: PointerEvent) => {
      // Keep the paths transparent to input while testing the point on the background.
      if (event.buttons || event.pointerType === 'touch' || !(event.target instanceof Element) || !event.target.matches('.react-flow__pane')) {
        clear()
        return
      }
      const matrix = svg.getScreenCTM()
      if (!matrix) return
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
      const hit = Array.from(svg.querySelectorAll<SVGPathElement>('[data-hover-region]')).find((path) => path.isPointInFill(point))
      report(hit?.dataset.community ?? null)
    }
    canvas.addEventListener('pointermove', preview, { passive: true })
    canvas.addEventListener('pointerleave', clear)
    return () => {
      canvas.removeEventListener('pointermove', preview)
      canvas.removeEventListener('pointerleave', clear)
      clear()
    }
  }, [layer, hidden, onRegionHover])

  return (
    <>
      <ViewportPortal>
        <svg ref={setLayer} aria-hidden className="pointer-events-none absolute top-0 left-0 -z-10 overflow-visible" width={1} height={1}>
          {regions.length > 0 && (
            <g fill="none" stroke="var(--color-ink)" strokeWidth={1} strokeDasharray="3 9" opacity={active || hidden ? 0.04 : 0.08}
              className="motion-safe:transition-opacity motion-safe:duration-150">
              {[1.23, 2.3, 3.55].map((guide) => <ellipse key={guide} rx={unit * guide * horizontalScale} ry={unit * guide} />)}
            </g>
          )}
          {regions.map(({ id, outline, color, size }) => (
            <path key={id} d={outline} fill={color} fillOpacity={0.065} stroke={color} strokeOpacity={0.2} strokeWidth={1.25}
              data-community={id} data-community-focused={active?.id === id || undefined} data-hover-region={size > 1 || undefined}
              className={hidden ? undefined : 'motion-safe:transition-opacity motion-safe:duration-150'}
              opacity={active?.id === id ? 1 : 0} />
          ))}
        </svg>
      </ViewportPortal>
      {active && label && (
        <Panel position="bottom-left" className="pointer-events-none !m-3 max-w-[min(16rem,60vw)]">
          <span className="block truncate text-sm font-semibold" style={{ color: active.color }}>{label}</span>
        </Panel>
      )}
    </>
  )
}
