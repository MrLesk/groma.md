import { GAP, ISLAND_GAP } from '../forces.ts'
import { unionRects } from '../grid.ts'
import type { CellRect, RoutePoint } from '../types.ts'
import { groundOf, move, shadeBehind, stand, type Box } from './boxes.ts'
import { cornerOf, innerGround } from './surface.ts'

/*
 * Stands one box on a surface that is arranged already. Nothing there is arranged again: the box takes free cells, or
 * everything beyond one line moves aside in one piece, as cells do when a column is inserted into a spreadsheet.
 */

type Axis = 'gx' | 'gy'

/** A line across a surface. Everything that begins at it or beyond moves `by` cells along the axis. */
interface Seam {
  axis: Axis
  from: number
  by: number
}

/** Where a box could stand, what would move aside for it, and what both cost. */
interface Spot {
  at: RoutePoint
  seam: Seam
  cost: number
}

/** Cells between a new box and its neighbors, by what they stand on. Routes run between islands and containers. */
export const ROOM: Record<Box['kind'], number> = { sheet: ISLAND_GAP + GAP, island: GAP + 1, slab: GAP, zone: GAP, building: GAP }
/** Cells between a box and its neighbors that are enough for a place a person chose. */
const LEAST_ROOM = 1
/** Differences below this come from adding fractions of cells. */
const EPSILON = 1e-6

const end = (rect: CellRect, axis: Axis): number => axis === 'gx' ? rect.gx + rect.w : rect.gy + rect.d

/** The seam that gives a ground its room among these neighbors. It moves nothing when none of them is in the way. */
function seamFor(ground: CellRect, neighbors: readonly Box[], room: number, axis: Axis): Seam {
  const across = axis === 'gx' ? 'gy' : 'gx'
  const reaches = (from: CellRect, to: CellRect, along: Axis): boolean => end(from, along) + room > to[along] + EPSILON
  const inTheWay = neighbors.map(groundOf)
    .filter(other => reaches(ground, other, across) && reaches(other, ground, across) && reaches(other, ground, axis))
  if (inTheWay.length === 0) return { axis, from: 0, by: 0 }
  const from = Math.min(...inTheWay.map(other => other[axis]))
  return { axis, from, by: Math.max(0, Math.ceil(end(ground, axis) + room - from - EPSILON)) }
}

function open({ axis, from, by }: Seam, neighbors: readonly Box[]): void {
  if (by === 0) return
  const [east, south] = axis === 'gx' ? [by, 0] : [0, by]
  for (const other of neighbors) {
    if (groundOf(other)[axis] >= from) move(other, east, south)
  }
}

/** Cells that a surface has to grow for a box at a place, while a seam moves others towards its edge. */
function growthFor(holder: Box, ground: CellRect, seam: Seam): number {
  if (holder.kind === 'sheet') return 0
  const inner = innerGround(holder)
  const beyond = (axis: Axis): number => {
    const shift = (other: Box): number => axis === seam.axis && groundOf(other)[axis] >= seam.from ? seam.by : 0
    const ends = holder.contents.map(other => end(other.item.rect, axis) + shift(other))
    return Math.max(0, Math.max(end(ground, axis), ...ends) - end(inner, axis))
  }
  return beyond('gx') + beyond('gy')
}

/** Gives a position along an axis as a whole cell of the surface, not before the first one where the box fits. */
function wholeCells(holder: Box, box: Box): (axis: Axis, position: number, round: (cells: number) => number) => number {
  const corner = cornerOf(holder)
  const inner = innerGround(holder)
  const first = (axis: Axis): number =>
    // Islands stand on every side of what is there already.
    holder.kind === 'sheet' ? -Infinity : Math.ceil(inner[axis] + shadeBehind(box) - corner[axis] - EPSILON)
  return (axis, position, round) => corner[axis] + Math.max(first(axis), round(position - corner[axis]))
}

function groundAt(box: Box, { gx, gy }: RoutePoint): CellRect {
  const { w, d } = groundOf(box)
  return { gx: gx - shadeBehind(box), gy: gy - shadeBehind(box), w, d }
}

/**
 * The cheapest place for a box near the wished one. A place costs its distance from the wish, the cells that everything
 * beyond it has to move, and those that the surface has to grow, because that moves what stands beside the surface.
 * So free room close by wins over a seam, and a seam over free room far away.
 */
function cheapestSpot(holder: Box, box: Box, wish: RoutePoint): Spot {
  const room = ROOM[holder.kind]
  const cell = wholeCells(holder, box)
  const distance = ({ gx, gy }: RoutePoint): number => Math.hypot(gx - wish.gx, gy - wish.gy)
  const priced = (at: RoutePoint): Spot => {
    const ground = groundAt(box, at)
    const [east, south] = [seamFor(ground, holder.contents, room, 'gx'), seamFor(ground, holder.contents, room, 'gy')]
    const seam = south.by < east.by ? south : east
    return { at, seam, cost: distance(at) + seam.by + growthFor(holder, ground, seam) }
  }
  // Besides the wish, only places right beside a neighbor can be the cheapest. Many neighbors stand in one row or column.
  const positions = (axis: Axis): Set<number> => new Set([wish[axis], ...holder.contents.map(groundOf).flatMap(other => [
    cell(axis, end(other, axis) + room + shadeBehind(box) - EPSILON, Math.ceil),
    cell(axis, other[axis] - room - box.item.rect[axis === 'gx' ? 'w' : 'd'] + EPSILON, Math.floor),
  ])])
  const rows = positions('gy')
  let best = priced(wish)
  for (const gx of positions('gx')) {
    for (const gy of rows) {
      // A place costs at least its distance. Pricing looks at every neighbor, so it is kept for places that can still win.
      if (distance({ gx, gy }) >= best.cost) continue
      const spot = priced({ gx, gy })
      if (spot.cost < best.cost) best = spot
    }
  }
  return best
}

/** Stands a box on a surface, near the wished place. `exact` is a place a person chose: the box takes it when it is free. */
export function insert(holder: Box, box: Box, wish: RoutePoint, exact = false): void {
  const cell = wholeCells(holder, box)
  const at = { gx: cell('gx', wish.gx, Math.round), gy: cell('gy', wish.gy, Math.round) }
  const least = seamFor(groundAt(box, at), holder.contents, LEAST_ROOM, 'gx')
  const spot = exact && least.by === 0 ? { at, seam: least } : cheapestSpot(holder, box, at)
  open(spot.seam, holder.contents)
  move(box, spot.at.gx - box.item.rect.gx, spot.at.gy - box.item.rect.gy)
  stand(box, holder)
  growAround(holder)
}

/** After a box became larger than the ground it had before: moves aside what it reached, and grows what it stands on. */
export function makeRoom(box: Box, before: CellRect): void {
  if (box.holder === undefined) return
  const others = box.holder.contents.filter(other => other !== box)
  const now = groundOf(box)
  for (const axis of ['gx', 'gy'] as const) {
    if (end(now, axis) <= end(before, axis) + EPSILON) continue
    // Its new columns are as deep as the box was. Its new rows are as wide as the box is now.
    const grown = axis === 'gx' ? { ...now, d: before.d } : now
    const beyond = others.filter(other => groundOf(other)[axis] + EPSILON >= end(before, axis))
    open(seamFor(grown, beyond, ROOM[box.holder.kind], axis), others)
  }
  growAround(box.holder)
}

/** A surface grows to the east and to the south until it holds what stands on it. */
function growAround(surface: Box): void {
  const held = unionRects(surface.contents.map(part => part.item.rect))
  if (held === null || surface.kind === 'sheet') return
  const inner = innerGround(surface)
  const w = Math.max(0, end(held, 'gx') - end(inner, 'gx'))
  const d = Math.max(0, end(held, 'gy') - end(inner, 'gy'))
  if (w + d < EPSILON) return
  const before = groundOf(surface)
  surface.item.rect = { ...before, w: before.w + w, d: before.d + d }
  makeRoom(surface, before)
}
