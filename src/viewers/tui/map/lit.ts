import type { MapLayout, MapPlace } from './layout/layout.ts'

/** Everything the map lights at one time, by the ids of the architecture. */
export interface Lit {
  /** The element or the group the reader chose. */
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

/** What to keep in view, the most important first. A whole flow may reach across the map, so it moves nothing. */
export function idsInFocus(lit: Lit | undefined): string[] {
  if (lit?.chosen !== undefined) return [lit.chosen]
  if (lit?.step !== undefined) return [lit.step.target, lit.step.source]
  return lit === undefined || lit.isFlow ? [] : [...lit.involved]
}

/** What a box or a name has to do with what is lit. With nothing lit, everything is at rest. */
export type Role = 'resting' | 'chosen' | 'uses' | 'used by' | 'both ways' | 'involved' | 'step source' | 'step target' | 'quiet'

/** Whether a role is drawn in the accent. */
export function isLit(role: Role): boolean {
  return role !== 'resting' && role !== 'quiet'
}

export function rolesOf(lit: Lit | undefined, { places, boxes }: MapLayout): (place: MapPlace) => Role {
  if (lit === undefined) return () => 'resting'
  const roles = new Map<string, Role>()
  /** One box can stand for several elements, so what they have to do with the chosen one is said about the box. */
  const keysOf = (ids: Iterable<string>): string[] => [...ids].flatMap(id => places.get(id)?.key ?? [])
  const give = (role: Role, keys: readonly string[]): void => {
    for (const key of keys) roles.set(key, role)
  }
  const [uses, usedBy] = [keysOf(lit.uses), keysOf(lit.usedBy)]
  // A place can have several. The last one given is the one it shows.
  give('involved', keysOf(lit.involved))
  give('used by', usedBy)
  give('uses', uses)
  give('both ways', uses.filter(key => usedBy.includes(key)))
  if (lit.step !== undefined) {
    give('step source', keysOf([lit.step.source]))
    give('step target', keysOf([lit.step.target]))
  }
  if (lit.chosen !== undefined) give('chosen', keysOf([lit.chosen]))
  const parents = new Map(boxes.map(box => [box.key, box.parent]))
  const isInsideChosen = (place: MapPlace): boolean => {
    let around = place.parent
    while (around !== undefined && roles.get(around) !== 'chosen') around = parents.get(around)
    return around !== undefined
  }
  return place => roles.get(place.key) ?? (isInsideChosen(place) ? 'resting' : 'quiet')
}
