import { draftMarks, isPlanned, type DraftMark } from '../../drafts/marks.ts'
import { askedParts } from '../../drafts/progress.ts'
import type { AnnotatedArchitectureModel, AnnotatedRelationship, ArchitectureDraft, ArchitectureGraph } from '../../types.ts'
import { measuredBuilding } from '../building.ts'
import { MARGIN, shadeOf, unionRects } from '../grid.ts'
import { fileMeasureRanges, type FileMeasureRanges } from '../measure.ts'
import { placeWorld, type Placement } from '../place.ts'
import { mapRelationships } from '../route/relationships.ts'
import { connectionCounts } from '../route/space.ts'
import type { CellRect, RoutePoint } from '../types.ts'
import { boxesOf, groundOf, move, placementOf, shadeBehind, stand, withContents, type Box, type Boxes } from './boxes.ts'
import { insert, makeRoom, ROOM } from './insert.ts'
import { cornerOf, emptySize, innerGround } from './surface.ts'

/*
 * Lays drafts over a map that Groma has arranged. What stands today is arranged as if there were no draft, and no
 * draft makes Groma arrange it again: a drafted part takes free room, or everything beyond one line moves aside.
 */

/** Parts that come onto the map together, by their representation ids like everything on the map. */
interface Layer {
  ids: ReadonlySet<string>
  /** The parts as this layer measures them, the surfaces they stand on, and their connections. */
  world: ArchitectureGraph
  /** Where a person put some of them. */
  places: ArchitectureDraft['places']
}

/** A box that is laid on its own, with everything that Groma arranged on it. */
interface Piece {
  box: Box
  /** The key of the box it will stand on. */
  holder: string
  /** The ids of what it connects to, itself or through its contents. */
  partners: string[]
  /** Where a person put it, counted from the corner of its surface. */
  place?: RoutePoint
}

/** Some parts of a world with the surfaces they stand on, and the connections among them. */
function excerpt(world: ArchitectureGraph, ids: Iterable<string>): ArchitectureGraph {
  const parentOf = new Map(world.elements.map(element => [element.representationId, element.parent]))
  const kept = new Set<string>()
  for (const id of ids) {
    for (let part: string | null | undefined = id; part && parentOf.has(part); part = parentOf.get(part)) kept.add(part)
  }
  return {
    ...world,
    elements: world.elements.filter(element => kept.has(element.representationId)),
    relationships: world.relationships.filter(({ source, target }) => kept.has(source) && kept.has(target)),
  }
}

/** The parts that no draft asked for, on surfaces that no draft asked for. */
function todaysParts({ elements }: ArchitectureGraph, asked: ReadonlySet<string>): Set<string> {
  const byId = new Map(elements.map(element => [element.representationId, element]))
  const isToday = (id: string | null): boolean => {
    if (id === null) return true
    const element = byId.get(id)
    return element !== undefined && element.origin !== 'draft' && !asked.has(id) && isToday(element.parent)
  }
  return new Set([...byId.keys()].filter(isToday))
}

/**
 * What a draft asks for, as if none of it were built: the page alone says how large a part is and what it connects to.
 * So the plan keeps its arrangement while its parts are built one after another.
 */
function planOf({ id: draft, parts, connections, places }: ArchitectureDraft, world: ArchitectureGraph): Layer {
  const ids = new Set(askedParts(parts).map(part => part.id))
  const elements = world.elements.map(element =>
    ids.has(element.representationId) && element.kind === 'component' ? { ...element, origin: 'draft' as const, code: [] } : element)
  const relationships = connections.map((connection, index): AnnotatedRelationship =>
    ({ ...connection, id: `${draft}:${index}`, connections: [], origin: 'draft' }))
  return { ids, places, world: { ...world, elements, relationships } }
}

function partnersOf(box: Box, relationships: readonly AnnotatedRelationship[]): string[] {
  const inside = new Set(withContents(box).map(part => part.key))
  return relationships.flatMap(({ source, target }) =>
    inside.has(source) === inside.has(target) ? [] : [inside.has(source) ? target : source])
}

/** Where a person put a box. A group has no place of its own: its zone begins around the first of its parts. */
function placeOf(box: Box, places: Layer['places']): RoutePoint | undefined {
  if (box.kind !== 'zone') {
    const place = places[box.key]
    return place === undefined ? undefined : { gx: place[0], gy: place[1] }
  }
  const inside = box.contents.filter(part => part.key in places)
  if (inside.length === 0) return undefined
  const around = (axis: 0 | 1): number => Math.min(...inside.map(part => places[part.key]![axis] - shadeBehind(part))) - (innerGround(box).gx - box.item.rect.gx)
  return { gx: around(0), gy: around(1) }
}

const hasPlace = (box: Box, places: Layer['places']): boolean => withContents(box).some(part => part.key in places)

/** A box comes in one piece, unless a person placed something on it. Then the surface comes empty and its contents one by one. */
function piecesOf(box: Box, layer: Layer): Piece[] {
  const { places, world } = layer
  const place = placeOf(box, places)
  const piece: Piece = {
    box, holder: box.holder!.key, partners: partnersOf(box, world.relationships), ...(place === undefined ? {} : { place }),
  }
  if (!box.contents.some(part => hasPlace(part, places))) return [piece]
  const empty = { ...box, contents: [], item: { ...box.item, rect: { ...box.item.rect, ...emptySize(box) } } } as Box
  return [{ ...piece, box: empty }, ...box.contents.flatMap(part => piecesOf(part, layer))]
}

/** What a person placed comes first. Of the rest, a part that connects to something on the map comes before one that does not. */
function nextPiece(waiting: readonly Piece[], map: Boxes): Piece {
  const ready = waiting.filter(piece => map.has(piece.holder))
  return ready.find(piece => piece.place !== undefined)
    ?? ready.find(piece => piece.partners.some(id => map.has(id)))
    ?? ready[0]!
}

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

function layPiece(map: Boxes, { box, holder: key, partners, place }: Piece): void {
  const holder = map.get(key)!
  if (place === undefined) {
    const points = partners.flatMap(id => map.has(id) ? [middleOf(map.get(id)!.item.rect)] : [])
    insert(holder, box, holder.kind === 'sheet' ? besideTheMap(holder, box, points) : amidPartners(holder, box, points))
  } else {
    const corner = cornerOf(holder)
    insert(holder, box, { gx: corner.gx + place.gx, gy: corner.gy + place.gy }, true)
  }
  for (const part of withContents(box)) map.set(part.key, part)
}

/** A surface that is empty so far takes its contents as Groma arranged them. */
function fillEmpty(map: Boxes, surface: Box, arranged: Box): void {
  const { gx, gy, w, d } = arranged.item.rect
  const before = groundOf(surface)
  for (const box of [...arranged.contents]) {
    move(box, before.gx - gx, before.gy - gy)
    stand(box, surface)
    for (const part of withContents(box)) map.set(part.key, part)
  }
  surface.item.rect = { ...before, w: Math.max(before.w, w), d: Math.max(before.d, d) }
  makeRoom(surface, before)
}

/** Groma arranges the parts of a layer among themselves. Then they come onto the map, piece by piece. */
function layOver(map: Boxes, layer: Layer, ranges: FileMeasureRanges): void {
  const waiting: Piece[] = []
  for (const box of boxesOf(placeWorld(excerpt(layer.world, layer.ids), ranges)).values()) {
    const surface = map.get(box.key)
    const arrivals = box.contents.filter(part => !map.has(part.key))
    if (surface === undefined || arrivals.length === 0) continue
    const isPlaced = arrivals.some(part => hasPlace(part, layer.places))
    if (surface.contents.length === 0 && !isPlaced) fillEmpty(map, surface, box)
    else waiting.push(...arrivals.flatMap(part => piecesOf(part, layer)))
  }
  while (waiting.length > 0) {
    const next = nextPiece(waiting, map)
    waiting.splice(waiting.indexOf(next), 1)
    layPiece(map, next)
  }
}

/** Gives every building the size it has by now: a part that was built is as large as its code, and new connections need wall. */
function finishBuildings(map: Boxes, world: ArchitectureGraph, ranges: FileMeasureRanges): void {
  const connections = connectionCounts(mapRelationships(world))
  for (const element of world.elements) {
    const box = map.get(element.representationId)
    if (box?.kind !== 'building') continue
    const before = groundOf(box)
    const { w, d, ...drawn } = measuredBuilding(element, ranges, connections.get(element.representationId) ?? 0)
    const shade = shadeOf(drawn.heightUnits)
    // Its ground keeps the corner in the north, so its name stays about where it was.
    box.item = { ...box.item, ...drawn, origin: element.origin, rect: { gx: before.gx + shade, gy: before.gy + shade, w, d } }
    makeRoom(box, before)
  }
}

function arrange(world: AnnotatedArchitectureModel): Placement {
  const { drafts } = world
  const today = todaysParts(world, new Set(drafts.flatMap(draft => askedParts(draft.parts).map(part => part.id))))
  if (today.size === world.elements.length) return placeWorld(world)
  const ranges = fileMeasureRanges(world.elements)
  const map = boxesOf(placeWorld(excerpt(world, today), ranges))
  for (const draft of drafts) layOver(map, planOf(draft, world), ranges)
  // Last comes what was found on a surface that a draft asked for.
  const found = new Set(world.elements.map(element => element.representationId).filter(id => !map.has(id)))
  layOver(map, { ids: found, world, places: {} }, ranges)
  finishBuildings(map, world, ranges)
  return placementOf(map)
}

/** Writes on everything drawn what the drafts say about it. */
function withMarks(placement: Placement, marks: ReadonlyMap<string, DraftMark>): Placement {
  if (marks.size === 0) return placement
  const marked = <T>(item: T, mark: DraftMark | undefined): T => mark === undefined ? item : { ...item, draftMark: mark }
  /** The island of all people, and the one of all external systems, are planned as long as everything on them is. */
  const shared = (island: string): DraftMark | undefined => {
    const on = placement.buildings.filter(building => building.surface === island).map(building => marks.get(building.id))
    if (!on.every(isPlanned)) return undefined
    return on.every(mark => mark === 'approved') ? 'approved' : 'drafted'
  }
  return {
    ...placement,
    islands: placement.islands.map(island => marked(island, island.element === null ? shared(island.key) : marks.get(island.element.id))),
    slabs: placement.slabs.map(slab => marked(slab, marks.get(slab.id))),
    zones: placement.zones.map(zone => marked(zone, zone.groupId === undefined ? undefined : marks.get(zone.groupId))),
    buildings: placement.buildings.map(building => marked(building, marks.get(building.id))),
  }
}

/** Places everything on a map: what stands today as Groma arranges it, and the drafts over it. */
export function placeMap(world: AnnotatedArchitectureModel): Placement {
  return withMarks(arrange(world), draftMarks(world))
}
