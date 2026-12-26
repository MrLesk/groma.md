import { MARGIN, shadeOf, translate, unionRects } from '../grid.ts'
import type { Building, CellRect, Island, Placement, Slab, Zone } from '../types.ts'

/*
 * A finished placement as boxes that stand on each other, so that moving a box moves everything on it.
 */

type Drawn =
  | { kind: 'sheet'; item: { rect: CellRect } }
  | { kind: 'island'; item: Island }
  | { kind: 'slab'; item: Slab }
  | { kind: 'zone'; item: Zone }
  | { kind: 'building'; item: Building }

/** One rectangle on the sheet, with what it stands on and what stands on it. */
export type Box = Drawn & {
  /** The key of an island or a zone, the representation id of a container or a building. */
  key: string
  holder?: Box
  contents: Box[]
  /** It stands on the map without any draft. */
  today?: boolean
  /** Its draft says where it stands, so whatever is in its way moves aside. settle.ts knows the one exception. */
  placed?: boolean
  /** Cells that the routes of a drafted surface need between its contents and its edge. */
  lanes?: number
}

/** Every box of a map by its key. */
export type Boxes = Map<string, Box>

/** The key of the box that holds the islands. */
export const SHEET = 'sheet'

export function boxesOf(placement: Placement): Boxes {
  const boxes: Boxes = new Map()
  const add = (key: string, drawn: Drawn, holder?: string): void => {
    const box: Box = { ...drawn, key, contents: [] }
    if (holder !== undefined) stand(box, boxes.get(holder)!)
    boxes.set(key, box)
  }
  add(SHEET, { kind: 'sheet', item: { rect: placement.sheet } })
  for (const item of placement.islands) add(item.key, { kind: 'island', item }, SHEET)
  for (const item of placement.slabs) add(item.representationId, { kind: 'slab', item }, item.island)
  for (const item of placement.zones) add(item.key, { kind: 'zone', item }, item.parent)
  const zoneOf = new Map(placement.zones.flatMap(zone => zone.members.map(member => [member, zone.key] as const)))
  for (const item of placement.buildings) {
    add(item.representationId, { kind: 'building', item }, zoneOf.get(item.representationId) ?? item.surface)
  }
  return boxes
}

/** The sheet reaches as far as its islands. It can begin before cell 0, because no island moves for its sake. */
function sheetAround(islands: readonly Island[]): CellRect {
  const { gx, gy, w, d } = unionRects(islands.map(island => island.rect)) ?? { gx: MARGIN, gy: MARGIN, w: 0, d: 0 }
  return { gx: gx - MARGIN, gy: gy - MARGIN, w: w + 2 * MARGIN, d: d + 2 * MARGIN }
}

export function placementOf(boxes: Boxes): Placement {
  const all = [...boxes.values()]
  const islands = all.flatMap(box => box.kind === 'island' ? [box.item] : [])
  return {
    sheet: sheetAround(islands),
    islands,
    zones: all.flatMap(box => box.kind === 'zone' ? [{ ...box.item, members: box.contents.map(part => part.key) }] : []),
    slabs: all.flatMap(box => box.kind === 'slab' ? [box.item] : []),
    buildings: all.flatMap(box => box.kind === 'building' ? [box.item] : []),
  }
}

/** The name of a box in the places of a draft: the id of its part, or its key when it is an island that many parts share. */
export function placeKey(box: Box): string {
  return box.kind === 'zone' ? box.item.groupId ?? box.key : box.key
}

export function stand(box: Box, holder: Box): void {
  box.holder = holder
  holder.contents.push(box)
}

export function move(box: Box, dx: number, dy: number): void {
  box.item.rect = translate(box.item.rect, dx, dy)
  for (const part of box.contents) move(part, dx, dy)
}

/** A box and everything on it, the box first. */
export function withContents(box: Box): Box[] {
  return [box, ...box.contents.flatMap(withContents)]
}

/** Cells that a box hides behind it, both to the north and to the west. */
export function shadeBehind(box: Box): number {
  return box.kind === 'building' ? shadeOf(box.item.heightUnits) : 0
}

/** The cells no other box may stand on: the box and what it hides. */
export function groundOf(box: Box): CellRect {
  const { gx, gy, w, d } = box.item.rect
  const shade = shadeBehind(box)
  return { gx: gx - shade, gy: gy - shade, w: w + shade, d: d + shade }
}
