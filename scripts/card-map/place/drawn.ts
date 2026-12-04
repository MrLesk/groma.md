/**
 * Place, step 1: what one depth draws, before any cell exists.
 *
 * It reads the architecture and the shared sheet that `groma view` and the web map are placed on, so what nests in
 * what and which relationships exist are the same as there. The root draws every island, each container as one
 * card, and the buildings that stand on islands. A container depth opens that one container: its groups and
 * components are drawn too, and everything else stays as at the root.
 *
 * `sheetShapes` in src/viewers/tui/projection-sheet.ts answers the same question for the plan `groma view` draws.
 * It is private to that plan and sizes each box for the plan's text; the card map keeps the sheet rectangle and
 * the element of each shape instead, so the two do not share code.
 */
import { centredRect } from '../../../src/sheet/grid.ts'
import { CONTAINER_FONT, GROUP_FONT, ISLAND_FONT, labelBand } from '../../../src/sheet/measure.ts'
import type { Building, CellRect, Island, Slab, Zone } from '../../../src/sheet/types.ts'
import type { AnnotatedElement, AnnotatedRelationship } from '../../../src/types.ts'
import type { CardKind, MapSource, SurfaceKind } from '../types.ts'

interface DrawnBase {
  key: string
  title: string
  /** The key of the surface it lies on; absent for an island. */
  parent?: string
  /** Where it lies on the shared sheet. Packing keeps neighbours in this order. */
  sheet: CellRect
}

export interface DrawnSurface extends DrawnBase {
  shape: 'surface'
  kind: SurfaceKind
  /** The island of actors and the island of external systems each stand in one column, as on the sheet. */
  column: boolean
}

export interface DrawnCard extends DrawnBase {
  shape: 'card'
  kind: CardKind
  element: AnnotatedElement | undefined
  /** The card stands inside the open container. */
  inside: boolean
  /** What a container card holds; empty on every other card. */
  note: string
}

export type DrawnShape = DrawnSurface | DrawnCard

export const isCard = (shape: DrawnShape): shape is DrawnCard => shape.shape === 'card'

/** Every relationship between two drawn cards, as one wire. */
export interface DrawnWire {
  from: DrawnCard
  to: DrawnCard
  /** The relationships that run from `from` to `to`: at least the one that made the wire. */
  forward: AnnotatedRelationship[]
  /** The relationships that run back from `to` to `from`. */
  backward: AnnotatedRelationship[]
}

/** A surface's rectangle on the sheet, without the band its name is written on. */
const withoutName = (rect: CellRect, font: number): CellRect => ({ ...rect, d: rect.d - labelBand(font) })

const componentCount = (total: number): string => `${total} ${total === 1 ? 'component' : 'components'}`

function islandSurface(island: Island): DrawnSurface {
  return {
    shape: 'surface',
    kind: 'island',
    key: island.key,
    title: island.name.toUpperCase(),
    sheet: withoutName(island.rect, ISLAND_FONT),
    column: island.kind !== 'system',
  }
}

function openContainer(slab: Slab): DrawnSurface {
  return {
    shape: 'surface',
    kind: 'container',
    key: slab.representationId,
    title: slab.title,
    parent: slab.island,
    sheet: withoutName(slab.rect, CONTAINER_FONT),
    column: false,
  }
}

/** A container that is not open: one card with the number of components it holds. */
function containerCard(slab: Slab, element: AnnotatedElement | undefined, components: number): DrawnCard {
  return {
    shape: 'card',
    kind: 'container',
    key: slab.representationId,
    title: slab.title,
    parent: slab.island,
    sheet: withoutName(slab.rect, CONTAINER_FONT),
    element,
    inside: false,
    note: componentCount(components),
  }
}

function groupSurface(zone: Zone): DrawnSurface {
  return {
    shape: 'surface',
    kind: 'group',
    key: zone.key,
    title: zone.name,
    parent: zone.parent,
    sheet: withoutName(zone.rect, GROUP_FONT),
    column: false,
  }
}

/** A building's ground rectangle: its first floor, centred in the envelope the sheet reserved for the whole tower. */
function footprint(building: Building): CellRect {
  const floor = building.floors[0]
  return floor === undefined ? building.rect : centredRect(building.rect, floor.footprint)
}

function buildingCard(
  building: Building,
  element: AnnotatedElement | undefined,
  parent: string,
  inside: boolean,
): DrawnCard {
  return {
    shape: 'card',
    kind: building.external ? 'external' : building.kind,
    key: building.representationId,
    title: building.title,
    parent,
    sheet: footprint(building),
    element,
    inside,
    note: '',
  }
}

/** The surfaces and cards of one depth, outermost first. `container` is the open container's id, absent at the root. */
export function drawnShapes(source: MapSource, container: string | undefined): DrawnShape[] {
  const { islands, slabs, zones, buildings } = source.sheet
  const elements = new Map(source.elements.map(element => [element.representationId, element]))
  // Islands are always open; a container is open only at its own depth.
  const open = new Set(islands.map(island => island.key))
  if (container !== undefined) open.add(container)
  const groups = zones.filter(zone => open.has(zone.parent))
  const groupOf = new Map(groups.flatMap(zone => zone.members.map(member => [member, zone.key] as const)))
  const componentsOn = (slab: Slab): number =>
    buildings.filter(building => building.surface === slab.representationId).length

  return [
    ...islands.map(islandSurface),
    ...slabs.map(slab => slab.representationId === container
      ? openContainer(slab)
      : containerCard(slab, elements.get(slab.representationId), componentsOn(slab))),
    ...groups.map(groupSurface),
    ...buildings
      .filter(building => open.has(building.surface))
      .map(building => buildingCard(
        building,
        elements.get(building.representationId),
        groupOf.get(building.representationId) ?? building.surface,
        building.surface === container,
      )),
  ]
}

/**
 * Finds the card that stands for an element: its own card, or the card of the nearest ancestor that is drawn.
 * A component inside a container that is not open is carried by that container's card.
 */
function cardFinder(source: MapSource, shapes: readonly DrawnShape[]): (elementId: string) => DrawnCard | undefined {
  const cards = new Map(shapes.filter(isCard).map(card => [card.key, card]))
  const elements = new Map(source.elements.map(element => [element.representationId, element]))
  return elementId => {
    let element = elements.get(elementId)
    while (element !== undefined) {
      const card = cards.get(element.representationId)
      if (card !== undefined) return card
      element = element.parent === null ? undefined : elements.get(element.parent)
    }
    return undefined
  }
}

/** One wire per pair of drawn cards, carrying every relationship between them in both directions. */
export function drawnWires(source: MapSource, shapes: readonly DrawnShape[]): DrawnWire[] {
  const cardOf = cardFinder(source, shapes)
  const wires = new Map<string, DrawnWire>()
  const pair = (from: DrawnCard, to: DrawnCard): string => `${from.key}\n${to.key}`
  for (const relationship of source.relationships) {
    const from = cardOf(relationship.source)
    const to = cardOf(relationship.target)
    if (from === undefined || to === undefined || from === to) continue
    const opposite = wires.get(pair(to, from))
    if (opposite !== undefined) {
      opposite.backward.push(relationship)
      continue
    }
    const wire = wires.get(pair(from, to)) ?? { from, to, forward: [], backward: [] }
    wire.forward.push(relationship)
    wires.set(pair(from, to), wire)
  }
  return [...wires.values()]
}

/** The words a wire carries: the description of its first relationship, and how many more it stands for. */
export function wireText(wire: DrawnWire): string {
  const more = wire.forward.length + wire.backward.length - 1
  return `${wire.forward[0].description}${more > 0 ? ` +${more}` : ''}`
}
