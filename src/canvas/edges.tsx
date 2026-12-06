import { BaseEdge, EdgeLabelRenderer, getStraightPath, useStore, type Edge, type EdgeProps } from '@xyflow/react'
import type { CSSProperties } from 'react'
import { routeMomentLink, type LabelRoom, type MapObstacle } from './geometry'
import { labelScaleStepAt } from './labelScale'

export type LinkKind = 'tree' | 'overlap' | 'member' | 'suggested' | 'pending' | 'accepted' | 'friend'

export interface LinkData extends Record<string, unknown> {
  kind: LinkKind
  label?: string
  /** Makes the label a button (used to merge two interests from their overlap count). */
  onLabelClick?: () => void
  labelHint?: string
  obstacles?: MapObstacle[]
  /** Set when the label has a free spot: the line bends if it must to reach it. */
  room?: LabelRoom
  weight?: number
  dim?: boolean
  opacity?: number
  emphasized?: boolean
  /** Interest affinity on the discovery map, rather than an existing social relationship. */
  discovery?: boolean
}

export type LinkEdge = Edge<LinkData, 'link'>

const MAX_OVERLAP_WIDTH = 7

/** `steady` lines keep their thickness on screen as the map zooms out, like its text does. */
export const LINK_STYLE: Record<LinkKind, { stroke: string; width: number; dash?: string; animated?: boolean; steady?: boolean }> = {
  tree: { stroke: 'color-mix(in srgb, var(--color-line) 82%, var(--color-lavender))', width: 1.25, steady: true },
  overlap: { stroke: 'color-mix(in srgb, var(--color-line) 48%, var(--color-ink-muted))', width: 2, steady: true },
  member: { stroke: 'var(--color-line)', width: 1.5, dash: '2 6' },
  suggested: { stroke: 'var(--color-ink)', width: 3, dash: '0.1 8', steady: true },
  pending: { stroke: 'var(--color-lavender)', width: 3, dash: '9 8', animated: true, steady: true },
  accepted: { stroke: 'var(--color-star)', width: 3.5, steady: true },
  friend: { stroke: 'var(--color-star)', width: 2 },
}

/** What each kind of line means, for the map key. */
export const LINK_MEANING: Record<LinkKind, string> = {
  tree: 'Thin branches connect an interest to its subtopics.',
  overlap: 'Thicker lines mean more shared moments. Select a line or its count to combine.',
  member: 'Belongs to this group',
  suggested: 'Possible connection (something in common)',
  pending: 'Request waiting for a reply',
  accepted: 'Connected',
  friend: 'Connected with each other',
}

/**
 * Every line in every constellation. The style carries meaning and never relies on colour alone:
 * dotted = suggested, moving dashes = waiting for a reply, solid = accepted.
 */
function LinkEdgeView({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<LinkEdge>) {
  const kind = data?.kind ?? 'tree'
  const style = LINK_STYLE[kind]
  const [path, labelX, labelY] = data?.obstacles || data?.room
    ? routeMomentLink({ x: sourceX, y: sourceY }, { x: targetX, y: targetY }, data.obstacles ?? [], data.room)
    : getStraightPath({ sourceX, sourceY, targetX, targetY })
  const width = kind === 'overlap' ? Math.min(MAX_OVERLAP_WIDTH, 1.3 + Math.log2(1 + (data?.weight ?? 1)) * 1.35)
    : data?.discovery ? Math.min(4, 1.4 + (data.weight ?? 0) * 0.28) : style.width
  const quietDiscovery = data?.discovery && !data.emphasized
  const strokeWidth = quietDiscovery ? width * 0.82 : width + (data?.emphasized ? 0.7 : 0)
  const zoomScale = useStore((state) => labelScaleStepAt(state.transform[2]))
  const scale = style.steady ? zoomScale : 1
  const dash = style.dash?.split(' ').map((part) => Number(part) * scale)
  const label = data?.label

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        className={style.animated ? 'edge-pending' : undefined}
        style={{
          stroke: style.stroke,
          strokeWidth: strokeWidth * scale,
          strokeDasharray: dash?.join(' '),
          strokeLinecap: 'round',
          opacity: data?.opacity ?? (data?.dim ? 0.18 : quietDiscovery ? 0.34 : 1),
          transition: 'opacity 180ms ease, stroke-width 180ms ease',
          // One full dash and gap, so the moving dashes loop without a jump.
          '--dash-shift': dash && `${-dash.reduce((sum, part) => sum + part, 0)}px`,
        } as CSSProperties}
        interactionWidth={data?.onLabelClick ? 18 : 0}
      />
      {label && !data?.dim && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-auto absolute"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, zIndex: 5 }}
          >
            {data?.onLabelClick ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  data.onLabelClick?.()
                }}
                title={data.labelHint}
                aria-label={data.labelHint}
                className="map-steady min-h-7 rounded-full border border-line bg-surface px-2.5 text-sm font-semibold text-ink tabular-nums shadow-soft hover:border-lavender hover:bg-lavender-soft"
              >
                {label}
              </button>
            ) : (
              <span className="map-steady block max-w-44 truncate rounded-full border border-line bg-surface px-2.5 py-0.5 text-sm font-semibold text-lavender-ink shadow-soft">
                {label}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

export const EDGE_TYPES = { link: LinkEdgeView }

export function link(id: string, source: string, target: string, data: LinkData): LinkEdge {
  return { id, source, target, type: 'link', data, focusable: false, selectable: false, className: data.onLabelClick ? 'cursor-pointer' : undefined }
}
