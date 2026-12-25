import type { Obstacles } from './obstacles.ts'
import type { Route } from './router.ts'
import type { End, Wire } from './wires.ts'

/** A route on one of its cells. On a cell where it turns it runs both ways. */
interface Pass {
  route: Route
  across: boolean
  down: boolean
  /** How many cells of the route lie between this one and its source, and between this one and its target. */
  toSource: number
  toTarget: number
}

const NOBODY: readonly Pass[] = []

/** At the left and the right of a row, routes of several bundles may come together on this many cells. */
const COMING_TOGETHER = 2

/** The routes found so far, by the cells they pass. */
export class Traffic {
  private readonly obstacles: Obstacles
  private readonly passing = new Map<number, readonly Pass[]>()
  /** How many routes pass each cell. A search asks about hundreds of thousands of cells, and most are empty. */
  private readonly counts: Uint16Array

  constructor(obstacles: Obstacles) {
    this.obstacles = obstacles
    this.counts = new Uint16Array(obstacles.cells)
  }

  on(cell: number): readonly Pass[] {
    return this.counts[cell] === 0 ? NOBODY : this.passing.get(cell) ?? NOBODY
  }

  /** Whether a route that this wire may not share a line with runs across, or down, over a cell. */
  hasOther(cell: number, across: boolean, wire: Wire): boolean {
    return this.on(cell).some(pass => {
      const isInTheWay = across ? pass.across && !comeTogether(pass, wire) : pass.down
      return isInTheWay && pass.route.bundle !== wire.bundle
    })
  }

  /** Whether another route arrives on a cell, and this wire does not arrive with it. */
  hidesArrowhead(cell: number, across: boolean, wire: Wire): boolean {
    return this.on(cell).some(pass => pass.toTarget === 0
      && (pass.route.target.key !== wire.target.key || !(across ? pass.across : pass.down)))
  }

  /** Whether another route starts on a cell, and this wire does not start with it. */
  hidesStart(cell: number, across: boolean, wire: Wire): boolean {
    return this.on(cell).some(pass => pass.toSource === 0
      && (pass.route.source.key !== wire.source.key || !(across ? pass.across : pass.down)))
  }

  add(route: Route): void {
    for (const [index, point] of route.cells.entries()) {
      const ways = [route.cells[index - 1] ?? route.leaves, route.cells[index + 1] ?? route.arrives]
      const pass = {
        route, across: ways.some(way => way.y === point.y), down: ways.some(way => way.x === point.x),
        toSource: index, toTarget: route.cells.length - 1 - index,
      }
      const cell = this.obstacles.cellAt(point)
      this.set(cell, [...this.on(cell), pass])
    }
  }

  remove(route: Route): void {
    for (const point of route.cells) {
      const cell = this.obstacles.cellAt(point)
      this.set(cell, this.on(cell).filter(pass => pass.route !== route))
    }
  }

  private set(cell: number, passes: readonly Pass[]): void {
    this.passing.set(cell, passes)
    this.counts[cell] = passes.length
  }
}

/**
 * Whether a route and a wire leave the same row, or arrive at the same row, right beside this cell. A row has only two
 * sides for all its routes, so there they need not be of one bundle.
 */
function comeTogether({ route, toSource, toTarget }: Pass, wire: Wire): boolean {
  return (toSource < COMING_TOGETHER && isSameRow(route.source, wire.source))
    || (toTarget < COMING_TOGETHER && isSameRow(route.target, wire.target))
}

function isSameRow(a: End, b: End): boolean {
  return a.isRow && a.key === b.key
}
