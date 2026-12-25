import type { Point } from '../../types.ts'
import { mapRoom, mapWindow } from './layout.ts'
import { fits, type Size } from './map/bounds.ts'
import { stopInTheMiddle, type MapView } from './map/camera.ts'
import { idsInFocus, type Lit } from './map/lit.ts'
import { mapOf, type ZoomedMap } from './map/map.ts'
import { choiceAt, firstInside, nextStop, type MapDirection } from './map/stops.ts'
import { ZOOMS, nextZoom, type Zoom } from './map/zoom.ts'
import type { TerminalViewModel } from './model.ts'
import type { ViewerAction, ViewerState } from './navigation.ts'
import { withChosen } from './navigation-selection.ts'
import { closeWork } from './work/model.ts'

/** Cells that Shift with an arrow key moves the map. */
const PANS: Partial<Record<ViewerAction, Point>> = {
  'pan-up': { x: 0, y: -4 },
  'pan-down': { x: 0, y: 4 },
  'pan-left': { x: -10, y: 0 },
  'pan-right': { x: 10, y: 0 },
}

/**
 * The map at the zoom of a state, set out in the room beside the open panes. When it does not fit there it stays as it is
 * without them, and the reader moves over it: moving its boxes would not help.
 */
export function shownMap(world: TerminalViewModel, state: ViewerState): ZoomedMap {
  const room = mapWindow(state)
  const beside = mapOf(world, state.zoom, room)
  return fits(beside.layout, room) ? beside : mapOf(world, state.zoom, mapRoom(state.screen))
}

/** The map behind its window, with what is lit in view. */
export function mapViewOf(world: TerminalViewModel, state: ViewerState, lit?: Lit): MapView {
  const { layout } = shownMap(world, state)
  return { layout, window: mapWindow(state), camera: state.camera, focus: idsInFocus(lit) }
}

/** The map opens at the closest of the first three zooms that shows all of it. */
export function openingZoom(world: TerminalViewModel, screen: Size): Zoom {
  const room = mapRoom(screen)
  return (['components', 'containers'] as const).find(zoom => fits(mapOf(world, zoom, room).layout, room)) ?? 'system'
}

/**
 * Zooms with what is chosen and what is lit. Where a zoom does not draw the chosen element or group, the box that stands
 * for it is chosen in its place, and a closer zoom returns to it.
 */
export function zoomTo(world: TerminalViewModel, state: ViewerState, zoom: Zoom): ViewerState {
  const wanted = state.returnId ?? state.currentId
  const drawn = wanted === undefined ? undefined : shownMap(world, { ...state, zoom }).layout.places.get(wanted)?.key
  if (drawn === state.currentId) return { ...state, zoom }
  return withChosen(world, state, {
    zoom, currentId: drawn, returnId: drawn === wanted ? undefined : wanted,
    flowReading: state.flowReading, activeActionId: state.activeActionId,
  })
}

/** Zooming, and moving the map without choosing anything. Both work from every pane. */
export function reduceZoomAndPan(world: TerminalViewModel, state: ViewerState, action: ViewerAction): ViewerState | undefined {
  if (action === 'closer') return zoomTo(world, state, nextZoom(state.zoom, 1))
  if (action === 'out') return zoomTo(world, state, nextZoom(state.zoom, -1))
  const zoom = ZOOMS.find(name => name === action)
  if (zoom !== undefined) return zoomTo(world, state, zoom)
  const by = PANS[action]
  return by === undefined ? undefined : panBy(state, by)
}

export function panBy(state: ViewerState, by: Point): ViewerState {
  return { ...state, camera: { x: state.camera.x + by.x, y: state.camera.y + by.y } }
}

/** An arrow key chooses the next stop that way. With nothing chosen it starts in the middle of the window. */
export function moveChosen(world: TerminalViewModel, state: ViewerState, direction: MapDirection): ViewerState {
  const view = mapViewOf(world, state)
  const next = state.currentId === undefined ? stopInTheMiddle(view) : nextStop(view.layout, state.currentId, direction)
  return next === undefined ? state : chooseOnMap(world, state, next)
}

/**
 * One step further in: from a system, a container or a group to the first thing inside it, and from anything else one
 * zoom closer. Undefined where the map has nothing further in.
 */
export function goIn(world: TerminalViewModel, state: ViewerState): ViewerState | undefined {
  const inside = chooseFirstInside(world, state)
  if (inside !== undefined || state.zoom === 'close-up') return inside
  const closer = zoomTo(world, state, nextZoom(state.zoom, 1))
  // A box that stood for something chosen before gives way to that.
  const isSame = closer.currentId === state.currentId
  return (isSame ? chooseFirstInside(world, closer) : undefined) ?? closer
}

function chooseFirstInside(world: TerminalViewModel, state: ViewerState): ViewerState | undefined {
  // While a task is lit, the map does not show what was chosen before.
  if (state.currentId === undefined || state.work !== undefined) return undefined
  const first = firstInside(shownMap(world, state).layout, state.currentId)
  return first === undefined ? undefined : chooseOnMap(world, state, first)
}

/** The panes follow what is chosen on the map: the tasks, the revision list, the project profile and the keys box make room. */
function chooseOnMap(world: TerminalViewModel, state: ViewerState, currentId: string | undefined): ViewerState {
  return withChosen(world, { ...closeWork(state), history: undefined, overlay: undefined }, { currentId, focus: 'architecture' })
}

/** The element or the group at a cell of the map's window. */
export function choiceUnder(world: TerminalViewModel, state: ViewerState, at: Point): string | undefined {
  return choiceAt(shownMap(world, state).layout, { x: at.x + state.camera.x, y: at.y + state.camera.y })
}

/** A click chooses what is under it. On open ground it chooses nothing, and the tasks stay. */
export function clickMap(world: TerminalViewModel, state: ViewerState, at: Point): ViewerState {
  const id = choiceUnder(world, state, at)
  return id === undefined && state.work !== undefined ? state : chooseOnMap(world, state, id)
}
