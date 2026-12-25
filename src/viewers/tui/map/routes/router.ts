import type { Point } from '../../../../types.ts'
import type { MapLayout } from '../layout/layout.ts'
import { Obstacles } from './obstacles.ts'
import { Traffic } from './traffic.ts'
import { WayFinder } from './way-finder.ts'
import type { End, Wire } from './wires.ts'

/** The way of a wire over the map. */
export interface Route extends Wire {
  /** Every cell it passes, from the one beside its source to the one beside its target. */
  cells: Point[]
  /** The cells of the source and of the target that it touches. */
  leaves: Point
  arrives: Point
}

/** How often the wires without a way try again. */
const TRIES = 4

/**
 * Finds the way of every wire over the map, cell by cell. A route never crosses text, a box or an arrowhead, and never
 * runs along a frame. It shares a line only with the other routes of its bundle. All others it can only cross at a right
 * angle. A wire that finds no way between the boxes and the other routes gets no route.
 */
export function routeWires(wires: readonly Wire[], layout: MapLayout): Route[] {
  const order = [...wires].sort((a, b) => distance(a) - distance(b))
  const router = new Router(order, new Obstacles(layout))
  // The first ones find their way before the others are there, so every wire gets a second look.
  for (const wire of [...order, ...order]) router.look(wire)
  let best = router.found()
  for (let tries = 0; tries < TRIES && best.length < wires.length; tries += 1) {
    for (const wire of order.filter(each => !router.has(each))) {
      router.goFirst(wire, order.filter(other => other !== wire && meet(wire, other)))
    }
    if (router.found().length > best.length) best = router.found()
  }
  return best
}

/** The routes found so far, each in the way of the next ones. */
class Router {
  private readonly traffic: Traffic
  private readonly finder: WayFinder
  private readonly routes = new Map<Wire, Route>()

  constructor(wires: readonly Wire[], obstacles: Obstacles) {
    this.traffic = new Traffic(obstacles)
    this.finder = new WayFinder(obstacles, this.traffic, wires)
  }

  found(): Route[] {
    return [...this.routes.values()]
  }

  has(wire: Wire): boolean {
    return this.routes.has(wire)
  }

  /** Finds the best way that is free now. Without one, the wire keeps the way it had. */
  look(wire: Wire): void {
    const before = this.takeAway(wire)
    const way = this.finder.find(wire) ?? before
    if (way === undefined) return
    const route = { ...wire, ...way }
    this.routes.set(wire, route)
    this.traffic.add(route)
  }

  /** Finds a way for a wire as if the others were not there, and then new ways for them. */
  goFirst(wire: Wire, others: readonly Wire[]): void {
    for (const other of others) this.takeAway(other)
    for (const each of [wire, ...others]) this.look(each)
  }

  private takeAway(wire: Wire): Route | undefined {
    const route = this.routes.get(wire)
    if (route === undefined) return undefined
    this.traffic.remove(route)
    this.routes.delete(wire)
    return route
  }
}

/** Whether two wires have an end in common. */
function meet(a: Wire, b: Wire): boolean {
  const ends = [b.source.key, b.target.key]
  return ends.includes(a.source.key) || ends.includes(a.target.key)
}

/** Between the middles of the two ends, counting a row twice because a cell is about twice as tall as it is wide. */
function distance({ source, target }: Wire): number {
  const middle = ({ bounds }: End): Point => ({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 })
  const [from, to] = [middle(source), middle(target)]
  return Math.abs(from.x - to.x) + 2 * Math.abs(from.y - to.y)
}
