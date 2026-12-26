import { partWithContents, withoutPlace, withSurface, type Surface } from '../../../drafts/edit.ts'
import { withPlannedParts } from '../../../drafts/graph.ts'
import { placeMap } from '../../../sheet/drafts/lay.ts'
import { translate } from '../../../sheet/grid.ts'
import type { CellRect, Placement, RoutePoint, SheetScene } from '../../../sheet/types.ts'
import type { AnnotatedElement, PlannedPart } from '../../../types.ts'
import type { Version } from './session.ts'

/*
 * Single parts of a map: where they stand, what stands on them, and how the map draws them.
 */

/** True for what exists and for what this draft plans. What another draft plans may never be built, so nothing uses it. */
export function isUsable({ world, draft }: Version, item: string | AnnotatedElement): boolean {
  const part = typeof item === 'string'
    ? world.elements.find(element => element.id === item) ?? world.groups.find(group => group.id === item)
    : item
  return part !== undefined && (part.draft === undefined || part.draft === draft.id)
}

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

/** The pieces of a map that draw some parts, moved by some cells. */
export function piecesOf(map: Placement, ids: ReadonlySet<string>, { gx, gy }: RoutePoint): SheetScene {
  const moved = <T extends { rect: CellRect }>(items: readonly T[], idOf: (item: T) => string | undefined): T[] =>
    items.flatMap(item => ids.has(idOf(item) ?? '') ? [{ ...item, rect: translate(item.rect, gx, gy) }] : [])
  return {
    sheet: map.sheet, routes: [],
    islands: moved(map.islands, island => island.key),
    zones: moved(map.zones, zone => zone.groupId),
    slabs: moved(map.slabs, slab => slab.representationId),
    buildings: moved(map.buildings, building => building.representationId),
  }
}
