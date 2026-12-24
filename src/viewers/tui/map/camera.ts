import type { Bounds, Point } from '../../../types.ts'
import { around } from './bounds.ts'
import type { MapLayout } from './layout/layout.ts'
import { nearestStop } from './stops.ts'

/** The map behind its window on the terminal. */
export interface MapView {
  layout: MapLayout
  /** The cells of the terminal that show the map. */
  window: Bounds
  /** The cell of the map in the top left corner of the window. */
  camera: Point
  /** The elements to keep in view, the most important one first: the chosen one, both ends of a flow's step, or all that a task touches. */
  focus: readonly string[]
}

/** Cells that stay visible around what the camera follows, and before the start of something larger than the window. */
const MARGIN: Point = { x: 6, y: 3 }
const MARGIN_BEFORE = 2

/**
 * The camera for the next view. `next.camera` is where the camera is now. When that is not where it was, the reader has
 * moved the map or left a search, and it stays there. `pointed` is the element under the mouse of the reader who
 * chooses it or zooms at it: it stays under the mouse.
 */
export function nextCamera(before: MapView | undefined, next: MapView, pointed?: string): Point {
  if (before === undefined || before.camera.x !== next.camera.x || before.camera.y !== next.camera.y) return inside(next, next.camera)
  if (before.layout.zoom !== next.layout.zoom) {
    const underMouse = placeOf(next, pointed)
    if (underMouse !== undefined) return inside(next, followed(underMouse, carried(before, next, pointed), next.window))
    const centre = boundsInFocus(next) ?? placeOf(next, elementInTheMiddle(before))
    return centre === undefined ? inside(next, next.camera) : inside(next, centredOn(centre, next.window))
  }
  // A pane that opens and a map that changes leave the middle of the window where it is.
  const camera = carried(before, next, elementInTheMiddle(before))
  const isNew = pointed === undefined && before.focus.join() !== next.focus.join()
  const hasMoved = before.layout !== next.layout || !sameBounds(before.window, next.window)
  // Something new comes into view, and what was in view stays there. Otherwise the reader's own choice of place counts.
  const focus = isNew || (hasMoved && isInView(before)) ? boundsInFocus(next) : undefined
  return inside(next, focus === undefined ? camera : followed(focus, camera, next.window))
}

/** Keeps the start of an element where it is on the terminal. */
function carried(before: MapView, next: MapView, id: string | undefined): Point {
  const [from, to] = [placeOf(before, id), placeOf(next, id)]
  const { x, y } = next.camera
  const shift = from === undefined || to === undefined ? { x: 0, y: 0 } : { x: to.x - from.x, y: to.y - from.y }
  return { x: x + shift.x + next.window.x - before.window.x, y: y + shift.y + next.window.y - before.window.y }
}

export function elementInTheMiddle({ layout, window, camera }: MapView): string | undefined {
  return nearestStop(layout, { x: camera.x + window.width / 2, y: camera.y + window.height / 2 })
}

function placeOf({ layout }: MapView, id: string | undefined): Bounds | undefined {
  return id === undefined ? undefined : layout.places.get(id)?.bounds
}

/** Around everything in focus when the window can show all of it, else around the first. */
function boundsInFocus(view: MapView): Bounds | undefined {
  const places = view.focus.flatMap(id => placeOf(view, id) ?? [])
  if (places.length === 0) return undefined
  const all = around(places)
  return all.width <= view.window.width && all.height <= view.window.height ? all : places[0]
}

function isInView(view: MapView): boolean {
  const focus = boundsInFocus(view)
  const { window, camera } = view
  return focus !== undefined && focus.x < camera.x + window.width && focus.x + focus.width > camera.x
    && focus.y < camera.y + window.height && focus.y + focus.height > camera.y
}

function centredOn({ x, y, width, height }: Bounds, window: Bounds): Point {
  // Of something larger than the window, the start is in view: that is where its title stands.
  const start = (from: number, size: number, room: number): number => size > room - 2 * MARGIN_BEFORE ? from - MARGIN_BEFORE : Math.round(from + (size - room) / 2)
  return { x: start(x, width, window.width), y: start(y, height, window.height) }
}

/** Moves the camera just far enough to show a rectangle with a margin around it. Of a larger one it shows the start. */
function followed({ x, y, width, height }: Bounds, camera: Point, window: Bounds): Point {
  const kept = (now: number, from: number, size: number, room: number, most: number): number => {
    const margin = size > room ? MARGIN_BEFORE : Math.min(most, Math.floor((room - size) / 2))
    return Math.min(from - margin, Math.max(now, from + size + margin - room))
  }
  return { x: kept(camera.x, x, width, window.width, MARGIN.x), y: kept(camera.y, y, height, window.height, MARGIN.y) }
}

/** A map that fits the window stands in its middle. A larger one always fills it. */
function inside({ layout, window }: MapView, camera: Point): Point {
  const kept = (now: number, map: number, room: number): number =>
    map <= room ? -Math.floor((room - map) / 2) : Math.max(0, Math.min(map - room, now))
  return { x: kept(camera.x, layout.width, window.width), y: kept(camera.y, layout.height, window.height) }
}

function sameBounds(a: Bounds, b: Bounds): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}
