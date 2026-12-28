import { RGBA, TextAttributes, type OptimizedBuffer } from '@opentui/core'

import type { Point } from '../../../../types.ts'
import type { MapColors } from '../../atoms/colors.ts'
import type { Size } from '../bounds.ts'

/** One terminal cell. Its colours are #rrggbb. */
export interface Cell {
  /** Empty behind a character that takes two cells. */
  character: string
  ink: string
  ground: string
  bold: boolean
}

/** A picture in terminal cells. The map is drawn here first, because how a route looks depends on the cells it crosses. */
export class CellGrid implements Size {
  readonly width: number
  readonly height: number
  readonly colors: MapColors
  private readonly rows: Cell[][]

  constructor({ width, height }: Size, colors: MapColors) {
    this.width = width
    this.height = height
    this.colors = colors
    const { ink, paper } = colors
    this.rows = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => ({ character: ' ', ink, ground: paper, bold: false })))
  }

  at({ x, y }: Point): Cell | undefined {
    return this.rows[y]?.[x]
  }

  copyTo(buffer: OptimizedBuffer): void {
    const { paper, open } = this.colors
    for (const [y, row] of this.rows.entries()) {
      let start = 0
      while (start < row.length) {
        // Cells that look alike are written together: that is faster, and keeps characters of two cells whole.
        const first = row[start]!
        let text = ''
        let x = start
        for (; x < row.length && looksLike(row[x]!, first); x += 1) text += row[x]!.character
        const ground = first.ground === paper ? open : screenColor(first.ground)
        buffer.drawText(text, start, y, screenColor(first.ink), ground, first.bold ? TextAttributes.BOLD : TextAttributes.NONE)
        start = x
      }
    }
  }
}

function looksLike(a: Cell, b: Cell): boolean {
  return a.ink === b.ink && a.ground === b.ground && a.bold === b.bold
}

const screenColors = new Map<string, RGBA>()

/** The drawing library's form of a colour. Every frame needs the same few hundred, so they are kept. */
function screenColor(colour: string): RGBA {
  const known = screenColors.get(colour) ?? RGBA.fromHex(colour)
  screenColors.set(colour, known)
  return known
}
