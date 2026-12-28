import type { Bounds, Point } from '../../../../types.ts'
import type { MapColors } from '../../atoms/colors.ts'
import { cellsOf } from '../../atoms/text.ts'
import type { Cell, CellGrid } from './cells.ts'

/**
 * Draws at the cells of the map. The camera is the cell of the map in the top left corner of the window;
 * whatever lies outside the window is left out.
 */
export class Pen {
  readonly window: Bounds
  readonly colors: MapColors
  private readonly grid: CellGrid

  constructor(grid: CellGrid, camera: Point) {
    this.grid = grid
    this.colors = grid.colors
    this.window = { ...camera, width: grid.width, height: grid.height }
  }

  /** The cell of the window that shows a cell of the map. */
  cellAt({ x, y }: Point): Cell | undefined {
    return this.grid.at({ x: x - this.window.x, y: y - this.window.y })
  }

  put(at: Point, character: string, ink: string, bold = false): void {
    const cell = this.cellAt(at)
    if (cell !== undefined) Object.assign(cell, { character, ink, bold })
  }

  write({ x, y }: Point, text: string, ink: string, bold = false): void {
    let column = x
    for (const { character, width } of cellsOf(text)) {
      const cells = Array.from({ length: width }, (_, index) => this.cellAt({ x: column + index, y }))
      // A character of two cells is drawn whole or not at all.
      if (cells.every(cell => cell !== undefined)) {
        for (const [index, cell] of cells.entries()) Object.assign(cell, { character: index === 0 ? character : '', ink, bold })
      }
      column += width
    }
  }

  /** Lays an empty ground. */
  fill({ x, y, width, height }: Bounds, ground: string): void {
    const { window } = this
    const right = Math.min(x + width, window.x + window.width)
    const bottom = Math.min(y + height, window.y + window.height)
    for (let row = Math.max(y, window.y); row < bottom; row += 1) {
      for (let column = Math.max(x, window.x); column < right; column += 1) {
        Object.assign(this.cellAt({ x: column, y: row })!, { character: ' ', ground })
      }
    }
  }
}
