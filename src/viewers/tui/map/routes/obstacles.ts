import type { Bounds, Point } from '../../../../types.ts'
import { textWidth } from '../../atoms/text.ts'
import { FRAME_ROOM, ZONE_ROOM } from '../layout/text.ts'
import type { MapBox, MapLayout } from '../layout/layout.ts'

/** What stands on a cell. A route may cross the line of a frame, but not follow it. */
export type CellKind = 'open' | 'blocked' | 'line across' | 'line down'

const KINDS: readonly CellKind[] = ['open', 'blocked', 'line across', 'line down']

/** The cells of a map, numbered row by row, and what stands on each. */
export class Obstacles {
  readonly columns: number
  readonly cells: number
  private readonly rows: number
  private readonly kinds: Uint8Array

  constructor({ width, height, boxes }: MapLayout) {
    this.columns = width
    this.rows = height
    this.cells = this.columns * this.rows
    this.kinds = new Uint8Array(this.cells)
    for (const box of boxes) this.add(box)
  }

  kindOf(cell: number): CellKind {
    return KINDS[this.kinds[cell]!]!
  }

  holds({ x, y }: Point): boolean {
    return x >= 0 && y >= 0 && x < this.columns && y < this.rows
  }

  cellAt({ x, y }: Point): number {
    return y * this.columns + x
  }

  pointAt(cell: number): Point {
    return { x: cell % this.columns, y: Math.floor(cell / this.columns) }
  }

  private add({ look, bounds, title }: MapBox): void {
    if (look === 'zone') this.fill({ ...bounds, width: textWidth(title) + ZONE_ROOM - 1, height: 1 }, 'blocked')
    else if (look === 'frame') this.outline(bounds, textWidth(title) + FRAME_ROOM - 2)
    else this.fill(bounds, 'blocked')
  }

  /** The line of a frame. Its corners and its title are in the way like any text. */
  private outline({ x, y, width, height }: Bounds, title: number): void {
    const [right, bottom] = [x + width - 1, y + height - 1]
    for (const row of [y, bottom]) this.fill({ x, y: row, width, height: 1 }, 'line across')
    for (const column of [x, right]) this.fill({ x: column, y, width: 1, height }, 'line down')
    this.fill({ x, y, width: title, height: 1 }, 'blocked')
    for (const corner of [{ x: right, y }, { x, y: bottom }, { x: right, y: bottom }]) this.fill({ ...corner, width: 1, height: 1 }, 'blocked')
  }

  private fill({ x, y, width, height }: Bounds, kind: CellKind): void {
    for (let row = y; row < y + height; row += 1) {
      const start = this.cellAt({ x, y: row })
      this.kinds.fill(KINDS.indexOf(kind), start, start + width)
    }
  }
}
