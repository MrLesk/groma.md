import { mixColour } from '../../../../themes/mix.ts'
import type { Point } from '../../../../types.ts'
import { DOWN, LEFT, RIGHT, UP, directionTo } from '../routes/directions.ts'
import type { Route } from '../routes/router.ts'
import { FRAME_LINES } from './boxes.ts'
import type { Pen } from './pen.ts'

/** How much of the line color a route shows at rest. */
const RESTING = 0.85

/** The line through a cell is the sum of its ways out: 1 up, 2 right, 4 down, 8 left. These hold a character for each sum. */
const THIN = ' ╵╶╰╷│╭├╴╯─┴╮┤┬┼'
const HEAVY = ' ╹╺┗╻┃┏┣╸┛━┻┓┫┳╋'
const UPRIGHT = 1 << UP | 1 << DOWN
const LEVEL = 1 << LEFT | 1 << RIGHT

/** By the direction a route goes in: up, right, down, left. */
const HEADS = '▲▶▼◀'

/** Cells between two dots that travel along a route. */
const DOT_SPACING = 8

/** A route on one of its cells. */
interface Pass {
  route: Route
  ways: number
  lit: boolean
}

function isRouteLit({ relationshipIds }: Route, litIds: ReadonlySet<string>): boolean {
  return relationshipIds.some(id => litIds.has(id))
}

/** Draws every route thin, and those of the lit relationships heavy and green on top. */
export function drawRoutes(routes: readonly Route[], litIds: ReadonlySet<string>, pen: Pen): void {
  const passes = new Map<string, { at: Point; all: Pass[] }>()
  for (const route of routes) {
    const lit = isRouteLit(route, litIds)
    for (const [index, at] of route.cells.entries()) {
      const ends = [route.cells[index - 1] ?? route.leaves, route.cells[index + 1] ?? route.arrives]
      const ways = ends.reduce((sum, end) => sum | 1 << directionTo(at, end), 0)
      const key = `${at.x},${at.y}`
      const known = passes.get(key) ?? { at, all: [] }
      known.all.push({ route, ways, lit })
      passes.set(key, known)
    }
  }
  for (const { at, all } of passes.values()) drawLine(at, all, pen)
  const litLast = routes.toSorted((a, b) => Number(isRouteLit(a, litIds)) - Number(isRouteLit(b, litIds)))
  for (const route of litLast) drawHead(route, litIds, pen)
}

function drawLine(at: Point, all: readonly Pass[], pen: Pen): void {
  const cell = pen.cellAt(at)
  if (cell === undefined) return
  const { accent, line } = pen.colors
  const lit = all.filter(pass => pass.lit)
  const heavy = lit.length > 0
  const shown = heavy ? lit : all
  const ways = waysOf(shown)
  if (FRAME_LINES.includes(cell.character)) {
    // The frame keeps its own color where a route at rest crosses it.
    const litCross = ways === UPRIGHT ? '╂' : '┿'
    pen.put(at, heavy ? litCross : '┼', heavy ? accent : cell.ink)
    return
  }
  const draft = shown.every(({ route }) => route.draft)
  pen.put(at, lineCharacter(ways, heavy, draft), heavy ? accent : mixColour(cell.ground, line, RESTING))
}

/** Where two bundles meet, only the one that goes up or down there is drawn, so it never looks like a fork. */
function waysOf(passes: readonly Pass[]): number {
  const { route: { bundle } } = passes.find(({ ways }) => (ways & UPRIGHT) !== 0) ?? passes[0]!
  return passes.filter(({ route }) => route.bundle === bundle).reduce((sum, { ways }) => sum | ways, 0)
}

function lineCharacter(ways: number, heavy: boolean, draft: boolean): string {
  if (draft && ways === UPRIGHT) return heavy ? '┇' : '┆'
  if (draft && ways === LEVEL) return heavy ? '┅' : '┄'
  return (heavy ? HEAVY : THIN)[ways]!
}

/** An arrowhead where a route arrives. */
function drawHead(route: Route, litIds: ReadonlySet<string>, pen: Pen): void {
  const at = route.cells.at(-1)!
  pen.put(at, HEADS[directionTo(at, route.arrives)]!, isRouteLit(route, litIds) ? pen.colors.accent : pen.colors.line)
}

/** Dots that travel along the lit routes, one cell for each step of the clock. They show which way a flow goes. */
export function drawDots(routes: readonly Route[], litIds: ReadonlySet<string>, clock: number, pen: Pen): void {
  for (const route of routes) {
    if (!isRouteLit(route, litIds)) continue
    // The first and the last cell keep their line and arrowhead.
    const last = route.cells.length - 1
    for (let index = 1 + clock % DOT_SPACING; index < last; index += DOT_SPACING) {
      pen.put(route.cells[index]!, '●', pen.colors.accent)
    }
  }
}
