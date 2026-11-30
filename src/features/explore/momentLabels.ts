import type { LinkEdge } from '../../canvas/edges'
import { routeMomentLink, type Box, type LabelRoom, type Point } from '../../canvas/geometry'
import type { CanvasNode, MomentData } from '../../canvas/nodes'

/*
 * Roughly how big map text is, in px at scale 1 (14px semibold). A little generous, since a label
 * that lands a few pixels wide of its box would still touch its neighbour.
 */
const CHAR = 7.5
const LINE = 20
const CAPTION = { padding: 8, gap: 6, maxWidth: 128 }
const PILL = { padding: 22, height: 26, maxWidth: 176 }
const BADGE = { width: 76, height: 22, rise: 0.08 }
const COMPACT = 0.78
/** How far the outline on a selected or connectable photo reaches past its edge. */
const OUTLINE = 7

/** The space each photo takes on the map, with its caption and match badge. */
function nodeBoxes(node: CanvasNode, scale: number): Box[] {
  const size = node.width ?? 0
  const { x, y } = node.position
  const around = size + (node.data.active || node.data.drop ? OUTLINE * 2 : 0)
  const boxes: Box[] = [{ x, y, width: around, height: around }]
  if (node.type === 'person') {
    // The only person on this map is you.
    const height = LINE * scale
    return [...boxes, { x, y: y + size / 2 + CAPTION.gap + height / 2, width: ('You'.length * CHAR + CAPTION.padding) * scale, height }]
  }
  if (node.type !== 'moment') return boxes
  const { title, subtitle, labelAbove, compactCaption, labelWidth, match, quiet } = node.data as MomentData
  if (match) boxes.push({ x, y: y + size / 2 - BADGE.rise * size - BADGE.height / 2, width: BADGE.width * scale, height: BADGE.height * scale })
  if (quiet) return boxes
  const longest = Math.max(title.length, subtitle?.length ?? 0) * CHAR * scale
  const width = Math.min(longest, labelWidth ?? CAPTION.maxWidth * scale) + CAPTION.padding * scale
  const height = LINE * (subtitle ? 2 : 1) * scale
  const edge = compactCaption ? size * (COMPACT - 0.5) : size / 2 + CAPTION.gap
  return [...boxes, { x, y: labelAbove ? y - edge - height / 2 : y + edge + height / 2, width, height }]
}

/**
 * Gives each line's label a spot clear of photos, captions and the labels placed before it, so list
 * the lines that matter most first. A line with no free spot goes unlabelled rather than covering
 * something: the cards say what connected posts share, and name possible connections.
 */
export function placeLineLabels(edges: readonly LinkEdge[], nodes: readonly CanvasNode[], scale: number): LinkEdge[] {
  const at = new Map<string, Point>(nodes.map((node) => [node.id, node.position]))
  const boxesOf = (some: readonly CanvasNode[]) => some.flatMap((node) => nodeBoxes(node, scale))
  const photos = boxesOf(nodes)
  // Photos that have stepped back may sit behind a label, but only when nowhere else is free.
  const activePhotos = boxesOf(nodes.filter((node) => !node.data.dim))
  const labels: Box[] = []
  return edges.map((edge) => {
    const start = at.get(edge.source)
    const end = at.get(edge.target)
    if (!edge.data?.label || edge.data.dim || !start || !end) return edge
    const size = { width: Math.min(edge.data.label.length * CHAR + PILL.padding, PILL.maxWidth) * scale, height: PILL.height * scale }
    const obstacles = edge.data.obstacles ?? []
    const room = [photos, activePhotos]
      .map<LabelRoom>((avoid) => ({ ...size, avoid: [...avoid, ...labels] }))
      .find((option) => routeMomentLink(start, end, obstacles, option)[3])
    if (!room) return { ...edge, data: { ...edge.data, label: undefined } }
    const [, x, y] = routeMomentLink(start, end, obstacles, room)
    labels.push({ x, y, ...size })
    return { ...edge, data: { ...edge.data, room } }
  })
}
