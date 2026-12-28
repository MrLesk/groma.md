import type { OptimizedBuffer, RGBA } from '@opentui/core'

export function text(
  buffer: OptimizedBuffer,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  foreground: RGBA,
  background: RGBA,
  attributes = 0,
): void {
  if (maxWidth <= 0 || y < 0 || y >= buffer.height) return
  const start = Math.max(0, x)
  const skipped = start - x
  const available = Math.min(maxWidth - skipped, buffer.width - start)
  if (available <= 0) return
  buffer.drawText(
    [...value].slice(skipped, skipped + available).join(''),
    start,
    y,
    foreground,
    background,
    attributes,
  )
}

/** The terminal cells a text takes. Some characters, such as Chinese letters and emoji, take two. */
export function textWidth(value: string): number {
  return Bun.stringWidth(value)
}

const graphemes = new Intl.Segmenter()

/** A text as the characters a terminal draws, each with the cells it takes. */
export function* cellsOf(value: string): Generator<{ character: string; width: number }> {
  // Nearly every text has one cell per letter, and splitting that needs no segmenter.
  const characters = textWidth(value) === value.length ? value : Array.from(graphemes.segment(value), ({ segment }) => segment)
  for (const character of characters) yield { character, width: characters === value ? 1 : textWidth(character) }
}

/** The longest start of a text that takes at most `width` cells. */
export function startOf(value: string, width: number): string {
  let used = 0
  let start = ''
  for (const cell of cellsOf(value)) {
    used += cell.width
    if (used > width) break
    start += cell.character
  }
  return start
}

/** The text whole when it fits the width, else cut with an ellipsis. */
export function fitted(value: string, width: number): string {
  return textWidth(value) <= width ? value : `${startOf(value, width - 1)}…`
}

/** Prose breaks between words. Code keeps exact spelling and breaks after a directory when possible. */
export function wrap(value: string, width: number, mode: 'text' | 'code' = 'text'): string[] {
  if (width <= 0 || value.length === 0) return []
  const lines: string[] = []
  let rest = value
  while (rest.length > 0) {
    if (textWidth(rest) <= width) {
      lines.push(rest)
      break
    }
    const room = Math.max(1, startOf(rest, width).length)
    const breakAt = mode === 'code' ? rest.lastIndexOf('/', room - 1) + 1 : rest.lastIndexOf(' ', room)
    const take = breakAt <= 0 ? room : breakAt
    lines.push(rest.slice(0, take))
    rest = rest.slice(take)
    if (mode === 'text') rest = rest.trimStart()
  }
  return lines
}

/** As in `1 step` and `4 steps`. */
export function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
