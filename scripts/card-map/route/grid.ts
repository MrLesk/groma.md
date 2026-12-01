/**
 * The cells of one depth as the wire router sees them: what stands on each cell, and which routed wires use it.
 * A cell's place in every array is `y * width + x`.
 *
 * Two words name the two ways a line can run: `flat` is left to right along a row, `upright` is up and down
 * along a column.
 */
import { cellsOf, padded } from '../text.ts'
import type { Card, CardMapDepth, Surface } from '../types.ts'

/** A card, or the corner or name of a surface: no wire enters. */
export const BLOCKED = 1
/** A flat frame line: a wire may cross it upright, never run along it. */
export const FRAME_FLAT = 2
/** An upright frame line: a wire may cross it flat, never run along it. */
export const FRAME_UPRIGHT = 4
/** One cell from a card: a wire may run here, at a price. */
export const NEAR = 8
export const FRAME = FRAME_FLAT | FRAME_UPRIGHT

/** Cells outside each port that only its own wire may use, so no other wire turns or runs in front of a port. */
const STUB = 2

export interface Grid {
  width: number
  height: number
  /** What stands on each cell: a sum of BLOCKED, FRAME_FLAT, FRAME_UPRIGHT and NEAR. */
  ground: Uint8Array
  /** How many routed wires run flat over each cell. */
  flat: Uint8Array
  /** How many routed wires run upright over each cell. */
  upright: Uint8Array
  /** How many routed wires turn on each cell. */
  corner: Uint8Array
  /** The wire that owns each cell right outside a port, as its place in the depth's wires; -1 elsewhere. */
  stub: Int32Array
}

/** Adds a flag to one cell's ground; cells outside the depth are ignored. */
type Mark = (x: number, y: number, flag: number) => void

/** The cells a surface writes its name on, on its top frame line. */
export function titleCells(surface: Surface): { x: number; y: number; text: string } {
  return { x: surface.bounds.x + 2, y: surface.bounds.y, text: padded(surface.title) }
}

/** How many routed wires run over the cell the same way as a line that is flat (`flat` true) or upright. */
export function wiresSameWay(grid: Grid, cell: number, flat: boolean): number {
  return flat ? grid.flat[cell] : grid.upright[cell]
}

/** How many routed wires run over the cell the other way, so that a flat or upright line would cross them. */
export function wiresOtherWay(grid: Grid, cell: number, flat: boolean): number {
  return flat ? grid.upright[cell] : grid.flat[cell]
}

/** True when a routed wire runs or turns on the cell. */
export function wired(grid: Grid, cell: number): boolean {
  return grid.flat[cell] > 0 || grid.upright[cell] > 0 || grid.corner[cell] > 0
}

/** A surface's four frame lines, its corners, and its name with one cell on each side. */
function markSurface(mark: Mark, surface: Surface): void {
  const { x, y } = surface.bounds
  const right = x + surface.bounds.width - 1
  const bottom = y + surface.bounds.height - 1
  for (let column = x; column <= right; column += 1) {
    mark(column, y, FRAME_FLAT)
    mark(column, bottom, FRAME_FLAT)
  }
  for (let row = y; row <= bottom; row += 1) {
    mark(x, row, FRAME_UPRIGHT)
    mark(right, row, FRAME_UPRIGHT)
  }
  for (const column of [x, right]) {
    mark(column, y, BLOCKED)
    mark(column, bottom, BLOCKED)
  }
  const title = titleCells(surface)
  for (let offset = -1; offset <= cellsOf(title.text); offset += 1) mark(title.x + offset, title.y, BLOCKED)
}

/** A card's own cells, and the ring of cells around it. */
function markCard(mark: Mark, card: Card): void {
  const { x, y, width, height } = card.bounds
  for (let row = y - 1; row <= y + height; row += 1) {
    for (let column = x - 1; column <= x + width; column += 1) {
      const inside = column >= x && column < x + width && row >= y && row < y + height
      mark(column, row, inside ? BLOCKED : NEAR)
    }
  }
}

function groundOf(depth: CardMapDepth): Uint8Array {
  const { width, height } = depth
  const ground = new Uint8Array(width * height)
  const mark: Mark = (x, y, flag) => {
    if (x >= 0 && y >= 0 && x < width && y < height) ground[y * width + x] |= flag
  }
  for (const surface of depth.surfaces) markSurface(mark, surface)
  for (const card of depth.cards) markCard(mark, card)
  return ground
}

/** The grid of a placed depth before any wire is routed: its ground, and the cells reserved outside every port. */
export function gridOf(depth: CardMapDepth): Grid {
  const size = depth.width * depth.height
  const stub = new Int32Array(size).fill(-1)
  depth.wires.forEach((wire, index) => {
    for (const port of [wire.fromPort, wire.toPort]) {
      for (let step = 1; step <= STUB; step += 1) stub[port.y * depth.width + port.x + port.outward * step] = index
    }
  })
  return {
    width: depth.width,
    height: depth.height,
    ground: groundOf(depth),
    flat: new Uint8Array(size),
    upright: new Uint8Array(size),
    corner: new Uint8Array(size),
    stub,
  }
}
