import { mixColour } from '../../../../themes/mix.ts'
import type { Point } from '../../../../types.ts'
import { DOWN, LEFT, RIGHT, UP, directionTo } from '../routes/directions.ts'
import type { Route } from '../routes/router.ts'
import { related } from '../routes/wires.ts'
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

function isRouteLit(route: Route, litIds: ReadonlySet<string>): boolean {
  return goesOut(route, litIds) || comesBack(route, litIds)
}

function goesOut({ relationshipIds }: Route, litIds: ReadonlySet<string>): boolean {
  return relationshipIds.some(id => litIds.has(id))
}

function comesBack({ returnIds }: Route, litIds: ReadonlySet<string>): boolean {
  return returnIds.some(id => litIds.has(id))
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
  for (const route of litLast) drawHeads(route, litIds, pen)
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

/** Where routes cross that have nothing to do with each other, the upright one stays whole, so it never looks like a fork. */
function waysOf(passes: readonly Pass[]): number {
  const upright = passes.find(({ ways }) => ways === UPRIGHT)
  const crosses = upright !== undefined && passes.some(({ route }) => !related(route, upright.route))
  return crosses ? UPRIGHT : passes.reduce((sum, { ways }) => sum | ways, 0)
}

function lineCharacter(ways: number, heavy: boolean, draft: boolean): string {
  if (draft && ways === UPRIGHT) return heavy ? '┇' : '┆'
  if (draft && ways === LEVEL) return heavy ? '┅' : '┄'
  return (heavy ? HEAVY : THIN)[ways]!
}

/** An arrowhead where a route arrives, and one where it starts when it also comes back. */
function drawHeads(route: Route, litIds: ReadonlySet<string>, pen: Pen): void {
  const { accent, line } = pen.colors
  const head = (at: Point, touches: Point, lit: boolean): void => {
    // A lit line on the way to somewhere else stays whole.
    if (!lit && pen.cellAt(at)?.ink === accent) return
    pen.put(at, HEADS[directionTo(at, touches)]!, lit ? accent : line)
  }
  if (route.relationshipIds.length > 0) head(route.cells.at(-1)!, route.arrives, goesOut(route, litIds))
  if (route.returnIds.length > 0) head(route.cells[0]!, route.leaves, comesBack(route, litIds))
}

/** Dots that travel along the lit routes, one cell for each step of the clock. They show which way a flow goes. */
export function drawDots(routes: readonly Route[], litIds: ReadonlySet<string>, clock: number, pen: Pen): void {
  for (const route of routes) {
    if (!isRouteLit(route, litIds)) continue
    const cells = goesOut(route, litIds) ? route.cells : route.cells.toReversed()
    // The first and the last cell keep their line and arrowhead.
    const last = cells.length - 1
    for (let index = 1 + clock % DOT_SPACING; index < last; index += DOT_SPACING) {
      pen.put(cells[index]!, '●', pen.colors.accent)
    }
  }
}
