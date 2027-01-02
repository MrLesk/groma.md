import { plannedPart, withSurface } from '../../../drafts/edit.ts'
import { EXTERNAL_ISLAND, PEOPLE_ISLAND } from '../../../shared-islands.ts'
import { boxesOf, type Box } from '../../../sheet/drafts/boxes.ts'
import type { Places } from '../../../sheet/drafts/layer.ts'
import { innerGround } from '../../../sheet/drafts/surface.ts'
import { GAP } from '../../../sheet/forces.ts'
import type { Placement, RoutePoint, SheetScene } from '../../../sheet/types.ts'
import type { PlannedPart } from '../../../types.ts'
import { foundationAt, isInContainer, newSurfaces, SHEET_GROUND, type Foundation, type Ground } from './ground.ts'
import { contentsOf, difference, mapOfAlone, piecesOf, rectOf } from './pieces.ts'
import type { Step, Version } from './session.ts'

/*
 * What hangs at the pointer until it is put down: a new part, or a drafted one with everything on it. All people share
 * one island and so do all external systems, so these parts go there wherever they are put down.
 */

/** What putting the part down at one cell means. */
export interface Landing {
  /** The part, everything on it and the surfaces that come along, as the map draws them at this cell. */
  pieces: SheetScene
  /** The id of the surface that takes the part, or the key of a shared island. A new surface on the sheet has none. */
  takes: string | undefined
  /** The parents Groma adds with default names. */
  missing: PlannedPart[]
  step: Step
  /** What the rest of the draft makes room for: the outermost thing put down. */
  arrival: string
}

export interface Hand {
  part: PlannedPart
  isNew: boolean
  over(cell: RoutePoint): Landing
}

function within(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(value, high))
}

/** The place of each thing in a chain, on the one before it. The first one stands where the person wants it. */
function placesIn(chain: readonly string[], wish: RoutePoint, source: Placement): Places {
  return Object.fromEntries(chain.map((id, index) => {
    const { gx, gy } = index === 0 ? wish : difference(rectOf(source, id), rectOf(source, chain[index - 1]!))
    return [id, [Math.round(gx), Math.round(gy)]]
  }))
}

/** Takes a part in hand. `grabbed` is the cell of the map where the person picked it up. A new part is held in the middle. */
export function takeInHand(part: PlannedPart, version: Version, nextId: () => string, grabbed?: RoutePoint): Hand {
  const { draft, sheet: map } = version
  const isNew = plannedPart(draft, part.id) === undefined
  const sharedIsland = part.kind === 'actor' ? PEOPLE_ISLAND : part.external ? EXTERNAL_ISLAND : undefined
  const surfaces = newSurfaces(nextId)

  /** The part on new surfaces only. Taking it in hand can need this once, and moving it asks again and again. */
  let alone: Placement | undefined
  function onNewSurfaces(): Placement {
    const { system, container } = surfaces
    const below = isInContainer(part) ? [system, container] : part.kind === 'container' ? [system] : []
    alone ??= mapOfAlone(version, part, below, { parentId: below.at(-1)?.id ?? null })
    return alone
  }

  const contents = contentsOf(version, part).map(({ id }) => id)
  const size = rectOf(isNew ? onNewSurfaces() : map, part.id)
  /** Cells from the corner of the part to the pointer. */
  const grip = grabbed === undefined ? { gx: size.w / 2, gy: size.d / 2 } : difference(grabbed, size)
  /** The pointer can be over the roof or beside the part, so the part stands where its nearest cell is. */
  const foot = { gx: within(grip.gx, 0, size.w), gy: within(grip.gy, 0, size.d) }

  /** What hangs at the pointer, with the corner of its outermost thing on a whole cell of the ground. */
  function hang(cell: RoutePoint, chain: readonly string[], source: Placement, { corner }: Ground) {
    const outermost = rectOf(source, chain[0]!)
    const partCorner = difference(cell, grip)
    const outerCorner = difference(partCorner, difference(rectOf(source, part.id), outermost))
    const onGround = difference(outerCorner, corner)
    const wish = { gx: Math.round(onGround.gx), gy: Math.round(onGround.gy) }
    const shift = difference({ gx: corner.gx + wish.gx, gy: corner.gy + wish.gy }, outermost)
    return { wish, pieces: piecesOf(source, new Set([...chain, ...contents]), shift) }
  }

  /** The step that puts the part, with the surfaces that come along, on the ground. */
  function putDown({ ground, missing }: Foundation, places: Places): Step {
    const surface = missing.length === 0 ? ground.surface : { parentId: missing.at(-1)!.id }
    return before => {
      const next = withSurface({ ...before, parts: [...before.parts, ...missing, ...isNew ? [part] : []] }, part.id, surface)
      return { ...next, places: { ...next.places, ...places } }
    }
  }

  /** The nearest place in the column of the others: before the first, between two, or after the last. */
  function inColumn(island: Box, wish: RoutePoint): RoutePoint {
    const inner = innerGround(island)
    const { gx, gy } = difference(inner, island.item.rect)
    return { gx: gx + Math.max(0, (inner.w - size.w) / 2), gy: within(wish.gy, gy, gy + inner.d + GAP) }
  }

  function overSharedIsland(cell: RoutePoint, key: string): Landing {
    const source = isNew ? onNewSurfaces() : map
    const foundation: Foundation = { ground: SHEET_GROUND, missing: [] }
    if (!map.buildings.some(building => building.surface === key && building.representationId !== part.id)) {
      // Nobody else is there, so the island itself stands where the person wants it.
      const chain = [key, part.id]
      const { wish, pieces } = hang(cell, chain, source, SHEET_GROUND)
      return { pieces, missing: [], takes: undefined, arrival: key, step: putDown(foundation, placesIn(chain, wish, source)) }
    }
    const island = boxesOf(map).get(key)!
    const { gx, gy } = island.item.rect
    const { wish, pieces } = hang(cell, [part.id], source, { ...SHEET_GROUND, corner: { gx, gy }, id: key })
    return { pieces, missing: [], takes: key, arrival: part.id, step: putDown(foundation, placesIn([part.id], inColumn(island, wish), source)) }
  }

  function overSurface(cell: RoutePoint): Landing {
    const nearest = difference(cell, difference(grip, foot))
    const foundation = foundationAt(version, part, nearest, surfaces)
    const { ground, missing } = foundation
    const source = isNew || missing.length > 0 ? onNewSurfaces() : map
    const chain = [...missing.map(({ id }) => id), part.id]
    const { wish, pieces } = hang(cell, chain, source, ground)
    return { pieces, missing, takes: ground.id, arrival: chain[0]!, step: putDown(foundation, placesIn(chain, wish, source)) }
  }

  return { part, isNew, over: cell => sharedIsland === undefined ? overSurface(cell) : overSharedIsland(cell, sharedIsland) }
}
