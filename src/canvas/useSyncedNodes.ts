import { applyNodeChanges, type Node, type NodeChange } from '@xyflow/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Point } from './geometry'

const SNAP_MS = 380
const SNAP_CLASS = 'snap'

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => Object.is(item, b[index]))
}

function shallowSame(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && sameValue(a[key], b[key]))
}

function sameNode(a: Node, b: Node): boolean {
  const { data: dataA, position: positionA, ...restA } = a
  const { data: dataB, position: positionB, ...restB } = b
  return positionA.x === positionB.x && positionA.y === positionB.y && shallowSame(restA, restB) && shallowSame(dataA ?? {}, dataB ?? {})
}

function withoutSnap(className: string | undefined): string {
  return (className ?? '').split(' ').filter((token) => token && token !== SNAP_CLASS).join(' ')
}

/**
 * React Flow owns measured sizes and in-flight drag positions; the app owns what the nodes mean.
 * This keeps both: nodes derived from app data are merged into React Flow's copies (so measurements
 * survive), and a node can be sent gliding back to its home position after an invalid drop.
 *
 * When the merged result is identical to what is already there, the previous array is kept, so a
 * parent that rebuilds `derived` on every render cannot cause a render loop.
 */
export function useSyncedNodes(derived: Node[]) {
  const [nodes, setNodes] = useState<Node[]>(derived)
  const home = useRef(new Map<string, Point>())
  const snapping = useRef(new Set<string>())
  const timers = useRef(new Set<number>())

  useEffect(() => {
    home.current = new Map(derived.map((node) => [node.id, node.position]))
    setNodes((previous) => {
      const previousById = new Map(previous.map((node) => [node.id, node]))
      const merged = derived.map((next) => {
        const current = previousById.get(next.id)
        if (!current) return next
        const className = snapping.current.has(next.id) ? `${withoutSnap(next.className)} ${SNAP_CLASS}`.trim() : next.className
        return { ...current, ...next, className, position: current.dragging ? current.position : next.position }
      })
      return merged.length === previous.length && merged.every((node, index) => sameNode(node, previous[index])) ? previous : merged
    })
  }, [derived])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((timer) => window.clearTimeout(timer))
  }, [])

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setNodes((current) => applyNodeChanges(changes, current))
  }, [])

  /** Animate a node back to where the layout says it belongs. */
  const snapBack = useCallback((id: string) => {
    const position = home.current.get(id)
    if (!position) return
    snapping.current.add(id)
    setNodes((current) => current.map((node) => (node.id === id ? { ...node, position, className: `${withoutSnap(node.className)} ${SNAP_CLASS}`.trim() } : node)))
    const timer = window.setTimeout(() => {
      timers.current.delete(timer)
      snapping.current.delete(id)
      setNodes((current) => current.map((node) => (node.id === id ? { ...node, className: withoutSnap(node.className) } : node)))
    }, SNAP_MS)
    timers.current.add(timer)
  }, [])

  return { nodes, onNodesChange, snapBack, setNodes }
}
