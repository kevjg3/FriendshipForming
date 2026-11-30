import { Background, BackgroundVariant, Panel, ReactFlow, ReactFlowProvider, useReactFlow, useStore, type Edge, type NodeChange, type OnNodeDrag } from '@xyflow/react'
import '@xyflow/react/dist/base.css'
import { Maximize, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { IconButton } from '../components/ui/Button'
import { useElementSize } from '../lib/hooks'
import { CanvasLegend } from './CanvasLegend'
import { EDGE_TYPES, type LinkKind } from './edges'
import { labelScaleAt, MIN_FIT_ZOOM } from './labelScale'
import { CanvasContext, NODE_TYPES, type CanvasNode } from './nodes'

export interface CanvasFocus {
  id: string
  lift?: number
  zoom?: number
}

interface CanvasProps {
  /** Describes the canvas to screen readers. */
  label: string
  nodes: CanvasNode[]
  edges: Edge[]
  onNodesChange: (changes: NodeChange[]) => void
  onActivate: (id: string, modifiers: { shift: boolean }) => void
  onNodeDragStart?: OnNodeDrag
  onNodeDrag?: OnNodeDrag
  onNodeDragStop?: OnNodeDrag
  onBackgroundClick?: () => void
  /** The view is refitted whenever this value changes (or the canvas is resized). */
  fitKey: string
  /** Fit to these nodes instead of everything: on a phone the outer rings are reached by panning. */
  fitIds?: string[]
  /**
   * Bring this node into view. `lift` raises it by that many screen pixels (to clear a card docked
   * at the bottom); `zoom` changes the zoom level, otherwise the current one is kept.
   */
  focus?: CanvasFocus | null
  /** Pixels covered by a docked card or tray, kept clear when fitting the view. */
  inset?: { top?: number; bottom?: number; left?: number }
  /** Extra room (px) above the top photo when fitting, for a two-line caption over it. */
  roomAbove?: number
  /** Reports the zoom level as it changes (for revealing detail when zoomed in). */
  onZoom?: (zoom: number) => void
  /** Kinds of line on this map, explained by a "Map key" button beside the zoom controls. */
  legend?: readonly LinkKind[]
  children?: ReactNode
}

/* Space kept clear around the content for the controls that float over the canvas. */
export const EDGE_PADDING = { top: 64, left: 36, right: 68, bottom: 44 }
/* On a phone the left margin is small, but the right keeps the zoom buttons' column clear (44px + margin). */
const NARROW = { width: 640, left: 14, right: 62 }
/*
 * Labels hang below or above (and spill either side of) their node, outside the box fitView measures. Keep
 * this much extra room when fitting so edge labels never fall into the clipped margin.
 */
const LABEL_ROOM = { top: 40, bottom: 40, side: 40 }
/* Labels keep their on-screen size down to the smallest fitted zoom (zooming out further by hand
   shrinks them), and drop their second line below DETAIL_ZOOM unless hovered, focused or selected. */
const DETAIL_ZOOM = 0.9
const MAX_FIT_ZOOM = 1.15
/** Zoom used when jumping to a moment or person from another screen. */
export const FOCUS_ZOOM = 1.05
/** Wait for the fit animation to finish before moving to the focused node. */
const FOCUS_DELAY_MS = 620

/*
 * React Flow turns off pointer events on nodes that are neither draggable nor selectable unless a
 * click handler is registered. Activation itself is handled by the button inside each node (so it
 * also works from the keyboard); this handler only keeps fixed nodes clickable.
 */
const KEEP_NODES_CLICKABLE = (): void => undefined

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Keeps node labels readable at any zoom by writing --label-scale and data-zoomed-out straight onto
 * the canvas wrapper, so zooming re-renders this empty component rather than the whole map.
 */
function LabelZoom({ target }: { target: RefObject<HTMLDivElement | null> }) {
  const zoom = useStore((state) => state.transform[2])
  useEffect(() => {
    const element = target.current
    if (!element) return
    element.style.setProperty('--label-scale', String(labelScaleAt(zoom)))
    element.toggleAttribute('data-zoomed-out', zoom < DETAIL_ZOOM)
  }, [zoom, target])
  return null
}

function CanvasInner({ label, nodes, edges, onNodesChange, onActivate, onNodeDragStart, onNodeDrag, onNodeDragStop, onBackgroundClick, fitKey, fitIds, focus, inset, roomAbove = 0, onZoom, legend, children }: CanvasProps) {
  const flow = useReactFlow()
  const wrapper = useRef<HTMLDivElement>(null)
  const size = useElementSize(wrapper)
  const fitTargets = useRef(fitIds)
  fitTargets.current = fitIds
  const insetRef = useRef(inset)
  insetRef.current = inset
  const roomAboveRef = useRef(roomAbove)
  roomAboveRef.current = roomAbove
  const sizeRef = useRef(size)
  sizeRef.current = size
  const actions = useMemo(() => ({ activate: onActivate }), [onActivate])

  const fit = (animate: boolean, everything = false) => {
    const targets = everything ? undefined : fitTargets.current?.map((id) => ({ id }))
    const narrow = sizeRef.current.width < NARROW.width
    const padding = {
      top: `${EDGE_PADDING.top + LABEL_ROOM.top + roomAboveRef.current + (insetRef.current?.top ?? 0)}px`,
      left: `${(narrow ? NARROW.left : EDGE_PADDING.left) + LABEL_ROOM.side + (insetRef.current?.left ?? 0)}px`,
      right: `${(narrow ? NARROW.right : EDGE_PADDING.right) + LABEL_ROOM.side}px`,
      bottom: `${EDGE_PADDING.bottom + LABEL_ROOM.bottom + (insetRef.current?.bottom ?? 0)}px`,
    } as const
    void flow.fitView({ padding, minZoom: MIN_FIT_ZOOM, maxZoom: MAX_FIT_ZOOM, duration: animate && !prefersReducedMotion() ? 450 : 0, nodes: targets })
  }

  useEffect(() => {
    if (size.width === 0) return
    const timer = window.setTimeout(() => fit(true), 80)
    return () => window.clearTimeout(timer)
    // Refit only when the layout changes meaningfully, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, size.width, size.height, inset?.top, inset?.bottom, inset?.left, roomAbove])

  const focusNodeId = focus?.id
  const focusLift = focus?.lift ?? 0
  const focusZoom = focus?.zoom
  useEffect(() => {
    if (!focusNodeId) return
    const timer = window.setTimeout(() => {
      const node = flow.getNode(focusNodeId)
      if (!node) return
      const zoom = focusZoom ?? flow.getZoom()
      void flow.setCenter(node.position.x, node.position.y + focusLift / zoom, { zoom, duration: prefersReducedMotion() ? 0 : 420 })
    }, FOCUS_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [focusNodeId, focusLift, focusZoom, flow])

  return (
    <div ref={wrapper} className="sky absolute inset-0" style={{
      '--canvas-clip-top': `${EDGE_PADDING.top + (inset?.top ?? 0)}px`,
      '--canvas-clip-right': `${size.width < NARROW.width ? NARROW.right : EDGE_PADDING.right}px`,
      '--canvas-clip-bottom': `${EDGE_PADDING.bottom + (inset?.bottom ?? 0)}px`,
      '--canvas-clip-left': `${(size.width < NARROW.width ? NARROW.left : EDGE_PADDING.left) + (inset?.left ?? 0)}px`,
    } as CSSProperties}>
      <CanvasContext.Provider value={actions}>
        <ReactFlow
          aria-label={label}
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onNodesChange={onNodesChange}
          onNodeDragStart={onNodeDragStart}
          onNodeDrag={onNodeDrag}
          onNodeDragStop={onNodeDragStop}
          onPaneClick={onBackgroundClick}
          onNodeClick={KEEP_NODES_CLICKABLE}
          onMove={onZoom ? (_, viewport) => onZoom(viewport.zoom) : undefined}
          nodeOrigin={[0.5, 0.5]}
          nodeDragThreshold={4}
          nodesConnectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          elementsSelectable={false}
          selectNodesOnDrag={false}
          zoomOnDoubleClick={false}
          deleteKeyCode={null}
          selectionKeyCode={null}
          multiSelectionKeyCode={null}
          panActivationKeyCode={null}
          minZoom={0.35}
          maxZoom={1.8}
        >
          <Background variant={BackgroundVariant.Dots} gap={34} size={1.2} color="rgb(255 255 255 / 0.16)" />
          <Panel position="top-right" className="!m-3 flex flex-col gap-2">
            <IconButton icon={ZoomIn} label="Zoom in" onClick={() => void flow.zoomIn({ duration: 200 })} />
            <IconButton icon={ZoomOut} label="Zoom out" onClick={() => void flow.zoomOut({ duration: 200 })} />
            <IconButton icon={Maximize} label="Fit everything on screen" onClick={() => fit(true, true)} />
            {legend && legend.length > 0 && <CanvasLegend kinds={legend} />}
          </Panel>
          <LabelZoom target={wrapper} />
          {children}
        </ReactFlow>
      </CanvasContext.Provider>
    </div>
  )
}

/**
 * The constellation canvas used by every graph screen: pan, pinch or scroll to zoom, tap a node to
 * select it, drag a node onto another to combine or connect. Each screen supplies nodes and rules.
 */
export function Canvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  )
}
