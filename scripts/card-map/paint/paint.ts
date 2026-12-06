/**
 * Paint: one routed depth as cells. Each cell holds one glyph, its ink and its fill.
 *
 * Frames and wires are drawn as lines first: every cell collects the directions its lines leave it in, and the
 * box-drawing glyph that joins those directions is chosen at the end. Text is written over the lines.
 *
 * The line drawing follows `LineCanvas` in src/viewers/tui/atoms/lines.ts, which `groma view` uses. That class
 * paints the terminal toolkit's colours into the viewer's buffer over one background. This painter keeps an ink
 * and a fill for every cell and also feeds the SVG picture, so it holds its own copy of the idea.
 */
import { fitted } from '../../../src/viewers/tui/atoms/text.ts'
import type { Bounds, Point } from '../../../src/types.ts'
import { titleCells } from '../route/grid.ts'
import type { Route } from '../route/route.ts'
import { cellsOf, padded } from '../text.ts'
import { CARD_PAD, PORT_NAMES_GAP, type Card, type CardMapDepth, type Port, type SurfaceKind, type Wire } from '../types.ts'
import type { Palette } from './palette.ts'

export interface Cell {
  glyph: string
  ink: string
  fill: string
  bold: boolean
}

/** The directions a line leaves a cell in; a cell's mask is their sum. */
const NORTH = 1
const EAST = 2
const SOUTH = 4
const WEST = 8
const OPPOSITE: Record<number, number> = { [NORTH]: SOUTH, [SOUTH]: NORTH, [EAST]: WEST, [WEST]: EAST }

/** The glyph that joins the directions of each mask. Every table below holds a glyph for every mask. */
const SQUARE: Record<number, string> = {
  [NORTH | SOUTH]: '│', [EAST | WEST]: '─', [NORTH]: '│', [SOUTH]: '│', [EAST]: '─', [WEST]: '─',
  [EAST | SOUTH]: '┌', [WEST | SOUTH]: '┐', [NORTH | EAST]: '└', [NORTH | WEST]: '┘',
  [NORTH | SOUTH | EAST]: '├', [NORTH | SOUTH | WEST]: '┤', [EAST | WEST | SOUTH]: '┬', [EAST | WEST | NORTH]: '┴',
  [NORTH | EAST | SOUTH | WEST]: '┼',
}
/** Square lines with round corners. */
const ROUNDED: Record<number, string> = {
  ...SQUARE,
  [EAST | SOUTH]: '╭', [WEST | SOUTH]: '╮', [NORTH | EAST]: '╰', [NORTH | WEST]: '╯',
}
/** Heavy straight stretches and corners; junctions stay square. */
const HEAVY: Record<number, string> = {
  ...SQUARE,
  [NORTH | SOUTH]: '┃', [EAST | WEST]: '━', [NORTH]: '┃', [SOUTH]: '┃', [EAST]: '━', [WEST]: '━',
  [EAST | SOUTH]: '┏', [WEST | SOUTH]: '┓', [NORTH | EAST]: '┗', [NORTH | WEST]: '┛',
}
/** Dashed straight stretches with round corners. */
const DASHED: Record<number, string> = {
  ...ROUNDED,
  [NORTH | SOUTH]: '┆', [NORTH]: '┆', [SOUTH]: '┆', [EAST | WEST]: '╌', [EAST]: '╌', [WEST]: '╌',
}

/** How one kind of line is drawn. */
interface LineLook {
  color: string
  glyphs: Record<number, string>
}

type LineLooks = Record<SurfaceKind | 'card' | 'containerCard' | 'peer' | 'selected' | 'wire' | 'lit', LineLook>

function lineLooks(palette: Palette): LineLooks {
  return {
    island: { color: palette.quiet, glyphs: ROUNDED },
    container: { color: palette.container, glyphs: ROUNDED },
    group: { color: palette.quiet, glyphs: SQUARE },
    card: { color: palette.frame, glyphs: ROUNDED },
    containerCard: { color: palette.container, glyphs: ROUNDED },
    peer: { color: palette.lit, glyphs: ROUNDED },
    selected: { color: palette.strong, glyphs: HEAVY },
    wire: { color: palette.wire, glyphs: DASHED },
    lit: { color: palette.lit, glyphs: DASHED },
  }
}

/** The direction of one step of a line that only runs along rows and columns. */
function heading(stepX: number, stepY: number): number {
  if (stepX > 0) return EAST
  if (stepX < 0) return WEST
  return stepY > 0 ? SOUTH : NORTH
}

class Canvas {
  readonly cells: Cell[][]
  /** The lines waiting to be painted: for each cell, the directions they leave it in and the look of the last one. */
  private readonly lines = new Map<number, { mask: number; look: LineLook }>()
  private readonly width: number

  constructor(width: number, height: number, palette: Palette) {
    this.width = width
    this.cells = Array.from({ length: height }, () =>
      Array.from({ length: width }, (): Cell => ({ glyph: ' ', ink: palette.text, fill: palette.ground, bold: false })))
  }

  /** Sets one cell. A null ink or fill keeps what the cell has. Cells outside the canvas are ignored. */
  put(x: number, y: number, glyph: string, ink: string | null, fill: string | null, bold = false): void {
    const cell = this.cells[y]?.[x]
    if (cell === undefined) return
    cell.glyph = glyph
    cell.ink = ink ?? cell.ink
    cell.fill = fill ?? cell.fill
    cell.bold = bold
  }

  /** Writes text from `x` to the right and returns the column after its last glyph. */
  text(x: number, y: number, value: string, ink: string, fill: string, bold = false): number {
    let column = x
    for (const glyph of value) {
      this.put(column, y, glyph, ink, fill, bold)
      column += 1
    }
    return column
  }

  fill(bounds: Bounds, fill: string): void {
    for (let y = bounds.y; y < bounds.y + bounds.height; y += 1) {
      for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) this.put(x, y, ' ', null, fill)
    }
  }

  /** Adds directions to the line on one cell. Where two lines share a cell, the one marked last gives its look. */
  mark(x: number, y: number, mask: number, look: LineLook): void {
    const key = y * this.width + x
    const known = this.lines.get(key)
    this.lines.set(key, { mask: (known?.mask ?? 0) | mask, look })
  }

  /** A line through the given points, with right angles only; consecutive stretches share their corner cell. */
  path(points: readonly Point[], look: LineLook): void {
    for (let index = 1; index < points.length; index += 1) {
      const from = points[index - 1]
      const to = points[index]
      const stepX = Math.sign(to.x - from.x)
      const stepY = Math.sign(to.y - from.y)
      const steps = Math.abs(to.x - from.x) + Math.abs(to.y - from.y)
      const forward = heading(stepX, stepY)
      for (let step = 0; step <= steps; step += 1) {
        const mask = (step < steps ? forward : 0) | (step > 0 ? OPPOSITE[forward] : 0)
        if (mask !== 0) this.mark(from.x + stepX * step, from.y + stepY * step, mask, look)
      }
    }
  }

  frame(bounds: Bounds, look: LineLook): void {
    const right = bounds.x + bounds.width - 1
    const bottom = bounds.y + bounds.height - 1
    const corner = { x: bounds.x, y: bounds.y }
    this.path([corner, { x: right, y: bounds.y }, { x: right, y: bottom }, { x: bounds.x, y: bottom }, corner], look)
  }

  /** Paints the waiting lines as glyphs and forgets them, so lines added later lie on top of these. */
  paintLines(): void {
    for (const [key, { mask, look }] of this.lines) {
      this.put(key % this.width, Math.floor(key / this.width), look.glyphs[mask], look.color, null)
    }
    this.lines.clear()
  }
}

/** What a selection lights: the selected card, every wire on it, and the cards at the far ends of those wires. */
interface Lit {
  selected: string | undefined
  wires: Set<Wire>
  peers: Set<string>
}

function litBy(depth: CardMapDepth, selected: string | undefined): Lit {
  const wires = new Set<Wire>()
  const peers = new Set<string>()
  for (const wire of depth.wires) {
    if (wire.from !== selected && wire.to !== selected) continue
    wires.add(wire)
    peers.add(wire.from === selected ? wire.to : wire.from)
  }
  return { selected, wires, peers }
}

function cardLook(card: Card, lit: Lit, looks: LineLooks): LineLook {
  if (card.key === lit.selected) return looks.selected
  if (lit.peers.has(card.key)) return looks.peer
  return card.kind === 'container' ? looks.containerCard : looks.card
}

/** The chips and the badge on a card's top frame line. */
function paintTopLine(canvas: Canvas, card: Card, palette: Palette): void {
  const { x, y, width } = card.bounds
  const textEnd = x + width - CARD_PAD
  let column = x + CARD_PAD
  for (const chip of card.chips) {
    const text = padded(chip.text)
    // A card is at most so wide; a chip that would pass the end of its top line is left out.
    if (column + cellsOf(text) > textEnd) break
    const color = chip.tagRank === undefined
      ? palette.chip.kind[card.kind]
      : palette.chip.tags[chip.tagRank % palette.chip.tags.length]
    column = canvas.text(column, y, text, color.ink, color.fill, true) + 1
  }
  if (card.badge === '') return
  // The badge ends where the text ends. Of the cells left on the line, its two blanks take two, and one cell of
  // frame line stays visible before it.
  const badge = padded(fitted(card.badge, textEnd - column - 3))
  // A badge with no room for more than its ellipsis is left out.
  if (cellsOf(badge) > 3) canvas.text(textEnd - cellsOf(badge), y, badge, palette.muted, palette.chrome)
}

/** One row per port: the left port's peer at the left, the right port's peer at the right. */
function paintPortRows(canvas: Canvas, card: Card, palette: Palette): void {
  const { x, y, width } = card.bounds
  const inner = width - CARD_PAD * 2
  const rows = Math.max(card.ports.left.length, card.ports.right.length)
  for (let row = 0; row < rows; row += 1) {
    const left = card.ports.left[row]
    const right = card.ports.right[row]
    const names = cellsOf(left?.peerTitle ?? '') + cellsOf(right?.peerTitle ?? '')
    // Two names that do not fit one row share it in halves.
    const crowded = left !== undefined && right !== undefined && names + PORT_NAMES_GAP > inner
    const room = crowded ? Math.floor((inner - PORT_NAMES_GAP) / 2) : inner
    const rowY = y + card.rows.ports + row
    if (left !== undefined) canvas.text(x + CARD_PAD, rowY, fitted(left.peerTitle, room), palette.text, palette.card)
    if (right !== undefined) {
      const name = fitted(right.peerTitle, room)
      canvas.text(x + width - CARD_PAD - cellsOf(name), rowY, name, palette.text, palette.card)
    }
  }
}

function paintCardText(canvas: Canvas, card: Card, palette: Palette): void {
  const { x, y, width } = card.bounds
  const textX = x + CARD_PAD
  const inner = width - CARD_PAD * 2
  paintTopLine(canvas, card, palette)
  canvas.text(textX, y + card.rows.name, fitted(card.title, inner), palette.strong, palette.card, true)
  if (card.rows.description !== null) {
    const row = y + card.rows.description
    canvas.fill({ x: x + 1, y: row, width: width - 2, height: 1 }, palette.band)
    canvas.text(textX, row, fitted(card.description, inner), palette.dim, palette.band)
  }
  if (card.rows.note !== null) canvas.text(textX, y + card.rows.note, card.note, palette.dim, palette.card)
  paintPortRows(canvas, card, palette)
}

/** A dot where a relationship leaves, an arrowhead where it arrives, a diamond where it does both. */
function portGlyph(port: Port): string {
  if (port.incoming && port.outgoing) return '◆'
  if (port.outgoing) return '●'
  return port.outward < 0 ? '▶' : '◀'
}

/** Marks the lines of the given wires in one look. */
function markWires(canvas: Canvas, wires: readonly Wire[], routes: ReadonlyMap<Wire, Route>, look: LineLook): void {
  for (const wire of wires) {
    const path = routes.get(wire)?.path
    if (path === undefined) continue
    canvas.path(path, look)
    // Each end reaches back to its port, which lies beside the path's first and last cell.
    const first = path[0]
    const last = path[path.length - 1]
    canvas.mark(first.x, first.y, wire.fromPort.outward > 0 ? WEST : EAST, look)
    canvas.mark(last.x, last.y, wire.toPort.outward > 0 ? WEST : EAST, look)
  }
}

/** Every wire's two ports, and its words on their pill. A lit wire takes the lit colours. */
function paintPortsAndLabels(
  canvas: Canvas,
  depth: CardMapDepth,
  routes: ReadonlyMap<Wire, Route>,
  lit: Lit,
  palette: Palette,
): void {
  for (const wire of depth.wires) {
    const route = routes.get(wire)
    const colors = lit.wires.has(wire)
      ? { port: palette.lit, words: palette.strong, pill: palette.pillLit }
      : { port: palette.port, words: palette.text, pill: palette.pill }
    for (const port of [wire.fromPort, wire.toPort]) {
      // A hollow port marks a wire that found no path.
      canvas.put(port.x, port.y, route === undefined ? '○' : portGlyph(port), colors.port, palette.card)
    }
    const label = route?.label
    if (label) canvas.text(label.x, label.y, label.text, colors.words, colors.pill)
  }
}

/** A quiet dotted grid on the ground that nothing else uses. */
function paintGroundDots(canvas: Canvas, palette: Palette): void {
  canvas.cells.forEach((row, y) => {
    row.forEach((cell, x) => {
      const onGrid = x % 4 === 2 && y % 2 === 1
      if (onGrid && cell.glyph === ' ' && cell.fill === palette.ground) canvas.put(x, y, '·', palette.dot, null)
    })
  })
}

/**
 * Paints one depth. `routes` holds the route of every wire that found a path. `selected` is the key of the card
 * whose wires are lit, if any.
 */
export function paintDepth(
  depth: CardMapDepth,
  routes: ReadonlyMap<Wire, Route>,
  selected: string | undefined,
  palette: Palette,
): Cell[][] {
  const lit = litBy(depth, selected)
  const looks = lineLooks(palette)
  const canvas = new Canvas(depth.width, depth.height, palette)

  // Surface frames lie under everything, so a wire that crosses a frame line is drawn over it.
  for (const surface of depth.surfaces) canvas.frame(surface.bounds, looks[surface.kind])
  canvas.paintLines()
  for (const card of depth.cards) {
    canvas.fill(card.bounds, palette.card)
    canvas.frame(card.bounds, cardLook(card, lit, looks))
  }
  // Lit wires are marked last, so a cell they share with another wire takes the lit look.
  markWires(canvas, depth.wires.filter(wire => !lit.wires.has(wire)), routes, looks.wire)
  markWires(canvas, [...lit.wires], routes, looks.lit)
  canvas.paintLines()

  for (const surface of depth.surfaces) {
    const title = titleCells(surface)
    const isGroup = surface.kind === 'group'
    canvas.text(title.x, title.y, title.text, isGroup ? palette.muted : palette.strong, palette.ground, !isGroup)
  }
  for (const card of depth.cards) paintCardText(canvas, card, palette)
  paintPortsAndLabels(canvas, depth, routes, lit, palette)
  paintGroundDots(canvas, palette)
  return canvas.cells
}
