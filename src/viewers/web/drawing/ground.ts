import { newPart, type Surface } from '../../../drafts/edit.ts'
import type { CellRect, RoutePoint } from '../../../sheet/types.ts'
import type { PlannedPart } from '../../../types.ts'
import { isUsable } from './pieces.ts'
import type { Version } from './session.ts'
import { NEW_PARTS } from './tools.ts'

/*
 * What takes a part at a cell of the map. Components stand in containers and containers in systems. Over ground that has
 * none, the missing surfaces come along, so a part can be put down anywhere.
 */

/** Something to stand on, with the corner that places on it count from. */
export interface Ground {
  corner: RoutePoint
  /** The surface as a draft names it. */
  surface: Surface
  /** The same surface as the map marks it. */
  id?: string
}

/** What a part would stand on: the ground, and the surfaces that have to come along, the outermost first. */
export interface Foundation {
  ground: Ground
  missing: PlannedPart[]
}

/** The new surfaces that a part can bring along. */
export interface NewSurfaces {
  system: PlannedPart
  container: PlannedPart
}

/** The sheet itself. Places on it count from cell 0, where the map of today begins, also when the sheet reaches beyond it. */
export const SHEET_GROUND: Ground = { corner: { gx: 0, gy: 0 }, surface: { parentId: null } }

export function newSurfaces(nextId: () => string): NewSurfaces {
  const system = newPart(nextId(), NEW_PARTS.system, null)
  return { system, container: newPart(nextId(), NEW_PARTS.container, system.id) }
}

/** Components and groups stand in a container. */
export function isInContainer({ kind }: PlannedPart): boolean {
  return kind === 'component' || kind === 'group'
}

function covers({ gx, gy, w, d }: CellRect, cell: RoutePoint): boolean {
  return cell.gx >= gx && cell.gx < gx + w && cell.gy >= gy && cell.gy < gy + d
}

function containerAt(version: Version, part: PlannedPart, cell: RoutePoint): Ground | undefined {
  const { slabs, zones } = version.sheet
  const slab = slabs.find(({ representationId, rect }) => covers(rect, cell) && isUsable(version, representationId))
  if (slab === undefined) return undefined
  const id = slab.representationId
  // A component that is put down in a group joins it.
  const group = part.kind === 'group' ? undefined
    : zones.find(({ parent, groupId, rect }) => parent === id && groupId !== undefined && covers(rect, cell) && isUsable(version, groupId))
  return group === undefined ? { corner: slab.rect, surface: { parentId: id }, id }
    : { corner: group.rect, surface: { parentId: id, group: group.groupId }, id: group.groupId }
}

function systemAt(version: Version, cell: RoutePoint): Ground | undefined {
  const island = version.sheet.islands.find(({ kind, key, rect }) => kind === 'system' && covers(rect, cell) && isUsable(version, key))
  return island === undefined ? undefined : { corner: island.rect, surface: { parentId: island.key }, id: island.key }
}

export function foundationAt(version: Version, part: PlannedPart, cell: RoutePoint, { system, container }: NewSurfaces): Foundation {
  const missing: PlannedPart[] = []
  if (isInContainer(part)) {
    const ground = containerAt(version, part, cell)
    if (ground !== undefined) return { ground, missing }
    missing.unshift(container)
  }
  if (isInContainer(part) || part.kind === 'container') {
    const ground = systemAt(version, cell)
    if (ground !== undefined) return { ground, missing: missing.map(surface => ({ ...surface, parentId: ground.surface.parentId })) }
    missing.unshift(system)
  }
  return { ground: SHEET_GROUND, missing }
}
