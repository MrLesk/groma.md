import { SearchQueue } from '../../../../sheet/route/queue.ts'
import type { Bounds, Point } from '../../../../types.ts'
import { holds } from '../bounds.ts'
import { DIRECTIONS, DOWN, LEFT, RIGHT, UP, opposite, runsAcross, stepFrom } from './directions.ts'
import type { Obstacles } from './obstacles.ts'
import type { Route } from './router.ts'
import type { Traffic } from './traffic.ts'
import type { End, Wire } from './wires.ts'

/** What one cell costs a route. A terminal cell is about twice as tall as it is wide. */
const CELL_ACROSS = 1
const CELL_DOWN = 2
const BEND = 6
/** Over the line of a frame, or over a route of another bundle. */
const OVER_FRAME = 2
const OVER_ROUTE = 5
/** Over the cell where another route starts. Both would seem to touch the box there. */
const OVER_START = 40
/** Next to a route of another bundle that runs the same way. */
const BESIDE_ROUTE = 0.7
/** Along a route of its own bundle the way costs only this share, so that a bundle joins into one trunk. */
const TOGETHER = 0.35
/** Turning only on the arrowhead: the line comes from the side, which is harder to read. */
const TURN_ON_ARROWHEAD = 12
/** For each cell that a route ends away from the middle of a side. */
const OFF_MIDDLE_ACROSS = 0.35
const OFF_MIDDLE_DOWN = 1.5

/** How far around its two ends a route is looked for first. Always looking over the whole map takes about 30 % longer. */
const NEAR: Point = { x: 24, y: 10 }

type Way = Pick<Route, 'cells' | 'leaves' | 'arrives'>

/** A cell beside an end where a route may touch it. */
interface Port extends Point {
  /** The way from the end to this cell. */
  outward: number
  cost: number
}

/** One search for the way of a wire. */
interface Search {
  wire: Wire
  /** Where it may go. Without an area it goes over the whole map. */
  area: Bounds | undefined
  /** The steps to go on from, the most promising first. */
  queue: SearchQueue
}

/**
 * Finds the cheapest way of one wire at a time. A step of the search is a cell together with the direction it was
 * entered in, because turning costs; step number = cell number * 4 + direction.
 */
export class WayFinder {
  private readonly obstacles: Obstacles
  private readonly traffic: Traffic
  /** For each step the lowest cost so far and the step before it, with the search that wrote them, so nothing needs clearing. */
  private readonly costs: Float64Array
  private readonly previous: Int32Array
  private readonly written: Uint32Array
  private searches = 0
  /** The rows with names that use something and names that are used. */
  private readonly usedBothWays: ReadonlySet<string>

  constructor(obstacles: Obstacles, traffic: Traffic, wires: readonly Wire[]) {
    this.obstacles = obstacles
    this.traffic = traffic
    const targets = new Set(wires.map(wire => wire.target.key))
    this.usedBothWays = new Set(wires.filter(({ source }) => source.isRow && targets.has(source.key)).map(({ source }) => source.key))
    this.costs = new Float64Array(obstacles.cells * 4)
    this.previous = new Int32Array(obstacles.cells * 4)
    this.written = new Uint32Array(obstacles.cells * 4)
  }

  /** The way of a wire, or nothing when boxes and other routes leave no way through. */
  find(wire: Wire): Way | undefined {
    const [a, b] = [wire.source.bounds, wire.target.bounds]
    const [x, y] = [Math.min(a.x, b.x) - NEAR.x, Math.min(a.y, b.y) - NEAR.y]
    const near = {
      x, y,
      width: Math.max(a.x + a.width, b.x + b.width) + NEAR.x - x,
      height: Math.max(a.y + a.height, b.y + b.height) + NEAR.y - y,
    }
    return this.findWithin(wire, near) ?? this.findWithin(wire, undefined)
  }

  /** An A* search. */
  private findWithin(wire: Wire, area: Bounds | undefined): Way | undefined {
    const search = { wire, area, queue: new SearchQueue() }
    this.searches += 1
    for (const port of this.portsOf(wire, 'source')) {
      const cell = this.obstacles.cellAt(port)
      this.reach(search, port, port.outward, port.cost + this.enter(cell, port.outward, wire), -1)
    }
    const ends = this.endsOf(wire)
    let last: number | undefined
    let total = Infinity
    while (search.queue.size > 0) {
      const step = search.queue.pop()
      const [cost, point] = [this.costs[step]!, this.obstacles.pointAt(step >> 2)]
      if (cost + straightTo(wire.target, point) >= total) break
      const ending = cost + (ends.get(step) ?? Infinity)
      if (ending < total) [total, last] = [ending, step]
      this.goOn(search, step, point)
    }
    return last === undefined ? undefined : this.wayTo(last, wire)
  }

  /** The steps with which a route may arrive, and what each adds to its cost. */
  private endsOf(wire: Wire): Map<number, number> {
    return new Map(this.portsOf(wire, 'target').flatMap(port => {
      const straight = opposite(port.outward)
      return DIRECTIONS.filter(way => way !== port.outward).map(way =>
        [this.obstacles.cellAt(port) * 4 + way, port.cost + (way === straight ? 0 : TURN_ON_ARROWHEAD)] as const)
    }))
  }

  /** Reaches the cells around a step. */
  private goOn(search: Search, step: number, point: Point): void {
    const before = step & 3
    for (const direction of this.waysOn(step >> 2, before)) {
      const next = stepFrom(point, direction)
      if (!this.obstacles.holds(next) || (search.area !== undefined && !holds(search.area, next))) continue
      const turn = direction === before ? 0 : BEND
      this.reach(search, next, direction, this.costs[step]! + turn + this.enter(this.obstacles.cellAt(next), direction, search.wire), step)
    }
  }

  /** Notes the way to a cell when it is the cheapest one so far. */
  private reach({ wire, queue }: Search, point: Point, direction: number, cost: number, before: number): void {
    const step = this.obstacles.cellAt(point) * 4 + direction
    const known = this.written[step] === this.searches ? this.costs[step]! : Infinity
    if (cost >= known) return
    this.costs[step] = cost
    this.previous[step] = before
    this.written[step] = this.searches
    queue.push(step, cost + straightTo(wire.target, point))
  }

  /** The directions a route may go on in. It turns only on open ground. */
  private waysOn(cell: number, direction: number): readonly number[] {
    return this.obstacles.kindOf(cell) === 'open' ? DIRECTIONS.filter(way => way !== opposite(direction)) : [direction]
  }

  /** What it costs to enter a cell in this direction, or Infinity when a route may not be there. */
  private enter(cell: number, direction: number, wire: Wire): number {
    const across = runsAcross(direction)
    const kind = this.obstacles.kindOf(cell)
    if (kind === 'blocked' || kind === (across ? 'line across' : 'line down')) return Infinity
    const cost = (across ? CELL_ACROSS : CELL_DOWN) + (kind === 'open' ? 0 : OVER_FRAME)
    if (this.traffic.on(cell).length > 0) return this.among(cell, across, wire, cost)
    const aside = across ? this.obstacles.columns : 1
    const beside = this.traffic.hasOther(cell - aside, across, wire) || this.traffic.hasOther(cell + aside, across, wire)
    return beside ? cost + BESIDE_ROUTE : cost
  }

  /** What the other routes on a cell make of its cost. */
  private among(cell: number, across: boolean, wire: Wire, cost: number): number {
    if (this.traffic.hasOther(cell, across, wire) || this.traffic.hidesArrowhead(cell, across, wire)) return Infinity
    if (this.traffic.hidesStart(cell, across, wire)) return cost + OVER_START
    const here = this.traffic.on(cell)
    if (here.some(({ route }) => route.bundle !== wire.bundle)) return cost + OVER_ROUTE
    return here.some(pass => across ? pass.across : pass.down) ? cost * TOGETHER : cost
  }

  /** The cells beside an end of a wire where its route may leave or arrive. */
  private portsOf(wire: Wire, side: 'source' | 'target'): Port[] {
    const { key } = wire[side]
    const passing = (port: Port) => this.traffic.on(this.obstacles.cellAt(port))
    const isCrossed = (port: Port) => passing(port).some(pass => pass.route[side].key !== key)
    const free = portsAround(wire[side])
      .filter(port => this.obstacles.holds(port) && this.obstacles.kindOf(this.obstacles.cellAt(port)) !== 'blocked')
    // An arrowhead needs a cell that no other route crosses.
    const open = side === 'target'
      ? free.filter(port => !isCrossed(port))
      : free.map(port => isCrossed(port) ? { ...port, cost: port.cost + OVER_START } : port)
    if (!this.usedBothWays.has(key)) return open
    // A row has two sides. Its routes leave on one of them, so that others can arrive on the other.
    const taken = open.filter(port => passing(port).some(pass => pass.across && pass.route[side].key === key))
    return taken.length > 0 ? taken : open
  }

  /** Every cell on the way to the last step of a search. */
  private wayTo(last: number, { target }: Wire): Way {
    const steps: number[] = []
    for (let step = last; step !== -1; step = this.previous[step]!) steps.unshift(step)
    const cells = steps.map(step => this.obstacles.pointAt(step >> 2))
    const arrives = DIRECTIONS.map(way => stepFrom(cells.at(-1)!, way)).find(cell => holds(target.bounds, cell))!
    return { cells, leaves: stepFrom(cells[0]!, opposite(steps[0]! & 3)), arrives }
  }
}

/** The cells around an end, without its corners. A row only has cells at its left and its right. */
function portsAround({ bounds: { x, y, width, height }, isRow }: End): Port[] {
  const ports: Port[] = []
  for (let row = 0; row < height; row += 1) {
    const cost = Math.abs(row - (height - 1) / 2) * OFF_MIDDLE_DOWN
    ports.push({ x: x - 1, y: y + row, outward: LEFT, cost }, { x: x + width, y: y + row, outward: RIGHT, cost })
  }
  for (let column = 1; column < width - 1 && !isRow; column += 1) {
    const cost = Math.abs(column - (width - 1) / 2) * OFF_MIDDLE_ACROSS
    ports.push({ x: x + column, y: y - 1, outward: UP, cost }, { x: x + column, y: y + height, outward: DOWN, cost })
  }
  return ports
}

/** The cost of the straight way over open ground, which guides the search. */
function straightTo({ bounds }: End, { x, y }: Point): number {
  const across = Math.max(0, bounds.x - 1 - x, x - bounds.x - bounds.width)
  const down = Math.max(0, bounds.y - 1 - y, y - bounds.y - bounds.height)
  return across * CELL_ACROSS + down * CELL_DOWN
}
