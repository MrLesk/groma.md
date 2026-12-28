/**
 * One painted depth as an SVG picture. A large depth is far bigger than a terminal window, so a picture is the
 * way to see it whole.
 */
import type { Cell } from '../paint/paint.ts'
import type { Palette } from '../paint/palette.ts'

/** One cell in pixels, sized for 14 px monospace text. */
const CELL = { width: 8, height: 16 }
/** How far below the top of its cell a glyph's baseline lies. */
const BASELINE = 12.85
/** Pixels of ground around the cells. */
const PAD = 12

const escapeXml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** One rectangle for every stretch of neighbouring cells in a row that share a fill other than the ground. */
function fillRects(row: readonly Cell[], y: number, ground: string): string[] {
  const rects: string[] = []
  let start = 0
  while (start < row.length) {
    const fill = row[start].fill
    let end = start
    while (end < row.length && row[end].fill === fill) end += 1
    if (fill !== ground) {
      const width = (end - start) * CELL.width
      rects.push(`<rect x="${PAD + start * CELL.width}" y="${y}" width="${width}" height="${CELL.height}" fill="${fill}"/>`)
    }
    start = end
  }
  return rects
}

function glyphTexts(row: readonly Cell[], y: number): string[] {
  return row.flatMap((cell, column) => {
    if (cell.glyph === ' ') return []
    const x = PAD + column * CELL.width + CELL.width / 2
    const weight = cell.bold ? ' font-weight="bold"' : ''
    return [`<text x="${x}" y="${(y + BASELINE).toFixed(2)}" fill="${cell.ink}"${weight}>${escapeXml(cell.glyph)}</text>`]
  })
}

/** The cells as an SVG document. `palette` is the palette they were painted in; it gives the ground around them. */
export function svgOf(cells: readonly (readonly Cell[])[], palette: Palette): string {
  const width = (cells[0]?.length ?? 0) * CELL.width + PAD * 2
  const height = cells.length * CELL.height + PAD * 2
  const rowY = (row: number): number => PAD + row * CELL.height
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="${palette.ground}"/>`,
    ...cells.flatMap((row, index) => fillRects(row, rowY(index), palette.ground)),
    '<g font-family="Menlo, Consolas, monospace" font-size="14" text-anchor="middle">',
    ...cells.flatMap((row, index) => glyphTexts(row, rowY(index))),
    '</g></svg>',
  ].join('\n')
}
