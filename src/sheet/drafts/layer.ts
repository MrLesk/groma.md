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
  /** The one that a person puts down right now. Its place is a wish, and the rest of its draft gives way to it. */
  arrival?: string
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
 * What a draft asks for, as if none of it were built: the page alone says how large a part is and what it connects to.
 * So the plan keeps its arrangement while its parts are built one after another.
 */
function draftLayer({ id: draft, parts, connections, places, project }: ArchitectureDraft, world: ArchitectureGraph, arrival?: Arrival): Layer {
  const ids = new Set(askedParts(parts).map(part => part.id))
  const elements = world.elements.map(element =>
    ids.has(element.representationId) && element.kind === 'component' ? { ...element, origin: 'draft' as const, code: [] } : element)
  const relationships = connections.map((connection, index): AnnotatedRelationship =>
    ({ ...connection, id: `${draft}:${index}`, connections: [], origin: 'draft' }))
  const islands = new Set(world.elements.filter(element => element.parent === null).map(element => element.id))
  // The islands of a project stand elsewhere on a combined map, so there only the places on them count.
  const isUsed = ([id]: [string, unknown]): boolean => project === undefined || !islands.has(id)
  return {
    ids, world: { ...world, elements, relationships },
    places: Object.fromEntries(Object.entries(places).filter(isUsed)),
    ...(arrival?.draft === draft ? { arrival: arrival.part } : {}),
  }
}

/** A layer for each draft. Those that a person placed come last, so everything else gives way to them. */
export function draftLayers(world: AnnotatedArchitectureModel, arrival?: Arrival): Layer[] {
  const isPlaced = ({ places }: Layer): number => Object.keys(places).length > 0 ? 1 : 0
  return world.drafts.map(draft => draftLayer(draft, world, arrival)).sort((one, other) => isPlaced(one) - isPlaced(other))
}
