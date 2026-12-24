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

/** How often all ways are looked for again when a wire found none. */
const TRIES = 3

/**
 * Finds the way of every wire over the map, cell by cell. A route never crosses text or a box and never runs along a
 * frame. It shares a line only with routes that have the same source or the same target, so a line that forks always
 * means "this one thing uses both". All others it can only cross at a right angle. A wire that finds no way between the
 * boxes and the other routes gets no route.
 */
export function routeWires(wires: readonly Wire[], layout: MapLayout): Route[] {
  const obstacles = new Obstacles(layout)
  let order = [...wires].sort((a, b) => distance(a) - distance(b))
  let best: Route[] = []
  for (let tries = 0; tries < TRIES && best.length < wires.length; tries += 1) {
    const routes = routesInOrder(order, obstacles)
    if (routes.size > best.length) best = [...routes.values()]
    // Next time those without a way go first.
    order = [...order.filter(wire => !routes.has(wire)), ...order.filter(wire => routes.has(wire))]
  }
  return best
}

function routesInOrder(wires: readonly Wire[], obstacles: Obstacles): Map<Wire, Route> {
  const traffic = new Traffic(obstacles)
  const finder = new WayFinder(obstacles, traffic, wires)
  const routes = new Map<Wire, Route>()
  // The first ones find their way before the others are there, so every wire gets a second look.
  for (const wire of [...wires, ...wires]) {
    const before = routes.get(wire)
    if (before !== undefined) traffic.remove(before)
    const way = finder.find(wire) ?? before
    if (way === undefined) continue
    const route = { ...wire, cells: way.cells, leaves: way.leaves, arrives: way.arrives }
    routes.set(wire, route)
    traffic.add(route)
  }
  return routes
}

/** Between the middles of the two ends, counting a row twice because a cell is about twice as tall as it is wide. */
function distance({ source, target }: Wire): number {
  const middle = ({ bounds }: End): Point => ({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 })
  const [from, to] = [middle(source), middle(target)]
  return Math.abs(from.x - to.x) + 2 * Math.abs(from.y - to.y)
}
