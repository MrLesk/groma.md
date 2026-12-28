import { MouseButton, type MouseEvent, type RenderableOptions } from '@opentui/core'

import type { Point } from '../../../types.ts'

/** What the reader does to the map with the mouse. Places are cells of the map's window. */
export interface PointerHandlers {
  onClick(at: Point): void
  /** Follows an `onClick` at the same place. */
  onDoubleClick(at: Point): void
  /** The wheel or a drag moves the camera by this many cells. */
  onPan(by: Point): void
  /** The wheel with Ctrl goes one zoom closer (1) or out (-1). */
  onZoom(step: 1 | -1, at: Point): void
}

/** The pointer may tremble this many cells in a click before it counts as a drag. */
const CLICK_CELLS = 1
const DOUBLE_CLICK_MS = 450
/** One turn of the wheel sends many events, which count as one zoom. */
const WHEEL_ZOOM_MS = 350
/** Cells one wheel event moves the map: a cell is about twice as high as it is wide. */
const WHEEL_STEP: Point = { x: 2, y: 1 }

type MouseOptions = Pick<RenderableOptions, 'onMouseDown' | 'onMouseDrag' | 'onMouseUp' | 'onMouseScroll'>

/** The mouse options of the part of the screen that shows the map. `origin` is where that part starts on the terminal. */
export function pointerOptions(handlers: PointerHandlers, origin: () => Point): MouseOptions {
  let pressed: { at: Point; last: Point; drags: boolean } | undefined
  let clicked: { at: Point; time: number } | undefined
  let lastZoom = 0
  const placeOf = ({ x, y }: MouseEvent): Point => ({ x: x - origin().x, y: y - origin().y })

  function click(at: Point): void {
    const again = clicked !== undefined && isNear(clicked.at, at) && performance.now() - clicked.time < DOUBLE_CLICK_MS
    clicked = again ? undefined : { at, time: performance.now() }
    if (again) handlers.onDoubleClick(at)
    else handlers.onClick(at)
  }

  function wheel(event: MouseEvent): void {
    const direction = event.scroll!.direction
    const step = direction === 'up' || direction === 'left' ? -1 : 1
    if (event.modifiers.ctrl) {
      if (performance.now() - lastZoom < WHEEL_ZOOM_MS) return
      lastZoom = performance.now()
      handlers.onZoom(step === -1 ? 1 : -1, placeOf(event))
      return
    }
    const sideways = direction === 'left' || direction === 'right' || event.modifiers.shift
    handlers.onPan(sideways ? { x: step * WHEEL_STEP.x, y: 0 } : { x: 0, y: step * WHEEL_STEP.y })
  }

  return {
    onMouseDown(event) {
      if (event.button !== MouseButton.LEFT) return
      const at = placeOf(event)
      pressed = { at, last: at, drags: false }
    },
    onMouseDrag(event) {
      const at = placeOf(event)
      if (pressed === undefined || (!pressed.drags && isNear(pressed.at, at))) return
      handlers.onPan({ x: pressed.last.x - at.x, y: pressed.last.y - at.y })
      pressed = { ...pressed, last: at, drags: true }
    },
    onMouseUp(event) {
      const drags = pressed?.drags ?? true
      pressed = undefined
      if (!drags) click(placeOf(event))
    },
    onMouseScroll: wheel,
  }
}

function isNear(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= CLICK_CELLS
}
