import type { Point } from '../../types.ts'
import { mapRoom, mapWindow } from './layout.ts'
import { elementInTheMiddle, type MapView } from './map/camera.ts'
import { elementsInFocus, type Lit } from './map/lit.ts'
import { mapOf, type ZoomedMap } from './map/map.ts'
import type { Size } from './map/bounds.ts'
import { elementAt, nextStop, type MapDirection } from './map/stops.ts'
import { ZOOMS, drawnElement, nextZoom, type Zoom } from './map/zoom.ts'
import type { TerminalViewModel } from './model.ts'
import type { ViewerAction, ViewerState } from './navigation.ts'
import { elementsById, withChosen } from './navigation-selection.ts'
import { closeWork } from './work/model.ts'

/** Cells that Shift with an arrow key moves the map. */
const PANS: Partial<Record<ViewerAction, Point>> = {
  'pan-up': { x: 0, y: -4 },
  'pan-down': { x: 0, y: 4 },
  'pan-left': { x: -10, y: 0 },
  'pan-right': { x: 10, y: 0 },
}

/** The map at the zoom of a state. */
export function shownMap(world: TerminalViewModel, state: ViewerState): ZoomedMap {
  return mapOf(world, state.zoom, mapRoom(state.screen))
}

/** The map behind its window, with what is lit in view. */
export function mapViewOf(world: TerminalViewModel, state: ViewerState, lit?: Lit): MapView {
  const { layout } = shownMap(world, state)
  return { layout, window: mapWindow(state), camera: state.camera, focus: elementsInFocus(lit) }
}

/** The map opens at the closest of the first three zooms that shows all of it. */
export function openingZoom(world: TerminalViewModel, screen: Size): Zoom {
  const room = mapRoom(screen)
  const fits = (zoom: Zoom): boolean => {
    const { width, height } = mapOf(world, zoom, room).layout
    return width <= room.width && height <= room.height
  }
  return (['components', 'containers'] as const).find(fits) ?? 'system'
}

/**
 * Zooms with the chosen element and what is lit. Where a zoom does not draw the element, the box around it is chosen in
 * its place, and a closer zoom returns to it.
 */
export function zoomTo(world: TerminalViewModel, state: ViewerState, zoom: Zoom): ViewerState {
  const wanted = state.returnId ?? state.currentId
  const drawn = wanted === undefined ? undefined : drawnElement(elementsById(world), zoom, wanted)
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

/** An arrow key chooses the next element that way. With nothing chosen it starts in the middle of the window. */
export function moveChosen(world: TerminalViewModel, state: ViewerState, direction: MapDirection): ViewerState {
  const view = mapViewOf(world, state)
  const next = state.currentId === undefined ? elementInTheMiddle(view) : nextStop(view.layout, state.currentId, direction)
  return next === undefined ? state : chooseOnMap(world, state, next)
}

/** The panes follow what is chosen on the map: the tasks, the revision list, the project profile and the keys box make room. */
function chooseOnMap(world: TerminalViewModel, state: ViewerState, currentId: string | undefined): ViewerState {
  return withChosen(world, { ...closeWork(state), history: undefined, overlay: undefined }, { currentId, focus: 'architecture' })
}

/** The element at a cell of the map's window. */
export function elementUnder(world: TerminalViewModel, state: ViewerState, at: Point): string | undefined {
  return elementAt(shownMap(world, state).layout, { x: at.x + state.camera.x, y: at.y + state.camera.y })
}

/** A click chooses the element under it. On open ground it chooses nothing, and the tasks stay. */
export function clickMap(world: TerminalViewModel, state: ViewerState, at: Point): ViewerState {
  const id = elementUnder(world, state, at)
  return id === undefined && state.work !== undefined ? state : chooseOnMap(world, state, id)
}
