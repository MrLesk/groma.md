import type { Obstacles } from './obstacles.ts'
import type { Route } from './router.ts'
import { related, type Wire } from './wires.ts'

/** A route on one of its cells. On a cell where it turns it runs both ways. */
interface Pass {
  route: Route
  across: boolean
  down: boolean
  /** Whether the cell is the one beside the source of the route, or the one beside its target. */
  isFirst: boolean
  isLast: boolean
}

const NOBODY: readonly Pass[] = []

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

  /** Whether a route that has nothing to do with this wire runs across, or down, over a cell. */
  hasOther(cell: number, across: boolean, wire: Wire): boolean {
    return this.on(cell).some(pass => (across ? pass.across : pass.down) && !related(pass.route, wire))
  }

  /**
   * Whether this wire would hide where a route starts or arrives. Only a wire with the same source may run over its
   * first cell, and only one with the same target over its last.
   */
  hidesEnd(cell: number, wire: Wire): boolean {
    return this.on(cell).some(({ route, isFirst, isLast }) =>
      (isFirst && route.source.key !== wire.source.key) || (isLast && route.target.key !== wire.target.key))
  }

  add(route: Route): void {
    for (const [index, point] of route.cells.entries()) {
      const ways = [route.cells[index - 1] ?? route.leaves, route.cells[index + 1] ?? route.arrives]
      const pass = {
        route, across: ways.some(way => way.y === point.y), down: ways.some(way => way.x === point.x),
        isFirst: index === 0, isLast: index === route.cells.length - 1,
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
