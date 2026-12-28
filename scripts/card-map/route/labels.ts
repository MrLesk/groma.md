/**
 * Route, last step: where a routed wire's words stand.
 *
 * A label sits on its own wire where the wire runs flat on free ground long enough to hold it whole. Otherwise it
 * stands whole on free ground right beside the wire: above or below a flat run, or next to an upright one. Only
 * when neither exists is it cut short on the wire. A wire with no room at all gets no label.
 */
import { fitted } from '../../../src/viewers/tui/atoms/text.ts'
import type { Point } from '../../../src/types.ts'
import { cellsOf, padded } from '../text.ts'
import { BLOCKED, FRAME, NEAR, wired, type Grid } from './grid.ts'

export interface WireLabel {
  x: number
  y: number
  /** The words with one blank cell on each side. */
  text: string
  /** False when the words were cut to fit. */
  whole: boolean
}

const MAX_LABEL = 26
const MIN_LABEL = 10

/** A flat stretch of a wire: its row and its first and last column. */
interface FlatRun {
  y: number
  left: number
  right: number
}

interface Labelling {
  grid: Grid
  /** Cells a label already stands on, with one cell on each side of it. */
  taken: Uint8Array
}

const at = (grid: Grid, x: number, y: number): number => y * grid.width + x
const inside = (grid: Grid, x: number, y: number): boolean => x >= 0 && y >= 0 && x < grid.width && y < grid.height

/** Free ground a label may stand on beside its wire: no card edge, frame, wire, port stub or other label. */
function free({ grid, taken }: Labelling, x: number, y: number): boolean {
  if (!inside(grid, x, y)) return false
  const cell = at(grid, x, y)
  const emptyGround = (grid.ground[cell] & (BLOCKED | FRAME | NEAR)) === 0
  const unused = !wired(grid, cell) && grid.stub[cell] === -1 && taken[cell] === 0
  return emptyGround && unused
}

/** A cell of a flat run that only this wire uses: no crossing, turn, frame line or other label. */
function ownWire({ grid, taken }: Labelling, x: number, y: number): boolean {
  const cell = at(grid, x, y)
  const onlyThisWire = grid.flat[cell] === 1 && grid.upright[cell] === 0 && grid.corner[cell] === 0
  return onlyThisWire && (grid.ground[cell] & FRAME) === 0 && taken[cell] === 0
}

/** No wire runs flat on the cell; a cell outside the depth counts as free of wires. */
function noFlatWire({ grid }: Labelling, x: number, y: number): boolean {
  return !inside(grid, x, y) || grid.flat[at(grid, x, y)] === 0
}

type CellTest = (labelling: Labelling, x: number, y: number) => boolean

/** True when `cells` cells from `x` to the right on row `y` all pass the test. */
function span(labelling: Labelling, x: number, y: number, cells: number, test: CellTest): boolean {
  for (let column = x; column < x + cells; column += 1) {
    if (!test(labelling, column, y)) return false
  }
  return true
}

/** Takes the label's cells, and one cell on each side, so no other label touches it. */
function claim({ grid, taken }: Labelling, x: number, y: number, text: string, whole: boolean): WireLabel {
  for (let column = x - 1; column <= x + cellsOf(text); column += 1) {
    if (inside(grid, column, y)) taken[at(grid, column, y)] = 1
  }
  return { x, y, text, whole }
}

/**
 * The straight runs of a path, in path order. Two runs that meet share their corner cell. A `flat` run lies on
 * one row; the others are upright and stand in one column.
 */
function runsOf(path: readonly Point[]): { flat: boolean; cells: Point[] }[] {
  const runs: { flat: boolean; cells: Point[] }[] = []
  for (let index = 1; index < path.length; index += 1) {
    const before = path[index - 1]
    const cell = path[index]
    const flat = before.y === cell.y
    const run = runs.at(-1)
    if (run !== undefined && run.flat === flat) run.cells.push(cell)
    else runs.push({ flat, cells: [before, cell] })
  }
  return runs
}

/** The columns where a label of `size` cells may start on a run, from the run's middle outward. */
function* fromMiddle(run: FlatRun, size: number): Generator<number> {
  const middle = Math.floor((run.left + run.right - size) / 2) + 1
  for (let shift = 0; shift <= run.right - run.left; shift += 1) {
    yield middle - shift
    yield middle + shift
  }
}

/** On the wire: the label replaces wire cells, and one wire cell stays visible on each side of it. */
function onWire(labelling: Labelling, runs: readonly FlatRun[], size: number): Point | null {
  for (const run of runs) {
    for (const x of fromMiddle(run, size)) {
      const fits = x - 1 >= run.left && x + size <= run.right
      if (fits && span(labelling, x, run.y, size, ownWire)) return { x, y: run.y }
    }
  }
  return null
}

/** On free ground right above or below a flat run, with no other flat wire on the label's far side. */
function besideFlatRun(labelling: Labelling, runs: readonly FlatRun[], size: number): Point | null {
  for (const run of runs) {
    for (const x of fromMiddle(run, size)) {
      if (x < run.left || x + size - 1 > run.right) continue
      for (const side of [-1, 1]) {
        const y = run.y + side
        const clear = span(labelling, x, y, size, free) && span(labelling, x, y + side, size, noFlatWire)
        if (clear) return { x, y }
      }
    }
  }
  return null
}

/** On free ground right next to an upright run, nearest its middle: to its right, else to its left. */
function besideUprightRun(labelling: Labelling, uprights: readonly Point[][], size: number): Point | null {
  for (const cells of uprights) {
    // The run's two end cells are corners, so the label stands beside one of the cells between them.
    const between = [...cells].sort((a, b) => a.y - b.y).slice(1, -1)
    const nearMiddle = (a: number, b: number): number =>
      Math.abs(a - between.length / 2) - Math.abs(b - between.length / 2)
    for (const index of between.map((_, position) => position).sort(nearMiddle)) {
      const cell = between[index]
      if (span(labelling, cell.x + 1, cell.y, size + 1, free)) return { x: cell.x + 1, y: cell.y }
      if (span(labelling, cell.x - size - 1, cell.y, size + 1, free)) return { x: cell.x - size, y: cell.y }
    }
  }
  return null
}

/** Cut short, on the wire: the longest cut that fits at the middle of a flat run. */
function cutOnWire(
  labelling: Labelling,
  runs: readonly FlatRun[],
  size: number,
): { x: number; y: number; cut: number } | null {
  for (const run of runs) {
    for (let cut = size - 1; cut >= MIN_LABEL + 2; cut -= 1) {
      const x = Math.floor((run.left + run.right - cut) / 2) + 1
      const fits = x - 1 >= run.left && x + cut <= run.right
      if (fits && span(labelling, x, run.y, cut, ownWire)) return { x, y: run.y, cut }
    }
  }
  return null
}

/**
 * Finds the place for one wire's words and takes it in `taken`, which the labels of one depth share.
 * `words` is the wire's text and `path` its routed cells.
 */
export function placeLabel(grid: Grid, taken: Uint8Array, words: string, path: readonly Point[]): WireLabel | null {
  const labelling = { grid, taken }
  const text = fitted(words, MAX_LABEL)
  const size = cellsOf(padded(text))
  const runs = runsOf(path)
  const flatRuns = runs.filter(run => run.flat).map((run): FlatRun => {
    const columns = run.cells.map(cell => cell.x)
    return { y: run.cells[0].y, left: Math.min(...columns), right: Math.max(...columns) }
  })
  // The longest flat run is tried first.
  flatRuns.sort((a, b) => (b.right - b.left) - (a.right - a.left))
  const uprights = runs.filter(run => !run.flat && run.cells.length > 2).map(run => run.cells)

  const spot = onWire(labelling, flatRuns, size)
    ?? besideFlatRun(labelling, flatRuns, size)
    ?? besideUprightRun(labelling, uprights, size)
  if (spot !== null) return claim(labelling, spot.x, spot.y, padded(text), text === words)
  const cut = cutOnWire(labelling, flatRuns, size)
  return cut === null ? null : claim(labelling, cut.x, cut.y, padded(fitted(words, cut.cut - 2)), false)
}
