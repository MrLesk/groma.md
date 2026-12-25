import type { Bounds } from '../../../../types.ts'
import { mixColour } from '../../../../themes/mix.ts'
import type { MapColors } from '../../atoms/colors.ts'
import type { MapBox } from '../layout/layout.ts'
import { isLit, type Role } from '../lit.ts'
import type { Pen } from './pen.ts'

/** How much of its color a box shows on its ground. */
const GROUND = { frame: 0.07, zone: 0.15, list: 0.15, card: 0.2 }
/** An open system is a large box, so it takes only a trace of blue. */
const SYSTEM_GROUND = 0.035
const CHOSEN_GROUND = 0.3
/** A card that has nothing to do with what is lit fades: how much is left of its ground, bar, title and text. */
const QUIET = { ground: 0.07, bar: 0.45, title: 0.55, text: 0.36 }
const FRAME_LINE = 0.75
const CARD_TEXT = 0.62

export interface BoxColors {
  ground: string
  /** The outline of a frame, or the bar at the left of a card. */
  line: string
  title: string
  text: string
}

/** The colors of a box that stands on a ground of the color `under`. */
export function boxColors(box: MapBox, under: string, role: Role, colors: MapColors): BoxColors {
  const color = box.color === undefined ? colors.muted : colors.elements[box.color]
  const ground = groundOf(box, under, role, colors, color)
  const text = mixColour(ground, colors.ink, CARD_TEXT)
  if (box.look === 'card' && role === 'quiet') {
    const left = (ink: string, share: number): string => mixColour(ground, ink, share)
    return { ground, line: left(color, QUIET.bar), title: left(colors.ink, QUIET.title), text: left(colors.ink, QUIET.text) }
  }
  // The chosen card has a green ground, and a green title on it would be hard to read.
  if (role === 'chosen' && box.look === 'card') return { ground, line: colors.accent, title: colors.ink, text }
  if (isLit(role)) return { ground, line: colors.accent, title: colors.accent, text }
  if (box.look === 'frame') {
    const line = box.kind === 'system' ? colors.line : mixColour(ground, color, FRAME_LINE)
    return { ground, line, title: colors.ink, text }
  }
  const isGroup = box.look !== 'card' && box.kind !== 'container'
  return { ground, line: color, title: isGroup ? color : colors.ink, text }
}

/** A draft is hollow: only what exists in the code has a ground of its own. */
function groundOf({ look, kind, draft }: MapBox, under: string, role: Role, colors: MapColors, color: string): string {
  if (role === 'chosen' && look !== 'frame') return mixColour(under, colors.accent, CHOSEN_GROUND)
  if (draft) return under
  if (look === 'frame' && kind === 'system') return mixColour(under, colors.elements.blue, SYSTEM_GROUND)
  return mixColour(under, color, look === 'card' && role === 'quiet' ? QUIET.ground : GROUND[look])
}

export function drawBox({ look, bounds, title, text, draft }: Pick<MapBox, 'look' | 'bounds' | 'title' | 'text' | 'draft'>, { ground, line, ...ink }: BoxColors, pen: Pen): void {
  const { x, y, height } = bounds
  pen.fill(bounds, ground)
  if (look === 'frame') {
    drawOutline(bounds, line, draft, pen)
    pen.write({ x: x + 1, y }, ` ${title} `, ink.title, true)
    return
  }
  if (draft || look === 'card') for (let row = 0; row < height; row += 1) pen.put({ x, y: y + row }, draft ? '┆' : '▌', line)
  if (look !== 'card') {
    pen.write({ x: x + 1, y }, title, ink.title, true)
    return
  }
  pen.write({ x: x + 2, y }, title, ink.title, true)
  for (const [index, words] of text.entries()) pen.write({ x: x + 2, y: y + 1 + index }, words, ink.text)
}

/** The characters of an outline. The routes know a frame they cross by them. */
export const FRAME_LINES = '─│┄┆'

function drawOutline({ x, y, width, height }: Bounds, ink: string, draft: boolean, pen: Pen): void {
  const [across, down] = draft ? '┄┆' : '─│'
  const [right, bottom] = [x + width - 1, y + height - 1]
  for (let column = x + 1; column < right; column += 1) for (const row of [y, bottom]) pen.put({ x: column, y: row }, across!, ink)
  for (let row = y + 1; row < bottom; row += 1) for (const column of [x, right]) pen.put({ x: column, y: row }, down!, ink)
  pen.put({ x, y }, '╭', ink)
  pen.put({ x: right, y }, '╮', ink)
  pen.put({ x, y: bottom }, '╰', ink)
  pen.put({ x: right, y: bottom }, '╯', ink)
}
