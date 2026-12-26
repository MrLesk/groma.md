import { draftMarks, isPlanned, type DraftMark } from '../../drafts/marks.ts'
import type { AnnotatedArchitectureModel, AnnotatedRelationship, ArchitectureGraph } from '../../types.ts'
import { measuredBuilding } from '../building.ts'
import { shadeOf } from '../grid.ts'
import { fileMeasureRanges, type FileMeasureRanges } from '../measure.ts'
import { placeWorld } from '../place.ts'
import { mapRelationships } from '../route/relationships.ts'
import { connectionCounts, routeReach } from '../route/space.ts'
import type { Placement } from '../types.ts'
import { boxesOf, groundOf, move, placeKey, placementOf, SHEET, stand, withContents, type Box, type Boxes } from './boxes.ts'
import { growAround, insert, makeRoom } from './insert.ts'
import { draftLayers, hasDraftedParts, partsOf, todaysLayer, type Arrival, type Layer, type Places } from './layer.ts'
import { settle } from './settle.ts'
import { emptySize, wholeCells } from './surface.ts'
import { wishFor } from './wish.ts'

/*
 * Lays drafts over a map that Groma has arranged. What stands today is arranged as if there were no draft, and no
 * draft makes Groma arrange it again. A part that a person placed stands exactly there and the rest moves aside. For
 * every other part of a draft Groma finds the place: free room, or everything beyond one line moves aside.
 */

/** A box that waits for a place on the map, with what stands on it already. */
interface Piece {
  box: Box
  /** The key of the box it will stand on. */
  holder: string
  /** The keys of what it connects to, itself or through its contents. */
  partners: string[]
}

/** The connections of a box and of everything on it. */
function connectionsOf(box: Box, relationships: readonly AnnotatedRelationship[]): { touching: AnnotatedRelationship[]; partners: string[] } {
  const inside = new Set(withContents(box).map(part => part.key))
  const touching = relationships.filter(({ source, target }) => inside.has(source) || inside.has(target))
  return { touching, partners: touching.flatMap(({ source, target }) => [source, target].filter(end => !inside.has(end))) }
}

/** Moves a box to its place on a surface. */
function putAt(box: Box, surface: Box, places: Places): void {
  const { gx, gy } = surface.item.rect
  const [east, south] = places[placeKey(box)]!
  const cell = wholeCells(surface, box)
  move(box, cell('gx', gx + east, Math.round) - box.item.rect.gx, cell('gy', gy + south, Math.round) - box.item.rect.gy)
  box.placed = true
}

/**
 * Stands new boxes on a surface. Those with a place take it, and what is in their way moves aside. The others wait,
 * because Groma finds their place among everything else.
 */
function receive(surface: Box, newBoxes: readonly Box[], layer: Layer, waiting: Piece[]): void {
  for (const box of newBoxes) {
    const { partners } = connectionsOf(box, layer.world.relationships)
    prepare(box, layer, waiting)
    const key = placeKey(box)
    if (key in layer.places && key !== layer.arrival?.key) {
      putAt(box, surface, layer.places)
      stand(box, surface)
    } else waiting.push({ box, holder: surface.key, partners })
  }
  settle(surface)
  growAround(surface)
}

/**
 * A surface comes with everything on it as Groma arranged it, unless a person placed something there. Then it begins
 * empty, takes its contents one by one, and grows as far as they need.
 */
function prepare(surface: Box, layer: Layer, waiting: Piece[]): void {
  const { contents } = surface
  if (!contents.flatMap(withContents).some(part => placeKey(part) in layer.places)) return
  surface.lanes = routeReach(connectionsOf(surface, layer.world.relationships).touching.length)
  surface.contents = []
  surface.item.rect = { ...surface.item.rect, ...emptySize(surface) }
  // It stands on nothing yet, so nothing makes room while it grows.
  delete surface.holder
  receive(surface, contents, layer, waiting)
}

/** A part that connects to something on the map comes before one that does not. What a person puts down comes last. */
function nextPiece(waiting: readonly Piece[], map: Boxes, arrival: string | undefined): Piece {
  const ready = waiting.filter(piece => map.has(piece.holder))
  const others = ready.filter(piece => placeKey(piece.box) !== arrival)
  return others.find(piece => piece.partners.some(key => map.has(key))) ?? others[0] ?? ready[0]!
}

function layPiece(map: Boxes, { box, holder: key, partners }: Piece, { places, arrival }: Layer): void {
  const holder = map.get(key)!
  if (placeKey(box) === arrival?.key) {
    // Nothing of its draft is fixed now, so the draft makes room like the rest of the map.
    for (const other of map.values()) if (placeKey(other) in arrival.givesWay) other.placed = false
    const [east, south] = places[arrival.key]!
    insert(holder, box, { gx: holder.item.rect.gx + east, gy: holder.item.rect.gy + south }, true)
  } else insert(holder, box, wishFor(holder, box, partners.flatMap(partner => map.get(partner) ?? [])))
  enter(map, box)
}

/** Enters a box and everything on it under their keys. */
function enter(map: Boxes, box: Box): void {
  for (const part of withContents(box)) map.set(part.key, part)
}

/** A surface that is empty so far takes its contents as Groma arranged them. */
function fillEmpty(surface: Box, arranged: Box): void {
  const { gx, gy, w, d } = arranged.item.rect
  const before = groundOf(surface)
  for (const box of [...arranged.contents]) {
    move(box, before.gx - gx, before.gy - gy)
    stand(box, surface)
  }
  surface.item.rect = { ...before, w: Math.max(before.w, w), d: Math.max(before.d, d) }
  makeRoom(surface, before)
}

/** All people share one island, and so do all external systems. Such an island can be on the map already, from another draft. */
function placeSharedIslands(sheet: Box, places: Places): void {
  for (const island of sheet.contents) {
    if (!island.today && !island.placed && placeKey(island) in places) putAt(island, sheet, places)
  }
  settle(sheet)
}

/** Brings the parts of a layer onto the map. `arranged` holds them as Groma arranged them among themselves. */
function layOver(map: Boxes, layer: Layer, arranged: Boxes): void {
  placeSharedIslands(map.get(SHEET)!, layer.places)
  const waiting: Piece[] = []
  // The innermost surfaces come first, so each has its size before anything takes its place beside it.
  for (const box of [...arranged.values()].reverse()) {
    const surface = map.get(box.key)
    const newBoxes = box.contents.filter(part => !map.has(part.key))
    if (surface === undefined || newBoxes.length === 0) continue
    const isPlaced = newBoxes.flatMap(withContents).some(part => placeKey(part) in layer.places)
    if (surface.contents.length === 0 && !isPlaced) fillEmpty(surface, box)
    else receive(surface, newBoxes, layer, waiting)
    enter(map, surface)
  }
  while (waiting.length > 0) {
    const next = nextPiece(waiting, map, layer.arrival?.key)
    waiting.splice(waiting.indexOf(next), 1)
    layPiece(map, next, layer)
  }
}

/** Gives every building the size it has by now: a part that was built is as large as its code, and new connections need wall. */
function finishBuildings(boxes: Boxes, world: ArchitectureGraph, ranges: FileMeasureRanges, connections: ReadonlyMap<string, number>): void {
  for (const element of world.elements) {
    const box = boxes.get(element.representationId)
    if (box?.kind !== 'building') continue
    const before = groundOf(box)
    const { w, d, ...drawn } = measuredBuilding(element, ranges, connections.get(element.representationId) ?? 0)
    const shade = shadeOf(drawn.heightUnits)
    // Its ground keeps the corner in the north, so its name stays about where it was.
    box.item = { ...box.item, ...drawn, origin: element.origin, rect: { gx: before.gx + shade, gy: before.gy + shade, w, d } }
    makeRoom(box, before)
  }
}

/** Every box of a map: what stands today as Groma arranges it, and the drafts over it. */
export function layMap(world: AnnotatedArchitectureModel, arrival?: Arrival): Boxes {
  const ranges = fileMeasureRanges(world.elements)
  const connections = connectionCounts(mapRelationships(world))
  const arranged = (layer: Layer): Boxes => {
    const boxes = boxesOf(placeWorld(partsOf(layer), ranges))
    finishBuildings(boxes, world, ranges, connections)
    return boxes
  }
  const map = arranged(todaysLayer(world))
  for (const box of map.values()) box.today = true
  for (const layer of draftLayers(world, arrival)) layOver(map, layer, arranged(layer))
  // Last comes what was found on a surface that a draft asked for.
  const found: Layer = { ids: new Set(world.elements.map(element => element.representationId).filter(id => !map.has(id))), world, places: {} }
  layOver(map, found, arranged(found))
  return map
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
  return withMarks(hasDraftedParts(world) ? placementOf(layMap(world)) : placeWorld(world), draftMarks(world))
}
