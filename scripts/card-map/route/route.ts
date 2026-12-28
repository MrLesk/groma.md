/**
 * Route: the path of every wire from its source port to its target port, with right angles only.
 *
 * A wire never enters a card and never runs along a frame line. Sharing a cell with another wire is allowed but
 * costs so much that it happens only when every way around costs more. Shared cells are counted, so the defects
 * of a picture can be reported.
 *
 *   grid.ts     what stands on every cell
 *   route.ts    the cheapest path of each wire
 *   labels.ts   where each wire's words stand
 */
import { SearchQueue } from '../../../src/sheet/route/queue.ts'
import type { Point } from '../../../src/types.ts'
import type { CardMapDepth, Port, Wire } from '../types.ts'
import { BLOCKED, FRAME, FRAME_FLAT, FRAME_UPRIGHT, gridOf, NEAR, wiresOtherWay, wiresSameWay, type Grid } from './grid.ts'
import { placeLabel, type WireLabel } from './labels.ts'

export interface Route {
  /** The wire's cells, from the cell right outside its source port to the cell right outside its target port. */
  path: Point[]
  /** Where the wire's words stand; null when no place holds them. */
  label: WireLabel | null
  /** Cells the wire shares with a wire routed before it. */
  shared: number
  /** Cells where the wire crosses a wire routed before it. */
  crossings: number
}

/** What one step of a wire costs. The search finds the path with the lowest sum. */
const COST = { step: 1, bend: 3, cross: 4, frame: 3, near: 1.5, overlap: 60, turnOnWire: 80 }

/** A direction of travel is 0 east, 1 south, 2 west or 3 north. A search state is `cell * 4 + direction`. */
const EAST = 0
const WEST = 2
const DX = [1, 0, -1, 0]
const DY = [0, 1, 0, -1]
/** East and west run flat; south and north run upright. */
const isFlat = (direction: number): boolean => direction % 2 === 0

/** The cell right outside a port, and the direction a wire has when it leaves the port. */
function outside(grid: Grid, port: Port): { cell: number; x: number; y: number; leaving: number } {
  const x = port.x + port.outward
  return { cell: port.y * grid.width + x, x, y: port.y, leaving: port.outward > 0 ? EAST : WEST }
}

/** The cell one step from `cell` in `direction`, or -1 past the edge of the depth. */
function neighbour(grid: Grid, cell: number, direction: number): number {
  const x = (cell % grid.width) + DX[direction]
  const y = Math.floor(cell / grid.width) + DY[direction]
  return x < 0 || y < 0 || x >= grid.width || y >= grid.height ? -1 : y * grid.width + x
}

/** May wire number `wire` step onto `target` while travelling in `direction`? */
function mayEnter(grid: Grid, wire: number, target: number, direction: number): boolean {
  const ground = grid.ground[target]
  if (ground & BLOCKED) return false
  const owner = grid.stub[target]
  if (owner !== -1 && owner !== wire) return false
  // A frame line is crossed at a right angle: a flat step never enters a flat line, nor an upright step an upright one.
  return (ground & (isFlat(direction) ? FRAME_FLAT : FRAME_UPRIGHT)) === 0
}

/** The price of stepping from `cell` onto `target`; `turning` says the step changes direction. */
function stepCost(grid: Grid, cell: number, target: number, direction: number, turning: boolean): number {
  const ground = grid.ground[target]
  let cost = COST.step
  if (turning) cost += COST.bend
  if (turning && (grid.flat[cell] > 0 || grid.upright[cell] > 0)) cost += COST.turnOnWire
  if (ground & FRAME) cost += COST.frame
  if (ground & NEAR) cost += COST.near
  if (wiresSameWay(grid, target, isFlat(direction)) > 0 || grid.corner[target] > 0) cost += COST.overlap
  else if (wiresOtherWay(grid, target, isFlat(direction)) > 0) cost += COST.cross
  return cost
}

/** The cells of the cheapest path that ends in `goalState`, following each state back to the one it came from. */
function pathTo(grid: Grid, cameFrom: Int32Array, goalState: number): Point[] {
  const path: Point[] = []
  for (let state = goalState; state !== -1; state = cameFrom[state]) {
    const cell = state >> 2
    path.push({ x: cell % grid.width, y: Math.floor(cell / grid.width) })
  }
  return path.reverse()
}

/** The directions a wire may take next: straight on, or a turn to either side where it may turn. */
function headings(direction: number, mayTurn: boolean): number[] {
  return mayTurn ? [direction, (direction + 1) & 3, (direction + 3) & 3] : [direction]
}

/**
 * Finds the cheapest path for one wire, or null when none exists. The wire leaves its source port straight and
 * enters its target port straight.
 */
function findPath(grid: Grid, wire: Wire, wireNumber: number): Point[] | null {
  const start = outside(grid, wire.fromPort)
  const goal = outside(grid, wire.toPort)
  // The wire arrives travelling toward the target card, against the direction a wire leaves that port.
  const goalState = goal.cell * 4 + ((goal.leaving + 2) % 4)
  const startState = start.cell * 4 + start.leaving
  const best = new Float32Array(grid.width * grid.height * 4).fill(Infinity)
  const cameFrom = new Int32Array(grid.width * grid.height * 4).fill(-1)
  const queue = new SearchQueue()
  const distanceToGoal = (cell: number): number =>
    Math.abs((cell % grid.width) - goal.x) + Math.abs(Math.floor(cell / grid.width) - goal.y)
  best[startState] = 0
  queue.push(startState, distanceToGoal(start.cell))

  while (queue.size > 0) {
    const state = queue.pop()
    if (state === goalState) return pathTo(grid, cameFrom, goalState)
    const direction = state & 3
    const cell = state >> 2
    // The first cell lies right outside the source port: the wire goes straight on from there.
    for (const next of headings(direction, cell !== start.cell)) {
      const target = neighbour(grid, cell, next)
      if (target === -1 || !mayEnter(grid, wireNumber, target, next)) continue
      const total = best[state] + stepCost(grid, cell, target, next, next !== direction)
      const nextState = target * 4 + next
      if (total >= best[nextState]) continue
      best[nextState] = total
      cameFrom[nextState] = state
      queue.push(nextState, total + distanceToGoal(target))
    }
  }
  return null
}

/**
 * How a path uses one of its cells: it runs flat over it, upright over it, or turns on it (both). The ports lie
 * beside the path's first and last cell.
 */
function useOf(wire: Wire, path: readonly Point[], index: number): { flat: boolean; upright: boolean } {
  const point = path[index]
  const before = path[index - 1] ?? wire.fromPort
  const after = path[index + 1] ?? wire.toPort
  return {
    flat: before.y === point.y || after.y === point.y,
    upright: before.x === point.x || after.x === point.x,
  }
}

/**
 * Does a path cell lie on a wire routed before? A turn shares its cell with any wire that runs through it; a
 * straight cell shares it with a wire that runs the same way or turns there.
 */
function sharesCell(grid: Grid, cell: number, flat: boolean, turning: boolean): boolean {
  if (turning) return grid.flat[cell] > 0 || grid.upright[cell] > 0
  return wiresSameWay(grid, cell, flat) > 0 || grid.corner[cell] > 0
}

/** Records on the grid which cells a routed wire uses and how, and counts what it shares with earlier wires. */
function occupy(grid: Grid, wire: Wire, path: readonly Point[]): Pick<Route, 'shared' | 'crossings'> {
  const counts = { shared: 0, crossings: 0 }
  path.forEach((point, index) => {
    const { flat, upright } = useOf(wire, path, index)
    const turning = flat && upright
    const cell = point.y * grid.width + point.x
    if (sharesCell(grid, cell, flat, turning)) counts.shared += 1
    else if (!turning && wiresOtherWay(grid, cell, flat) > 0) counts.crossings += 1
    if (turning) grid.corner[cell] += 1
    if (flat) grid.flat[cell] += 1
    if (upright) grid.upright[cell] += 1
  })
  return counts
}

/**
 * Routes every wire of a placed depth and finds a place for its words. A wire that found no path has no entry
 * in the result.
 */
export function routeDepth(depth: CardMapDepth): Map<Wire, Route> {
  const grid = gridOf(depth)
  const routes = new Map<Wire, Route>()
  const reach = (wire: Wire): number =>
    Math.abs(wire.fromPort.x - wire.toPort.x) + Math.abs(wire.fromPort.y - wire.toPort.y)

  // Short wires first: a short wire has few good paths, and a long one can go around it.
  for (const wire of [...depth.wires].sort((a, b) => reach(a) - reach(b))) {
    // The grid knows a wire by its place in the depth's wires.
    const path = findPath(grid, wire, depth.wires.indexOf(wire))
    if (path !== null) routes.set(wire, { path, label: null, ...occupy(grid, wire, path) })
  }

  // Long wires are the hardest to follow, so they choose the place of their words first.
  const taken = new Uint8Array(depth.width * depth.height)
  const routed = depth.wires.filter(wire => routes.has(wire))
  for (const wire of routed.sort((a, b) => routes.get(b)!.path.length - routes.get(a)!.path.length)) {
    const route = routes.get(wire)!
    route.label = placeLabel(grid, taken, wire.text, route.path)
  }
  return routes
}
