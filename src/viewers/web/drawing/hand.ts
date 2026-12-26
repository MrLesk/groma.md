import { newPart, plannedPart, withSurface, type Surface } from '../../../drafts/edit.ts'
import { isPlanned } from '../../../drafts/marks.ts'
import { EXTERNAL_ISLAND, PEOPLE_ISLAND } from '../../../shared-islands.ts'
import { boxesOf, type Box } from '../../../sheet/drafts/boxes.ts'
import type { Places } from '../../../sheet/drafts/layer.ts'
import { innerGround } from '../../../sheet/drafts/surface.ts'
import { GAP } from '../../../sheet/forces.ts'
import { translate } from '../../../sheet/grid.ts'
import type { Placement } from '../../../sheet/place.ts'
import type { CellRect, Drafted, RoutePoint, SheetScene } from '../../../sheet/types.ts'
import type { PlannedPart } from '../../../types.ts'
import { contentsOf, difference, mapOfAlone, rectOf } from './pieces.ts'
import type { Step, Version } from './session.ts'
import { NEW_PARTS } from './tools.ts'

/*
 * What hangs at the pointer until it is put down: a new part, or a drafted one with everything on it.
 *
 * Components stand in containers and containers in systems. Over ground that has none, the missing surfaces come along,
 * so a part can be put down anywhere. All people share one island and so do all external systems, so these parts go
 * there wherever they are put down.
 */

/** What putting the part down at one cell means. */
export interface Landing {
  /** The part, everything on it and the surfaces that come along, as the map draws them at this cell. */
  pieces: SheetScene
  /** The id of the surface that takes the part, or the key of a shared island. A new surface on the sheet has none. */
  takes: string | undefined
  step: Step
  /** What the rest of the draft makes room for: the outermost thing put down. */
  arrival: string
}

export interface Hand {
  part: PlannedPart
  isNew: boolean
  over(cell: RoutePoint): Landing
}

/** Something to stand on, with the corner that places on it count from. */
interface Ground {
  corner: RoutePoint
  /** The surface as a draft names it. */
  surface: Surface
  /** The same surface as the map marks it. */
  id?: string
}

/** Where a part would stand: the ground, and the surfaces that have to come along, the outermost first. */
interface Spot {
  ground: Ground
  missing: PlannedPart[]
}

const SHEET: Ground = { corner: { gx: 0, gy: 0 }, surface: { parentId: null } }

function covers({ gx, gy, w, d }: CellRect, cell: RoutePoint): boolean {
  return cell.gx >= gx && cell.gx < gx + w && cell.gy >= gy && cell.gy < gy + d
}

function within(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(value, high))
}

/** The pieces of a map that draw some parts, moved by some cells. */
function piecesOf(map: Placement, ids: ReadonlySet<string>, { gx, gy }: RoutePoint): SheetScene {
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

/** Takes a part in hand. `grabbed` is the cell of the map where the person picked it up. A new part is held in the middle. */
export function takeInHand(part: PlannedPart, version: Version, nextId: () => string, grabbed?: RoutePoint): Hand {
  const { draft, sheet: map } = version
  const isNew = plannedPart(draft, part.id) === undefined
  const isInContainer = part.kind === 'component' || part.kind === 'group'
  const sharedIsland = part.kind === 'actor' ? PEOPLE_ISLAND : part.external ? EXTERNAL_ISLAND : undefined
  const system = newPart(nextId(), NEW_PARTS.system, null)
  const container = newPart(nextId(), NEW_PARTS.container, system.id)

  /** The part on new surfaces only. Taking it in hand can need this once, and moving it asks again and again. */
  let alone: Placement | undefined
  function onNewSurfaces(): Placement {
    const surfaces = isInContainer ? [system, container] : part.kind === 'container' ? [system] : []
    alone ??= mapOfAlone(version, part, surfaces, { parentId: surfaces.at(-1)?.id ?? null })
    return alone
  }

  /** Surfaces of today and of this draft. What another draft plans may never be built. */
  const isUsable = (id: string, { draftMark }: Drafted): boolean => !isPlanned(draftMark) || plannedPart(draft, id) !== undefined

  function containerAt(cell: RoutePoint): Ground | undefined {
    const slab = map.slabs.find(item => covers(item.rect, cell) && isUsable(item.representationId, item))
    if (slab === undefined) return undefined
    const id = slab.representationId
    // A component that is put down in a group joins it.
    const group = part.kind === 'group' ? undefined : map.zones.find(item =>
      item.parent === id && item.groupId !== undefined && covers(item.rect, cell) && isUsable(item.groupId, item))
    return group === undefined ? { corner: slab.rect, surface: { parentId: id }, id }
      : { corner: group.rect, surface: { parentId: id, group: group.groupId }, id: group.groupId }
  }

  function systemAt(cell: RoutePoint): Ground | undefined {
    const island = map.islands.find(item => item.kind === 'system' && covers(item.rect, cell) && isUsable(item.key, item))
    return island === undefined ? undefined : { corner: island.rect, surface: { parentId: island.key }, id: island.key }
  }

  function spotAt(cell: RoutePoint): Spot {
    const missing: PlannedPart[] = []
    if (isInContainer) {
      const ground = containerAt(cell)
      if (ground !== undefined) return { ground, missing }
      missing.unshift(container)
    }
    if (isInContainer || part.kind === 'container') {
      const ground = systemAt(cell)
      if (ground !== undefined) return { ground, missing: missing.map(surface => ({ ...surface, parentId: ground.surface.parentId })) }
      missing.unshift(system)
    }
    return { ground: SHEET, missing }
  }

  /** The step that puts the part, with the surfaces that come along, on the ground. */
  function putDown({ ground, missing }: Spot, places: Places): Step {
    const surface = missing.length === 0 ? ground.surface : { parentId: missing.at(-1)!.id }
    return before => {
      const next = withSurface({ ...before, parts: [...before.parts, ...missing, ...isNew ? [part] : []] }, part.id, surface)
      return { ...next, places: { ...next.places, ...places } }
    }
  }

  /** The place of each thing in a chain, on the one before it. The first one stands where the person wants it. */
  function placesOf(chain: readonly string[], wish: RoutePoint, source: Placement): Places {
    return Object.fromEntries(chain.map((id, index) => {
      const { gx, gy } = index === 0 ? wish : difference(rectOf(source, id), rectOf(source, chain[index - 1]!))
      return [id, [Math.round(gx), Math.round(gy)]]
    }))
  }

  const contents = contentsOf(version, part).map(({ id }) => id)
  const size = rectOf(isNew ? onNewSurfaces() : map, part.id)
  const grip = grabbed === undefined ? { gx: size.w / 2, gy: size.d / 2 } : difference(grabbed, size)
  /** The pointer can be over the roof or beside the part, so the part stands where its nearest cell is. */
  const foot = { gx: within(grip.gx, 0, size.w), gy: within(grip.gy, 0, size.d) }

  /** What hangs at the pointer, with the corner of its outermost thing on a whole cell of the ground. */
  function hang(cell: RoutePoint, chain: readonly string[], source: Placement, { corner }: Ground) {
    const outermost = rectOf(source, chain[0]!)
    const inside = difference(rectOf(source, part.id), outermost)
    const exact = difference(difference(difference(cell, grip), inside), corner)
    const wish = { gx: Math.round(exact.gx), gy: Math.round(exact.gy) }
    const shift = difference({ gx: corner.gx + wish.gx, gy: corner.gy + wish.gy }, outermost)
    return { wish, pieces: piecesOf(source, new Set([...chain, ...contents]), shift) }
  }

  function onSharedIsland(cell: RoutePoint, key: string): Landing {
    const source = isNew ? onNewSurfaces() : map
    const spot: Spot = { ground: SHEET, missing: [] }
    if (!map.buildings.some(building => building.surface === key && building.representationId !== part.id)) {
      // Nobody else is there, so the island itself stands where the person wants it.
      const chain = [key, part.id]
      const { wish, pieces } = hang(cell, chain, source, SHEET)
      return { pieces, takes: undefined, arrival: key, step: putDown(spot, placesOf(chain, wish, source)) }
    }
    const island = boxesOf(map).get(key)!
    const { gx, gy } = island.item.rect
    const ground: Ground = { ...SHEET, corner: { gx, gy }, id: key }
    const { wish, pieces } = hang(cell, [part.id], source, ground)
    return { pieces, takes: key, arrival: part.id, step: putDown(spot, placesOf([part.id], inColumn(island, wish), source)) }
  }

  /** The nearest place in the column of the others: before the first, between two, or after the last. */
  function inColumn(island: Box, wish: RoutePoint): RoutePoint {
    const inner = innerGround(island)
    const { gx, gy } = difference(inner, island.item.rect)
    return { gx: gx + Math.max(0, (inner.w - size.w) / 2), gy: within(wish.gy, gy, gy + inner.d + GAP) }
  }

  return {
    part,
    isNew,
    over(cell) {
      if (sharedIsland !== undefined) return onSharedIsland(cell, sharedIsland)
      const nearest = difference(cell, difference(grip, foot))
      const spot = spotAt(nearest)
      const { ground, missing } = spot
      const source = isNew || missing.length > 0 ? onNewSurfaces() : map
      const chain = [...missing.map(({ id }) => id), part.id]
      const { wish, pieces } = hang(cell, chain, source, ground)
      return { pieces, takes: ground.id, arrival: chain[0]!, step: putDown(spot, placesOf(chain, wish, source)) }
    },
  }
}
