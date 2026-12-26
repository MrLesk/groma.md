import { expect, test } from 'bun:test'

import { emptyDraft, newPart, plannedPart } from '../src/drafts/edit.ts'
import { withPlannedParts } from '../src/drafts/graph.ts'
import { withDirectChildren } from '../src/element-children.ts'
import { PEOPLE_ISLAND } from '../src/shared-islands.ts'
import { measuredSheetScene } from '../src/sheet/scene.ts'
import type { CellRect, RoutePoint } from '../src/sheet/types.ts'
import type { AnnotatedArchitectureModel, AnnotatedElement, ArchitectureDraft, C4Kind, PlannedPart } from '../src/types.ts'
import { intoGroup } from '../src/viewers/web/drawing/grouping.ts'
import { takeInHand } from '../src/viewers/web/drawing/hand.ts'
import { rectOf } from '../src/viewers/web/drawing/pieces.ts'
import { createDrawingSession } from '../src/viewers/web/drawing/session.ts'
import { NEW_PARTS, type NewPart } from '../src/viewers/web/drawing/tools.ts'
import { box } from './helpers.ts'

function part(id: string, kind: C4Kind, parent: string | null, title = id): AnnotatedElement {
  return box(id, kind, { x: 0, y: 0, width: 1, height: 1 }, { representationId: id, parent, title })
}

/** The name of the container is much wider than its only component, so there is free ground beside it. */
function shop(...drafts: ArchitectureDraft[]): AnnotatedArchitectureModel {
  return withPlannedParts({
    elements: withDirectChildren([
      part('customer', 'actor', null), part('shop', 'system', null),
      part('api', 'container', 'shop', 'The programming interface of the shop for browsers and phones'),
      part('checkout', 'component', 'api'),
    ]),
    relationships: [], groups: [], flows: [], drafts,
  })
}

/** A person who draws on this map, step by step. */
function drawingOn(world: AnnotatedArchitectureModel, opened?: ArchitectureDraft) {
  const session = createDrawingSession({ world, sheet: measuredSheetScene(world).scene }, opened)
  const planned = (id: string | null): PlannedPart | undefined => plannedPart(session.now.draft, id ?? undefined)
  return {
    session,
    planned,
    rectOf: (id: string): CellRect => rectOf(session.now.sheet, id),
    putDown(kind: NewPart, cell: RoutePoint): PlannedPart {
      const hand = takeInHand(newPart(session.nextId(), kind, null), session.now, session.nextId)
      const { step, arrival } = hand.over(cell)
      session.take(step, arrival)
      return planned(hand.part.id)!
    },
  }
}

const covers = ({ gx, gy, w, d }: CellRect, cell: RoutePoint): boolean =>
  cell.gx >= gx && cell.gx <= gx + w && cell.gy >= gy && cell.gy <= gy + d

/** The free ground in the far corner of a surface, a few cells from its edges. */
const farCorner = ({ gx, gy, w }: CellRect): RoutePoint => ({ gx: gx + w - 6, gy: gy + 4 })

test.concurrent('a part stands on what is below the pointer, and brings the surfaces that are missing there', () => {
  const { session, planned, putDown, rectOf } = drawingOn(shop())
  const inContainer = farCorner(rectOf('api'))
  const onContainer = putDown(NEW_PARTS.component, inContainer)
  expect(onContainer.parentId).toBe('api')
  expect(covers(rectOf(onContainer.id), inContainer)).toBe(true)

  const { gx, gy, w, d } = rectOf('shop')
  const beside: RoutePoint = { gx: gx + w + 40, gy: gy + d / 2 }
  const onSheet = putDown(NEW_PARTS.component, beside)
  const container = planned(onSheet.parentId)!
  const system = planned(container.parentId)!
  expect([container.kind, system.kind, system.parentId]).toEqual(['container', 'system', null])
  expect(covers(rectOf(onSheet.id), beside)).toBe(true)

  // On the ground of a system only the container is missing.
  const onSystem = putDown(NEW_PARTS.component, { gx: gx + w / 2, gy: gy + d - 1 })
  expect([planned(onSystem.parentId)!.kind, planned(onSystem.parentId)!.parentId]).toEqual(['container', 'shop'])

  const person = putDown(NEW_PARTS.person, inContainer)
  expect(session.now.sheet.buildings.find(({ id }) => id === person.id)!.surface).toBe(PEOPLE_ISLAND)
})

test.concurrent('a new group surrounds a component where it stands, and takes what is put down on it', () => {
  // Ids come from names, and nothing keeps a person from calling a component "Container".
  const stored: ArchitectureDraft = {
    ...emptyDraft('plan'), title: 'Plan', places: { container: [30, 9] },
    parts: [newPart('container', { ...NEW_PARTS.component, title: 'Container' }, 'api')],
  }
  const { session, planned, putDown, rectOf } = drawingOn(shop(stored), stored)
  const before = rectOf('container')
  session.take(intoGroup(planned('container')!, 'Vouchers', session.now, session.nextId))
  const group = planned(planned('container')!.group!)!
  expect([group.kind, group.title, group.parentId]).toEqual(['group', 'Vouchers', 'api'])
  expect(rectOf('container')).toEqual(before)

  const second = putDown(NEW_PARTS.component, { gx: rectOf(group.id).gx + 1, gy: rectOf(group.id).gy + 1 })
  expect([second.parentId, second.group]).toEqual(['api', group.id])
})
