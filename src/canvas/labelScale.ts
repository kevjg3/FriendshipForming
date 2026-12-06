/** The furthest out a map is zoomed to fit; zooming out further by hand does shrink its text and lines. */
export const MIN_FIT_ZOOM = 0.5
/** Zoom at which secondary node labels and relationships are visible by default. */
export const DETAIL_ZOOM = 0.9
const MAX_LABEL_SCALE = 1 / MIN_FIT_ZOOM
const STEP = 0.25

/** How much map text grows at this zoom, to keep its size on screen. */
export function labelScaleAt(zoom: number): number {
  return Math.min(MAX_LABEL_SCALE, Math.max(1, 1 / zoom))
}

/** The same, rounded up to a step, for things that redraw when it changes. */
export function labelScaleStepAt(zoom: number): number {
  return Math.ceil(labelScaleAt(zoom) / STEP) * STEP
}
