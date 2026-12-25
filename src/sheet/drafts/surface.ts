import { EMPTY, PAD } from '../grid.ts'
import { contentInset, nameBand, nameCells } from '../measure.ts'
import type { CellRect, RoutePoint } from '../types.ts'
import type { Box } from './boxes.ts'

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

/** The corner that places are counted from. A group is no surface, so its members count from the corner of the container. */
export function cornerOf(holder: Box): RoutePoint {
  return (holder.kind === 'zone' ? holder.holder! : holder).item.rect
}

function nameWidth(surface: Box): number {
  if (surface.kind === 'island') return nameCells('island', surface.item.name, surface.item.element?.icon !== undefined)
  if (surface.kind === 'zone') return nameCells('zone', surface.item.name, surface.item.icon !== undefined)
  return surface.kind === 'slab' ? nameCells('slab', surface.item.title, surface.item.icon !== undefined) : 0
}

/** The size of a surface that nothing stands on. */
export function emptySize(surface: Box): Pick<CellRect, 'w' | 'd'> {
  const side = EMPTY + 2 * (insetOf(surface) - PAD)
  return { w: Math.max(side, nameWidth(surface)), d: side + bandOf(surface) }
}
