import { MARGIN, unionRects } from '../grid.ts'
import type { CellRect, RoutePoint } from '../types.ts'
import { shadeBehind, type Box } from './boxes.ts'
import { ROOM } from './seam.ts'
import { innerGround } from './surface.ts'

/*
 * Where Groma wants a new box that nobody placed: near what it connects to.
 */

const middleOf = ({ gx, gy, w, d }: CellRect): RoutePoint => ({ gx: gx + w / 2, gy: gy + d / 2 })

function averageOf(points: readonly RoutePoint[]): RoutePoint {
  const sum = points.reduce((total, point) => ({ gx: total.gx + point.gx, gy: total.gy + point.gy }), { gx: 0, gy: 0 })
  return { gx: sum.gx / points.length, gy: sum.gy / points.length }
}

/** New islands stand beside all others: people to the west and everything else to the east, as on every map. */
function besideTheMap(sheet: Box, island: Box, partners: readonly RoutePoint[]): RoutePoint {
  const { w, d } = island.item.rect
  const all = unionRects(sheet.contents.map(other => other.item.rect)) ?? { gx: MARGIN, gy: MARGIN, w: 0, d: 0 }
  const isPeople = island.kind === 'island' && island.item.kind === 'actors'
  return {
    gx: isPeople ? all.gx - ROOM.sheet - w : all.gx + all.w + ROOM.sheet,
    gy: partners.length === 0 ? all.gy : averageOf(partners).gy - d / 2,
  }
}

/** Amid what it connects to, as far as its surface reaches. Without connections, in the corner to the east. */
function amidPartners(holder: Box, box: Box, partners: readonly RoutePoint[]): RoutePoint {
  const { w, d } = box.item.rect
  const inner = innerGround(holder)
  const shade = shadeBehind(box)
  const aim = partners.length === 0 ? { gx: inner.gx + inner.w, gy: inner.gy } : averageOf(partners)
  // People and external systems stand in one column.
  if (holder.kind === 'island' && holder.item.kind !== 'system') aim.gx = middleOf(inner).gx
  const within = (value: number, low: number, high: number): number => Math.max(low, Math.min(value, high))
  return {
    gx: within(aim.gx - w / 2, inner.gx + shade, inner.gx + inner.w - w),
    gy: within(aim.gy - d / 2, inner.gy + shade, inner.gy + inner.d - d),
  }
}

/** `partners` are the boxes on the map that the new one connects to. */
export function wishFor(holder: Box, box: Box, partners: readonly Box[]): RoutePoint {
  const points = partners.map(partner => middleOf(partner.item.rect))
  return holder.kind === 'sheet' ? besideTheMap(holder, box, points) : amidPartners(holder, box, points)
}
