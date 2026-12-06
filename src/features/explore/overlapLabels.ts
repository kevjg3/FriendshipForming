import type { LinkEdge } from '../../canvas/edges'
import { routeMomentLink, type Box } from '../../canvas/geometry'
import type { CanvasNode } from '../../canvas/nodes'
import { interestName } from '../../lib/interests'

/** Put higher-priority counts in free space first. Hide an edge if its count would cover a label or circle. */
export function placeOverlapLabels(edges: readonly LinkEdge[], nodes: readonly CanvasNode[], scale: number): LinkEdge[] {
  const at = new Map(nodes.map((node) => [node.id, node.position]))
  const labelBoxes: Box[] = []
  const nodeBoxes = nodes.flatMap<Box>((node) => {
    if (node.type === 'topic') {
      return [{ ...node.position, width: (interestName(node.id).length * 7.5 + 50) * scale, height: 38 * scale }]
    }
    const width = (node.width ?? 0) + 10
    const height = (node.height ?? node.width ?? 0) + 10
    const body = { ...node.position, width, height }
    return node.data.mine && !node.data.active
      ? [body, { ...node.position, y: node.position.y - height / 2, width: 50 * scale, height: 22 * scale }]
      : [body]
  })
  return edges.flatMap((edge) => {
    const start = at.get(edge.source)
    const end = at.get(edge.target)
    if (!edge.data?.label || edge.data.dim || !start || !end) return [edge]
    const size = { width: (edge.data.label.length * 8 + 23) * scale, height: 29 * scale }
    const room = { ...size, avoid: [...nodeBoxes, ...labelBoxes] }
    const [, x, y, fits] = routeMomentLink(start, end, edge.data.obstacles ?? [], room)
    if (!fits) return []
    labelBoxes.push({ x, y, ...size })
    return [{ ...edge, data: { ...edge.data, room } }]
  })
}
