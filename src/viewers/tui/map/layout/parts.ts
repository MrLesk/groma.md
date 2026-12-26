import type { ColorName } from '../../../../colors.ts'
import type { Building, CellRect, Island, Placement, SheetItem, Slab, Zone } from '../../../../sheet/types.ts'
import type { AnnotatedElement, Bounds } from '../../../../types.ts'
import { countOf } from '../../atoms/text.ts'
import type { TerminalViewModel } from '../../model.ts'
import { draws, type Zoom } from '../zoom.ts'

/**
 * What a zoom draws, before anything has a size on the terminal: a tree from the islands of the shared sheet down.
 * Which kinds of elements a zoom draws is decided in `zoom.ts`, and how each of them looks is decided here.
 */

/** What everything on the map carries, whatever its look. */
export interface MapItem {
  /** Unique on the map: the id of what it draws, or the sheet key of the island of the actors or the external systems. */
  key: string
  kind: 'actor' | 'external' | 'system' | 'container' | 'group' | 'component'
  title: string
  /** The elements in a group, or in the list of the actors or of the external systems. */
  members?: string[]
  color?: ColorName
  draft: boolean
}

/** What a card says under its title. A closed system, container or group also says what it holds. */
export interface CardText {
  technology?: string
  description: string
  holds?: { count: string; names: string[] }
}

/** An element written as one line of a list. */
export interface ListedName extends MapItem {
  description: string
}

/** A part at its place on the web map, in sheet cells. */
interface Placed extends MapItem {
  web: Bounds
}

/** A closed box with text. */
export interface MapCard extends Placed {
  look: 'card'
  text: CardText
}

/** One name per line, in the reading order of the web map. */
export interface MapList extends Placed {
  look: 'list'
  names: ListedName[]
}

export type MapPart =
  | MapCard
  | MapList
  /** An outline (frame) or a filled ground (zone) with other parts on it. */
  | Placed & { look: 'frame' | 'zone'; parts: MapPart[] }
  /** Cards that stand together with nothing drawn around them. */
  | Placed & { look: 'open'; cards: MapCard[] }

export function partsOf(model: TerminalViewModel, zoom: Zoom): MapPart[] {
  return new SheetReader(model, zoom).islands()
}

/** Sheet rows this close together read as one row. */
const ROW_DEPTH = 4

/** By rows, then from left to right, as a reader goes over the web map. */
function inReadingOrder<T extends { rect: CellRect }>(places: readonly T[]): T[] {
  const row = (place: T): number => Math.round(place.rect.gy / ROW_DEPTH)
  return [...places].sort((a, b) => row(a) - row(b) || a.rect.gx - b.rect.gx)
}

function webBounds({ gx, gy, w, d }: CellRect): Bounds {
  return { x: gx, y: gy, width: w, height: d }
}

class SheetReader {
  private readonly elements: ReadonlyMap<string, AnnotatedElement>
  private readonly draftTitles: Set<string>
  private readonly sheet: Placement
  private readonly zoom: Zoom

  constructor(model: TerminalViewModel, zoom: Zoom) {
    this.elements = new Map(model.elements.map(element => [element.representationId, element]))
    this.draftTitles = new Set(model.elements.filter(part => part.origin === 'draft').map(part => part.title))
    this.sheet = model.sheet
    this.zoom = zoom
  }

  islands(): MapPart[] {
    return this.sheet.islands.map(island => island.element === null
      ? this.actorsOrExternals(island)
      : this.system(island, island.element))
  }

  /** The actors, or the external systems: a list at Components, cards at every other zoom. */
  private actorsOrExternals(island: Island): MapPart {
    const kind = island.kind === 'actors' ? 'actor' : 'external'
    const standing = this.buildingsOn(island.key)
    const members = standing.map(building => building.representationId)
    const item = { key: island.key, kind, title: island.name, members, draft: false, web: webBounds(island.rect) } as const
    if (this.zoom === 'components') return { ...item, look: 'list', names: this.names(standing, kind) }
    return { ...item, look: 'open', cards: standing.map(building => this.card(building, kind)) }
  }

  private system(island: Island, element: SheetItem): MapPart {
    const item = { ...this.item(element, 'system'), title: this.title(element, island.name), web: webBounds(island.rect) }
    const containers = this.sheet.slabs.filter(slab => slab.island === island.key)
    const unplaced = this.zonesOn(island.key)
    const description = this.describe(element)
    if (containers.length + unplaced.length === 0) return { ...item, look: 'card', text: { description } }
    if (!draws(this.zoom, 'container')) {
      const surfaces = [island.key, ...containers.map(slab => slab.representationId)]
      const components = surfaces.flatMap(surface => this.buildingsOn(surface))
      const count = `${countOf(containers.length, 'container')}, ${countOf(components.length, 'component')}`
      return { ...item, look: 'card', text: { description, holds: { count, names: containers.map(slab => this.title(slab)) } } }
    }
    // As on the web map, an open system has its name in capitals.
    return {
      ...item, title: this.title(element, island.name.toUpperCase()),
      look: 'frame', parts: [...containers.map(slab => this.container(slab)), ...unplaced.map(zone => this.group(zone))],
    }
  }

  private container(slab: Slab): MapPart {
    const item = { ...this.item(slab, 'container'), web: webBounds(slab.rect) }
    const groups = this.zonesOn(slab.representationId)
    const components = this.buildingsOn(slab.representationId)
    const grouped = new Set(groups.flatMap(zone => zone.members))
    const ungrouped = components.filter(building => !grouped.has(building.representationId))
    if (!draws(this.zoom, 'component') || components.length === 0) {
      const names = [
        ...inReadingOrder(groups).map(zone => zone.name),
        ...inReadingOrder(ungrouped).map(building => this.title(building)),
      ]
      const { technology } = this.elements.get(slab.representationId)!
      return {
        ...item, look: 'card',
        text: {
          description: this.describe(slab), holds: { count: countOf(components.length, 'component'), names },
          ...(technology === undefined ? {} : { technology }),
        },
      }
    }
    if (this.zoom === 'components' && groups.length === 0) return { ...item, look: 'list', names: this.names(components, 'component') }
    return { ...item, look: 'frame', parts: [...groups.map(zone => this.group(zone)), ...ungrouped.map(building => this.card(building, 'component'))] }
  }

  /** A group in a container, or the components of a system whose container is not known. */
  private group(zone: Zone): MapPart {
    const item = {
      key: zone.key, kind: 'group', title: zone.name, members: zone.members, draft: false, web: webBounds(zone.rect),
      ...(zone.color === undefined ? {} : { color: zone.color }),
    } as const
    const members = this.buildingsOn(zone.parent).filter(building => zone.members.includes(building.representationId))
    if (!draws(this.zoom, 'component')) {
      const names = inReadingOrder(members).map(building => this.title(building))
      return { ...item, look: 'card', text: { description: '', holds: { count: countOf(members.length, 'component'), names } } }
    }
    if (this.zoom === 'components') return { ...item, look: 'list', names: this.names(members, 'component') }
    return { ...item, look: 'zone', parts: members.map(building => this.card(building, 'component')) }
  }

  private card(building: Building, kind: MapItem['kind']): MapCard {
    return { ...this.item(building, kind), web: webBounds(building.rect), look: 'card', text: { description: this.describe(building) } }
  }

  private names(buildings: readonly Building[], kind: MapItem['kind']): ListedName[] {
    return inReadingOrder(buildings).map(building => ({
      ...this.item(building, kind),
      description: this.describe(building),
    }))
  }

  /** Keep a plan distinct from an existing namesake, even when a selection or task replaces its mark. */
  private title(element: SheetItem, name = element.title): string {
    if (element.origin === 'draft') return `Draft · ${name}`
    if (element.origin === 'observed' && this.draftTitles.has(element.title)) return `Observed · ${name}`
    return name
  }

  private item(element: SheetItem, kind: MapItem['kind']): MapItem {
    return {
      key: element.representationId, kind, title: this.title(element), draft: element.origin === 'draft',
      ...(element.color === undefined ? {} : { color: element.color }),
    }
  }

  private describe(element: SheetItem): string {
    return this.elements.get(element.representationId)!.description ?? ''
  }

  private buildingsOn(surface: string): Building[] {
    return this.sheet.buildings.filter(building => building.surface === surface)
  }

  private zonesOn(surface: string): Zone[] {
    return this.sheet.zones.filter(zone => zone.parent === surface)
  }
}
