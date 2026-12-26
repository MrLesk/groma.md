import { partWithContents, withoutPlace, withSurface, type Surface } from '../../../drafts/edit.ts'
import { withPlannedParts } from '../../../drafts/graph.ts'
import { placeMap } from '../../../sheet/drafts/map.ts'
import type { Placement } from '../../../sheet/place.ts'
import type { CellRect, RoutePoint } from '../../../sheet/types.ts'
import type { PlannedPart } from '../../../types.ts'
import type { Version } from './session.ts'

/*
 * Where parts are on a map, in cells.
 */

/** The rectangle of a part, or of a shared island by its key. */
export function rectOf({ islands, slabs, zones, buildings }: Placement, id: string): CellRect {
  const isIt = ({ representationId }: { representationId: string }): boolean => representationId === id
  return (islands.find(({ key }) => key === id) ?? slabs.find(isIt) ?? zones.find(({ groupId }) => groupId === id) ?? buildings.find(isIt))!.rect
}

export function difference(one: RoutePoint, other: RoutePoint): RoutePoint {
  return { gx: one.gx - other.gx, gy: one.gy - other.gy }
}

/** The part and everything on it. A part that is not in the draft yet has nothing on it. */
export function contentsOf({ draft }: Version, part: PlannedPart): PlannedPart[] {
  const drawn = partWithContents(draft, part.id)
  return drawn.length === 0 ? [part] : drawn
}

/**
 * A map of nothing but a part, everything on it and some new surfaces below it, the outermost first. It tells how large
 * they are together and where each one stands on the one before.
 */
export function mapOfAlone(version: Version, part: PlannedPart, surfaces: readonly PlannedPart[], on: Surface): Placement {
  const { draft, world } = version
  const lone = { ...draft, approved: false, parts: [...surfaces, ...contentsOf(version, part)], connections: [], flows: [] }
  return placeMap(withPlannedParts({
    ...world, elements: [], groups: [], relationships: [], flows: [],
    drafts: [withoutPlace(withSurface(lone, part.id, on), part.id)],
  }))
}
