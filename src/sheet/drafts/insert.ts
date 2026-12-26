import { unionRects } from '../grid.ts'
import type { CellRect, RoutePoint } from '../types.ts'
import { groundOf, move, shadeBehind, stand, type Box } from './boxes.ts'
import { AXES, axesOf, end, EPSILON, inTheWay, isBeyond, isColumn, LEAST_ROOM, open, ROOM, seamFor, type Axis, type Seam } from './seam.ts'
import { settle } from './settle.ts'
import { innerGround, lanesInside, wholeCells } from './surface.ts'

/*
 * Stands one box on a surface that is arranged already: it takes free cells, or opens a seam.
 */

/** Where a box could stand, what would move aside for it, and what both cost. */
interface Spot {
  at: RoutePoint
  seam: Seam
  cost: number
}

/** Cells that a surface has to grow for a box at a place, while a seam moves others towards its edge. */
function growthFor(holder: Box, ground: CellRect, seam: Seam): number {
  if (holder.kind === 'sheet') return 0
  const inner = innerGround(holder)
  const beyond = (axis: Axis): number => {
    const shift = (other: Box): number => axis === seam.axis && isBeyond(other, seam) ? seam.by : 0
    const ends = holder.contents.map(other => end(other.item.rect, axis) + shift(other))
    return Math.max(0, Math.max(end(ground, axis), ...ends) - end(inner, axis))
  }
  return beyond('gx') + beyond('gy')
}

function groundAt(box: Box, { gx, gy }: RoutePoint): CellRect {
  const { w, d } = groundOf(box)
  return { gx: gx - shadeBehind(box), gy: gy - shadeBehind(box), w, d }
}

/**
 * The cheapest place for a box near the wished one. A place costs its distance from the wish, the cells that everything
 * beyond it has to move, and those that the surface has to grow, because that moves what stands beside the surface.
 * So free room close by wins over a seam, and a seam over free room far away. What has a place is never moved for it.
 */
function cheapestSpot(holder: Box, box: Box, wish: RoutePoint): Spot {
  const room = ROOM[holder.kind]
  const cell = wholeCells(holder, box)
  const placed = holder.contents.filter(other => other.placed)
  const distance = ({ gx, gy }: RoutePoint): number => Math.hypot(gx - wish.gx, gy - wish.gy)
  const priced = (at: RoutePoint): Spot => {
    const ground = groundAt(box, at)
    const seams = axesOf(holder).map(axis => seamFor(ground, holder.contents, room, axis))
      .map(seam => seam.by > 0 && placed.some(other => isBeyond(other, seam)) ? { ...seam, by: Infinity } : seam)
    const seam = seams.reduce((least, other) => other.by < least.by ? other : least)
    return { at, seam, cost: distance(at) + seam.by + growthFor(holder, ground, seam) }
  }
  // Besides the wish, only places right beside a neighbor can be the cheapest. Many neighbors stand in one row or column.
  const positions = (axis: Axis): Set<number> => new Set([wish[axis], ...holder.contents.map(groundOf).flatMap(other => [
    cell(axis, end(other, axis) + room + shadeBehind(box) - EPSILON, Math.ceil),
    cell(axis, other[axis] - room - box.item.rect[axis === 'gx' ? 'w' : 'd'] + EPSILON, Math.floor),
  ])])
  const columns = isColumn(holder) ? [wish.gx] : positions('gx')
  const rows = positions('gy')
  let best = priced(wish)
  for (const gx of columns) {
    for (const gy of rows) {
      // A place costs at least its distance. Pricing looks at every neighbor, so it is kept for places that can still win.
      if (distance({ gx, gy }) >= best.cost) continue
      const spot = priced({ gx, gy })
      if (spot.cost < best.cost) best = spot
    }
  }
  return best
}

/** Stands a box on a surface, near the wished place. `exact` is a place a person points at: the box takes it when it is free. */
export function insert(holder: Box, box: Box, wish: RoutePoint, exact = false): void {
  const cell = wholeCells(holder, box)
  const at = { gx: cell('gx', wish.gx, Math.round), gy: cell('gy', wish.gy, Math.round) }
  const isFree = exact && inTheWay(groundAt(box, at), holder.contents, LEAST_ROOM).length === 0
  const spot = isFree ? { at, seam: undefined } : cheapestSpot(holder, box, at)
  if (spot.seam !== undefined) open(spot.seam, holder.contents)
  move(box, spot.at.gx - box.item.rect.gx, spot.at.gy - box.item.rect.gy)
  stand(box, holder)
  growAround(holder)
}

/** After a box became larger than the ground it had before: moves aside what it reached, and grows what it stands on. */
export function makeRoom(box: Box, before: CellRect): void {
  if (box.holder === undefined) return
  const others = box.holder.contents.filter(other => other !== box)
  const now = groundOf(box)
  for (const axis of AXES) {
    if (end(now, axis) <= end(before, axis) + EPSILON) continue
    // Its new columns are as deep as the box was. Its new rows are as wide as the box is now.
    const grown = axis === 'gx' ? { ...now, d: before.d } : now
    const beyond = others.filter(other => !other.placed && groundOf(other)[axis] + EPSILON >= end(before, axis))
    open(seamFor(grown, beyond, ROOM[box.holder.kind], axis), others)
  }
  settle(box.holder)
  growAround(box.holder)
}

/** A surface grows to the east and to the south until it holds what stands on it. */
export function growAround(surface: Box): void {
  const held = unionRects(surface.contents.map(part => part.item.rect))
  if (held === null || surface.kind === 'sheet') return
  const inner = innerGround(surface)
  const lanes = lanesInside(surface)
  const w = Math.max(0, end(held, 'gx') + lanes - end(inner, 'gx'))
  const d = Math.max(0, end(held, 'gy') + lanes - end(inner, 'gy'))
  if (w + d < EPSILON) return
  const before = groundOf(surface)
  surface.item.rect = { ...before, w: before.w + w, d: before.d + d }
  makeRoom(surface, before)
}
