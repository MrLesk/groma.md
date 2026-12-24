import type { MapLayout, MapPlace } from './layout/layout.ts'

/** Everything the map lights at one time, by the ids of the architecture. */
export interface Lit {
  /** The element the reader chose. */
  chosen?: string
  relationshipIds: ReadonlySet<string>
  /** The elements that the chosen one uses, and those that use it. */
  uses: ReadonlySet<string>
  usedBy: ReadonlySet<string>
  /** The elements on a flow, or those a task touches. */
  involved: ReadonlySet<string>
  /** Dots travel along the lit routes of a flow. */
  isFlow: boolean
  /** The two ends of the step a flow stands on. */
  step?: { source: string; target: string }
}

/** The elements to keep in view, the most important one first. A whole flow may reach across the map, so it moves nothing. */
export function elementsInFocus(lit: Lit | undefined): string[] {
  if (lit?.chosen !== undefined) return [lit.chosen]
  if (lit?.step !== undefined) return [lit.step.target, lit.step.source]
  return lit === undefined || lit.isFlow ? [] : [...lit.involved]
}

/** What a box or a name has to do with what is lit. With nothing lit, everything is at rest. */
export type Role = 'resting' | 'chosen' | 'uses' | 'used by' | 'involved' | 'step source' | 'step target' | 'quiet'

/** Whether a role is drawn in the accent. */
export function isLit(role: Role): boolean {
  return role !== 'resting' && role !== 'quiet'
}

export function rolesOf(lit: Lit | undefined, { places, boxes }: MapLayout): (place: MapPlace) => Role {
  if (lit === undefined) return () => 'resting'
  const roles = new Map<string, Role>()
  const give = (role: Role, ids: Iterable<string>): void => {
    for (const id of ids) {
      const place = places.get(id)
      if (place !== undefined) roles.set(place.key, role)
    }
  }
  // An element can have several. The last one given is the one it shows.
  give('involved', lit.involved)
  give('used by', lit.usedBy)
  give('uses', lit.uses)
  if (lit.step !== undefined) {
    give('step source', [lit.step.source])
    give('step target', [lit.step.target])
  }
  if (lit.chosen !== undefined) give('chosen', [lit.chosen])
  const parents = new Map(boxes.map(box => [box.key, box.parent]))
  const isInsideChosen = (place: MapPlace): boolean => {
    let around = place.parent
    while (around !== undefined && roles.get(around) !== 'chosen') around = parents.get(around)
    return around !== undefined
  }
  return place => roles.get(place.key) ?? (isInsideChosen(place) ? 'resting' : 'quiet')
}
