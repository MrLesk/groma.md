import { GAP, ISLAND_GAP } from '../forces.ts'
import type { CellRect } from '../types.ts'
import { groundOf, move, type Box } from './boxes.ts'

/*
 * How a surface that is arranged already makes room: everything beyond one line moves aside in one piece, as cells do
 * when a column is inserted into a spreadsheet. Nothing is arranged again.
 */

export type Axis = 'gx' | 'gy'
export const AXES = ['gx', 'gy'] as const

/** People stand in one column on their island, and so do external systems, so there everything only moves down. */
export function isColumn(surface: Box): boolean {
  return surface.kind === 'island' && surface.item.kind !== 'system'
}

/** The axes along which the boxes of a surface move aside. */
export function axesOf(surface: Box): readonly Axis[] {
  return isColumn(surface) ? ['gy'] : AXES
}

/** A line across a surface. What begins at it or beyond moves `by` cells along the axis. */
export interface Seam {
  axis: Axis
  from: number
  by: number
}

/** Cells between a new box and its neighbors, by what they stand on. Routes run between islands and containers. */
export const ROOM: Record<Box['kind'], number> = { sheet: ISLAND_GAP + GAP, island: GAP + 1, slab: GAP, zone: GAP, building: GAP }
/** Cells between a box and its neighbors that are enough for a place a person chose. */
export const LEAST_ROOM = 1
/** Differences below this come from adding fractions of cells. */
export const EPSILON = 1e-6

export const end = (rect: CellRect, axis: Axis): number => axis === 'gx' ? rect.gx + rect.w : rect.gy + rect.d

/** The neighbors that stand closer than `room` to a ground. */
export function inTheWay(ground: CellRect, neighbors: readonly Box[], room: number): Box[] {
  const reaches = (from: CellRect, to: CellRect): boolean => AXES.every(axis => end(from, axis) + room > to[axis] + EPSILON)
  return neighbors.filter(neighbor => {
    const other = groundOf(neighbor)
    return reaches(ground, other) && reaches(other, ground)
  })
}

/** The seam that gives a ground its room among these neighbors. It moves nothing when none of them is in the way. */
export function seamFor(ground: CellRect, neighbors: readonly Box[], room: number, axis: Axis): Seam {
  const starts = inTheWay(ground, neighbors, room).map(other => groundOf(other)[axis])
  if (starts.length === 0) return { axis, from: 0, by: 0 }
  const from = Math.min(...starts)
  return { axis, from, by: Math.max(0, Math.ceil(end(ground, axis) + room - from - EPSILON)) }
}

export const isBeyond = (box: Box, { axis, from }: Seam): boolean => groundOf(box)[axis] >= from

export function moveAlong(box: Box, axis: Axis, by: number): void {
  move(box, axis === 'gx' ? by : 0, axis === 'gy' ? by : 0)
}

/** What has a place keeps it, so only the other boxes move. */
export function open(seam: Seam, neighbors: readonly Box[]): void {
  if (seam.by === 0) return
  for (const other of neighbors) {
    if (!other.placed && isBeyond(other, seam)) moveAlong(other, seam.axis, seam.by)
  }
}
