import { askedParts } from '../../drafts/progress.ts'
import type { AnnotatedArchitectureModel, AnnotatedElement, AnnotatedRelationship, ArchitectureDraft, ArchitectureGraph } from '../../types.ts'

/*
 * Which parts come onto the map together: those of today, those of each draft, and those found on a drafted surface.
 */

/** Where parts stand, by id: cells from the corner of what each one stands on. */
export type Places = ArchitectureDraft['places']

/** Parts that come onto the map together, by their representation ids like everything on the map. */
export interface Layer {
  ids: ReadonlySet<string>
  /** The parts as this layer measures them, the surfaces they stand on, and their connections. */
  world: ArchitectureGraph
  /** Where a person put some of them. */
  places: Places
  /** What a person puts down right now. Its place is a wish, and everything that its draft placed gives way to it. */
  arrival?: { key: string; givesWay: Places }
}

/** A part that a person puts down on the map of a draft, and the draft it belongs to. */
export interface Arrival {
  draft: string
  part: string
}

const isDrafted = ({ origin }: AnnotatedElement | AnnotatedRelationship): boolean => origin === 'draft'

export function hasDraftedParts({ elements, relationships, drafts }: AnnotatedArchitectureModel): boolean {
  return drafts.some(draft => askedParts(draft.parts).length > 0)
    || elements.some(isDrafted)
    || relationships.some(isDrafted)
}

/** The parts of a layer alone, with the surfaces they stand on and the connections among them. */
export function partsOf({ ids, world }: Pick<Layer, 'ids' | 'world'>): ArchitectureGraph {
  const parentOf = new Map(world.elements.map(element => [element.representationId, element.parent]))
  const kept = new Set<string>()
  for (const id of ids) {
    // Whatever is kept already came with its surfaces.
    for (let part: string | null | undefined = id; part && parentOf.has(part) && !kept.has(part); part = parentOf.get(part)) kept.add(part)
  }
  return {
    ...world,
    elements: world.elements.filter(element => kept.has(element.representationId)),
    relationships: world.relationships.filter(({ source, target }) => kept.has(source) && kept.has(target)),
  }
}

/** The parts that no draft asked for, on surfaces that no draft asked for, connected as if there were no draft. */
export function todaysLayer(world: AnnotatedArchitectureModel): Layer {
  const asked = new Set(world.drafts.flatMap(draft => askedParts(draft.parts).map(part => part.id)))
  const byId = new Map(world.elements.map(element => [element.representationId, element]))
  const isToday = (id: string | null): boolean => {
    if (id === null) return true
    const element = byId.get(id)
    return element !== undefined && !isDrafted(element) && !asked.has(id) && isToday(element.parent)
  }
  return {
    ids: new Set([...byId.keys()].filter(isToday)), places: {},
    world: { ...world, relationships: world.relationships.filter(relationship => !isDrafted(relationship)) },
  }
}

/**
 * The places of some drafts together. People share one island, so two drafts can both say where it stands, and so can two
 * for external systems. Then the place further from the corner holds: making room only ever moved the island that way.
 */
function placesOf(drafts: readonly Places[]): Places {
  const steps = ([, [east, south]]: [string, [number, number]]): number => east + south
  return Object.fromEntries(drafts.flatMap(places => Object.entries(places)).sort((one, other) => steps(one) - steps(other)))
}

/**
 * What some drafts ask for, as if none of it were built: the pages alone say how large a part is and what it connects to.
 * So a plan keeps its arrangement while its parts are built one after another.
 */
function layerOf(drafts: readonly ArchitectureDraft[], world: ArchitectureGraph): Layer {
  const ids = new Set(drafts.flatMap(({ parts }) => askedParts(parts)).map(part => part.id))
  const elements = world.elements.map(element =>
    ids.has(element.representationId) && element.kind === 'component' ? { ...element, origin: 'draft' as const, code: [] } : element)
  const relationships = drafts.flatMap(({ id, connections }) => connections.map((connection, index): AnnotatedRelationship =>
    ({ ...connection, id: `${id}:${index}`, connections: [], origin: 'draft' })))
  const islands = new Set(world.elements.filter(element => element.parent === null).map(element => element.id))
  // The islands of a project stand elsewhere on a combined map, so there only the places on them count.
  const usedPlaces = ({ places, project }: ArchitectureDraft): Places =>
    Object.fromEntries(Object.entries(places).filter(([id]) => project === undefined || !islands.has(id)))
  return { ids, world: { ...world, elements, relationships }, places: placesOf(drafts.map(usedPlaces)) }
}

/**
 * The drafts that Groma arranges come one after another. Those with places come last and all at once: everything else gives
 * way to what a person placed, and no part stands elsewhere because the pages come in another order.
 */
export function draftLayers({ drafts, ...world }: AnnotatedArchitectureModel, arrival?: Arrival): Layer[] {
  // A component brings its container onto the map. If another draft placed that container,
  // both must arrive together so the automatic layout cannot take its place first.
  const placedIds = new Set(drafts.flatMap(draft => Object.keys(draft.places)))
  const parentOf = new Map(world.elements.map(element => [element.representationId, element.parent]))
  const onPlacedSurface = (id: string): boolean => {
    const parent = parentOf.get(id)
    return parent != null && (placedIds.has(parent) || onPlacedSurface(parent))
  }
  const automatic: Layer[] = []
  const placed: ArchitectureDraft[] = []
  for (const draft of drafts) {
    const hasPlaces = Object.keys(draft.places).length > 0
    if (hasPlaces || askedParts(draft.parts).some(part => onPlacedSurface(part.id))) placed.push(draft)
    else automatic.push(layerOf([draft], world))
  }
  const together = layerOf(placed, world)
  const own = placed.find(({ id }) => id === arrival?.draft)
  if (arrival && own) together.arrival = { key: arrival.part, givesWay: own.places }
  return [...automatic, together]
}
