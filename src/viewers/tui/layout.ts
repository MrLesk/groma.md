import type { Bounds } from '../../types.ts'
import type { Size } from './map/bounds.ts'
import type { ViewerState } from './navigation.ts'

export const HIERARCHY_PANE_WIDTH = 26
export const DETAILS_PANE_WIDTH = 32
export const READING_CONTENT_WIDTH = 80
/** The columns of the details pane that are not text: its frame, and one open column on each side. */
const DETAILS_FRAME = 4
const READING_PANE_WIDTH = READING_CONTENT_WIDTH + DETAILS_FRAME
/** Panes fold before the map gets narrower than this. */
const LEAST_MAP_WIDTH = 40

/** Rows of the screen that are not map: the path with the zooms above it, and what is lit with the keys below it. */
export const ROWS_ABOVE = 1
export const ROWS_BELOW = 3

export interface PaneVisibility {
  hierarchy: boolean
  details: boolean
}

/** Reserve room for the map; the pane receiving keys stays open. */
export function fitPanes(width: number, panes: PaneVisibility, focus: 'architecture' | 'hierarchy' | 'details'): PaneVisibility {
  const next = { ...panes }
  const available = (): number => {
    const hierarchy = next.hierarchy ? HIERARCHY_PANE_WIDTH : 0
    const details = next.details ? DETAILS_PANE_WIDTH : 0
    return width - hierarchy - details
  }
  if (available() >= LEAST_MAP_WIDTH) return next
  if (focus === 'details') next.hierarchy = false
  else next.details = false
  if (available() < LEAST_MAP_WIDTH && focus === 'architecture') next.hierarchy = false
  return next
}

/**
 * The panes a state needs: those the reader keeps open, the one that has the keys, and the details while they show a
 * flow, the project profile or the keys box. All but the first fold again once the reader leaves them.
 */
function openPanes({ panes, focus, overlay, flowReading }: ViewerState): PaneVisibility {
  return {
    hierarchy: panes.hierarchy || focus === 'hierarchy',
    details: panes.details || focus === 'details' || overlay !== undefined || flowReading === true,
  }
}

/** Reading temporarily borrows the map's space; the user's normal pane choices stay intact. */
export function terminalLayout(state: ViewerState): PaneVisibility & { map: boolean; detailsWidth: number } {
  const { width } = state.screen
  const panes = openPanes(state)
  const roomForTask = state.taskRecord !== undefined
    && width >= READING_PANE_WIDTH + LEAST_MAP_WIDTH + (panes.hierarchy ? HIERARCHY_PANE_WIDTH : 0)
  const reading = (state.focus === 'details' || roomForTask) && state.overlay === undefined
    && (state.taskRecord !== undefined || state.sourceView !== undefined || state.diffView !== undefined)
  if (!reading) return { ...fitPanes(width, panes, state.focus), map: true, detailsWidth: DETAILS_PANE_WIDTH }
  const detailsWidth = Math.min(READING_PANE_WIDTH, width)
  const remaining = width - detailsWidth
  return {
    details: panes.details,
    hierarchy: panes.hierarchy && remaining >= HIERARCHY_PANE_WIDTH + LEAST_MAP_WIDTH,
    map: remaining >= LEAST_MAP_WIDTH,
    detailsWidth,
  }
}

/** The room for the map while no pane is open. */
export function mapRoom({ width, height }: Size): Size {
  return { width, height: Math.max(1, height - ROWS_ABOVE - ROWS_BELOW) }
}

/** The cells of the terminal that show the map: all beside the open panes. Behind a pane that takes the whole terminal the map keeps all its room. */
export function mapWindow(state: ViewerState): Bounds {
  const { hierarchy, map, details, detailsWidth } = terminalLayout(state)
  const { width, height } = mapRoom(state.screen)
  if (!map) return { x: 0, y: ROWS_ABOVE, width, height }
  const left = hierarchy ? HIERARCHY_PANE_WIDTH : 0
  return { x: left, y: ROWS_ABOVE, width: Math.max(1, width - left - (details ? detailsWidth : 0)), height }
}

/** Layout and record navigation must wrap at the same width. */
export function detailsContentWidth(state: ViewerState): number {
  return Math.max(1, terminalLayout(state).detailsWidth - DETAILS_FRAME)
}
