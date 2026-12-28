import type { FrameBufferRenderable } from '@opentui/core'

import type { Point } from '../../../types.ts'
import type { MapColors } from '../atoms/colors.ts'
import { CellGrid } from './drawing/cells.ts'
import { drawEmptyWorld } from './drawing/empty.ts'
import { paintMorph } from './drawing/morph.ts'
import { paintMap, type MapPicture } from './drawing/paint.ts'
import { ZOOMS } from './zoom.ts'

/** How long the way to another zoom or to a changed map takes, and the way over the same map. */
const MORPH_MS = 220
const GLIDE_MS = 130
const FRAME_MS = 16
/** The dots on the routes of a flow go one cell further in this time. */
const CLOCK_MS = 90

/** Paints one picture on its way, from 0 at the start to 1 at the end. */
type PaintAt = (t: number, grid: CellGrid) => void

/** The map on the screen. It moves from one picture to the next, and is still while nothing changes, except for the dots of a lit flow. */
export class MovingMap {
  private readonly surface: FrameBufferRenderable
  private shown: MapPicture | undefined
  private clock = 0
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(surface: FrameBufferRenderable) {
    this.surface = surface
  }

  /** Shows the next picture: at once, or with a short way there. Showing another one before it arrives ends the way. */
  show(next: MapPicture, moves: boolean): void {
    this.stop()
    const last = this.shown
    this.shown = next
    if (!moves || last === undefined) this.rest(next)
    else if (last.map !== next.map) this.move(next, MORPH_MS, morphBetween(last, next))
    else if (last.camera.x !== next.camera.x || last.camera.y !== next.camera.y) this.move(next, GLIDE_MS, glideBetween(last, next))
    else this.rest(next)
  }

  /** Shows the invitation of a project without an architecture. The next map does not come out of the last one. */
  showEmpty(projectTitle: string, colors: MapColors): void {
    this.stop()
    this.shown = undefined
    drawEmptyWorld(this.surface.frameBuffer, projectTitle, colors)
    this.surface.requestRender()
  }

  stop(): void {
    clearTimeout(this.timer)
  }

  private move(next: MapPicture, duration: number, paintAt: PaintAt): void {
    const start = performance.now()
    const frame = (): void => {
      const t = (performance.now() - start) / duration
      if (t >= 1) {
        this.rest(next)
        return
      }
      // Fast at first, then slower.
      this.paint(next.colors, grid => paintAt(1 - (1 - t) ** 3, grid))
      this.timer = setTimeout(frame, FRAME_MS)
    }
    frame()
  }

  private rest(picture: MapPicture): void {
    this.paint(picture.colors, grid => paintMap(picture, this.clock, grid))
    if (!picture.lit?.isFlow) return
    this.clock += 1
    this.timer = setTimeout(() => this.rest(picture), CLOCK_MS)
  }

  private paint(colors: MapColors, draw: (grid: CellGrid) => void): void {
    const { surface } = this
    if (surface.isDestroyed) return
    const grid = new CellGrid(surface.frameBuffer, colors)
    draw(grid)
    grid.copyTo(surface.frameBuffer)
    surface.requestRender()
  }
}

function morphBetween(last: MapPicture, next: MapPicture): PaintAt {
  const goesOut = ZOOMS.indexOf(next.map.layout.zoom) < ZOOMS.indexOf(last.map.layout.zoom)
  return goesOut
    ? (t, grid) => paintMorph(next, last, 1 - t, next.lit, grid)
    : (t, grid) => paintMorph(last, next, t, next.lit, grid)
}

function glideBetween(last: MapPicture, next: MapPicture): PaintAt {
  const part = (from: number, to: number, t: number): number => Math.round(from + (to - from) * t)
  return (t, grid) => {
    const camera: Point = { x: part(last.camera.x, next.camera.x, t), y: part(last.camera.y, next.camera.y, t) }
    paintMap({ ...next, camera }, 0, grid)
  }
}
