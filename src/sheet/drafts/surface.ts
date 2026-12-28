import { EMPTY, PAD } from '../grid.ts'
import { contentInset, nameBand, nameCells } from '../measure.ts'
import type { CellRect } from '../types.ts'
import { shadeBehind, type Box } from './boxes.ts'
import { EPSILON, type Axis } from './seam.ts'

/*
 * What a surface of the map offers to the boxes on it.
 */

function insetOf(surface: Box): number {
  return contentInset(surface.kind === 'island' ? surface.item.kind : undefined)
}

function bandOf(surface: Box): number {
  return surface.kind === 'sheet' || surface.kind === 'building' ? 0 : nameBand(surface.kind)
}

/** The part of a surface that its contents can stand on. */
export function innerGround(surface: Box): CellRect {
  const { gx, gy, w, d } = surface.item.rect
  const inset = insetOf(surface)
  return { gx: gx + inset, gy: gy + inset, w: w - 2 * inset, d: d - 2 * inset - bandOf(surface) }
}

/** Gives a position along an axis as a whole cell of the surface, not before the first one where the box fits. */
export function wholeCells(surface: Box, box: Box): (axis: Axis, position: number, round: (cells: number) => number) => number {
  const corner = surface.item.rect
  const inner = innerGround(surface)
  const first = (axis: Axis): number =>
    // Islands stand on every side of what is there already.
    surface.kind === 'sheet' ? -Infinity : Math.ceil(inner[axis] + shadeBehind(box) - corner[axis] - EPSILON)
  return (axis, position, round) => corner[axis] + Math.max(first(axis), round(position - corner[axis]))
}

function nameWidth(surface: Box): number {
  if (surface.kind === 'island') return nameCells('island', surface.item.name, surface.item.element?.icon !== undefined)
  if (surface.kind === 'zone') return nameCells('zone', surface.item.name, surface.item.icon !== undefined)
  return surface.kind === 'slab' ? nameCells('slab', surface.item.title, surface.item.icon !== undefined) : 0
}

/** Cells between the inner ground and the last contents of a surface, where many routes need more than its inset. */
export function lanesInside(surface: Box): number {
  return Math.max(0, (surface.lanes ?? 0) - insetOf(surface))
}

/** The size of a surface that nothing stands on. */
export function emptySize(surface: Box): Pick<CellRect, 'w' | 'd'> {
  const edges = 2 * (insetOf(surface) + lanesInside(surface) - PAD)
  return { w: Math.max(EMPTY, nameWidth(surface)) + edges, d: EMPTY + edges + bandOf(surface) }
}
