import assert from 'node:assert/strict'
import { test } from 'bun:test'

import { withPlannedParts } from '../src/drafts/graph.ts'
import { withDirectChildren } from '../src/element-children.ts'
import { overlaps, shadeOf } from '../src/sheet/grid.ts'
import { settledPlaces } from '../src/sheet/drafts/places.ts'
import { placeWorld } from '../src/sheet/place.ts'
import type { CellRect, SheetScene } from '../src/sheet/types.ts'
import type { AnnotatedArchitectureModel, AnnotatedElement, ArchitectureDraft, C4Kind, PlannedPart } from '../src/types.ts'
import { box, sheetScene } from './helpers.ts'

type Ends = [source: string, target: string]

/** A part that exists. As on every loaded map, its id is its key on the sheet. */
function part(id: string, kind: C4Kind, parent: string | null = null, extra: Partial<AnnotatedElement> = {}): AnnotatedElement {
  return box(id, kind, { x: 0, y: 0, width: 1, height: 1 }, { representationId: id, parent, ...extra })
}

function worldOf(elements: AnnotatedElement[], connections: Ends[] = []): AnnotatedArchitectureModel {
  const relationships = connections.map(([source, target]) => ({
    id: `${source}-${target}`, source, target, description: '', technology: '', connections: [], origin: 'observed' as const,
  }))
  return { elements: withDirectChildren(elements), relationships, groups: [], flows: [], drafts: [] }
}

/** The name of the first container is much wider than its two parts, so there is free room beside them. */
function shop(): AnnotatedArchitectureModel {
  return worldOf([
    part('customer', 'actor'), part('shop', 'system'),
    part('api', 'container', 'shop', { title: 'The programming interface of the shop for browsers and phones' }),
    part('checkout', 'component', 'api'), part('orders', 'component', 'api'),
    part('worker', 'container', 'shop'), part('mailer', 'component', 'worker'), part('catalog', 'component', 'worker'),
  ], [['customer', 'checkout'], ['checkout', 'orders'], ['orders', 'mailer']])
}

function planned(id: string, kind: PlannedPart['kind'], parentId: string | null = null, extra: Partial<PlannedPart> = {}): PlannedPart {
  return { state: 'planned', id, title: id, overview: '', external: false, kind, parentId, ...extra }
}

function draftOf(parts: ArchitectureDraft['parts'], connections: Ends[] = [], extra: Partial<ArchitectureDraft> = {}): ArchitectureDraft {
  return {
    id: 'plan', title: 'Plan', outcome: '', approved: false, parts, flows: [], places: {}, otherFields: {}, sourceFilename: 'groma/drafts/plan.md',
    connections: connections.map(([source, target]) => ({ source, target, description: '', technology: '' })), ...extra,
  }
}

function sceneOf(world: AnnotatedArchitectureModel, ...drafts: ArchitectureDraft[]): SheetScene {
  return sheetScene(withPlannedParts({ ...world, drafts }))
}

/** Every rectangle on the sheet by the id of its part. The two shared islands have their own keys. */
function rectsOf({ islands, slabs, zones, buildings }: Pick<SheetScene, 'islands' | 'slabs' | 'zones' | 'buildings'>): Map<string, CellRect> {
  return new Map([
    ...islands.map(({ key, element, rect }) => [element?.id ?? key, rect] as const),
    ...zones.map(({ groupId, rect }) => [groupId!, rect] as const),
    ...[...slabs, ...buildings].map(({ id, rect }) => [id, rect] as const),
  ])
}

const inside = (inner: CellRect, outer: CellRect): boolean =>
  inner.gx >= outer.gx && inner.gy >= outer.gy && inner.gx + inner.w <= outer.gx + outer.w && inner.gy + inner.d <= outer.gy + outer.d

/** Nothing stands on anything else, and every surface holds what stands on it. */
function checkStanding(scene: SheetScene): void {
  const surfaces = new Map([...scene.islands.map(island => [island.key, island.rect] as const), ...scene.slabs.map(slab => [slab.id, slab.rect] as const)])
  const standing = [
    ...scene.islands.map(({ rect }) => ({ on: 'sheet', rect })),
    ...scene.slabs.map(({ island, rect }) => ({ on: island, rect })),
    ...scene.buildings.map(({ surface, rect: { gx, gy, w, d }, heightUnits }) => {
      const shade = shadeOf(heightUnits)
      return { on: surface, rect: { gx: gx - shade, gy: gy - shade, w: w + shade, d: d + shade } }
    }),
  ]
  for (const [index, { on, rect }] of standing.entries()) {
    assert.ok(inside(rect, surfaces.get(on) ?? scene.sheet))
    assert.ok(standing.slice(index + 1).every(other => other.on !== on || !overlaps(rect, other.rect)))
  }
}

test.concurrent('a draft takes free room and moves nothing that stands today', () => {
  const plan = draftOf(
    [planned('reviews', 'component', 'api'), planned('spam-check', 'system', null, { external: true })],
    [['checkout', 'reviews'], ['reviews', 'spam-check']],
  )
  const scene = sceneOf(shop(), plan)
  const now = rectsOf(scene)
  for (const [id, rect] of rectsOf(sceneOf(shop()))) assert.deepEqual(now.get(id), rect, id)
  assert.ok(inside(now.get('reviews')!, now.get('api')!))
  checkStanding(scene)
})

test.concurrent('without free room, everything beyond one line moves aside in one piece', () => {
  const crowd = Array.from({ length: 25 }, (_, index) => `storage of part ${index}`)
  const world = worldOf([
    part('shop', 'system'), part('api', 'container', 'shop'), ...crowd.map(id => part(id, 'component', 'api')),
    part('worker', 'container', 'shop'), part('mailer', 'component', 'worker'),
  ], crowd.slice(1).map((id, index) => [crowd[index]!, id]))
  const before = rectsOf(sceneOf(world))
  const { gx, gy, w, d } = before.get('api')!
  const fromMiddle = (id: string): number => Math.hypot(before.get(id)!.gx - gx - w / 2, before.get(id)!.gy - gy - d / 2)
  // The new part connects to the innermost ones, so it belongs between them.
  const inner = crowd.toSorted((one, other) => fromMiddle(one) - fromMiddle(other)).slice(0, 4)
  const scene = sceneOf(world, draftOf([planned('hub', 'component', 'api')], inner.map(id => ['hub', id])))
  const after = rectsOf(scene)
  const moves = crowd.map(id => ({ from: before.get(id)!, dx: after.get(id)!.gx - before.get(id)!.gx, dy: after.get(id)!.gy - before.get(id)!.gy }))
  const aside = moves.filter(({ dx, dy }) => dx !== 0 || dy !== 0)
  assert.ok(aside.length > 0 && aside.length < crowd.length)
  const [{ dx, dy }] = aside as [typeof moves[number]]
  assert.ok(aside.every(move => move.dx === dx && move.dy === dy) && dx * dy === 0)
  const axis = dx > 0 ? 'gx' : 'gy'
  const line = Math.min(...aside.map(({ from }) => from[axis]))
  assert.ok(moves.every(move => aside.includes(move) || move.from[axis] < line))
  checkStanding(scene)
})

test.concurrent('a part stands where its page places it, and the same page gives the same map', () => {
  const free = rectsOf(sceneOf(shop())).get('api')!.w
  const surfaces = { support: 'shop', tickets: 'support', reviews: 'api', opinions: 'api', replies: 'opinions', agent: 'island:actors' }
  const places = { support: [free + 30, 4], tickets: [9, 6], reviews: [free - 30, 5], opinions: [free - 17, 7], replies: [4, 5], agent: [2, 20] } as const
  const plan = draftOf([
    planned('support', 'container', 'shop'), planned('tickets', 'component', 'support'),
    planned('reviews', 'component', 'api'), planned('opinions', 'group', 'api'), planned('replies', 'component', 'api', { group: 'opinions' }),
    planned('agent', 'actor'),
  ], [['agent', 'tickets'], ['reviews', 'replies']], { places: { ...places } as unknown as ArchitectureDraft['places'] })
  const scene = sceneOf(shop(), plan)
  const now = rectsOf(scene)
  for (const [id, surface] of Object.entries(surfaces)) {
    const corner = now.get(surface)!
    const { gx, gy } = now.get(id)!
    assert.deepEqual([gx - corner.gx, gy - corner.gy], places[id as keyof typeof places], id)
  }
  assert.ok(inside(now.get('replies')!, now.get('opinions')!))
  checkStanding(scene)
  assert.deepEqual(sceneOf(shop(), plan), scene)
})

/** Draws on a map: puts a part down at a place it wishes for, and answers with the draft as its page would store it. */
function putDown(world: AnnotatedArchitectureModel, plan: ArchitectureDraft, part: PlannedPart, wish: [number, number]): ArchitectureDraft {
  const draft = { ...plan, parts: [...plan.parts, part], places: { ...plan.places, [part.id]: wish } }
  return { ...draft, places: settledPlaces(withPlannedParts({ ...world, drafts: [draft] }), draft.id, part.id) }
}

test.concurrent('what a person placed stays there while the map around it makes room for more', () => {
  const world = shop()
  // Each new part begins on top of one that stands there already, so every step opens another line.
  const steps: [PlannedPart, [number, number]][] = [
    [planned('support', 'container', 'shop'), [7, 1]],
    [planned('returns', 'container', 'shop'), [3, 3]],
    [planned('tickets', 'component', 'support'), [4, 5]],
    [planned('letters', 'component', 'support'), [4, 6]],
    [planned('reminders', 'component', 'worker'), [4, 4]],
    [planned('bank', 'system'), [6, 6]],
  ]
  let plan = draftOf([], [['reminders', 'mailer'], ['tickets', 'reminders']])
  for (const [part, wish] of steps) {
    plan = putDown(world, plan, part, wish)
    checkStanding(sceneOf(world, plan))
    // The page was stored and read again, and the map did not move by a cell.
    assert.deepEqual(settledPlaces(withPlannedParts({ ...world, drafts: [plan] }), plan.id), plan.places)
  }
})

test.concurrent('the parts that people placed stand in the same places in whichever order the pages of their drafts come', () => {
  // The shop is in the way of both: the bank stands on its corner, and the agent widens the island of all people up to it.
  const staff = draftOf([planned('agent', 'actor')], [], { id: 'staff', places: { agent: [19, 2] } })
  const money = draftOf([planned('bank', 'system')], [], { id: 'money', places: { bank: [24, 2] } })
  assert.deepEqual(rectsOf(sceneOf(shop(), money, staff)), rectsOf(sceneOf(shop(), staff, money)))
})

test.concurrent('a component in another draft leaves its container at the saved place in either page order', () => {
  const built = draftOf([{ state: 'built', id: 'api' }, { state: 'built', id: 'orders' }], [], {
    id: 'built', places: { api: [118, 18] },
  })
  const pricing = draftOf([planned('pricing', 'component', 'api')], [], { id: 'pricing' })
  for (const drafts of [[pricing, built], [built, pricing]]) {
    const scene = sceneOf(shop(), ...drafts)
    const rects = rectsOf(scene)
    const corner = rects.get('shop')!
    const api = rects.get('api')!
    assert.deepEqual([api.gx - corner.gx, api.gy - corner.gy], [118, 18])
    assert.ok(inside(rects.get('pricing')!, api))
    checkStanding(scene)
  }
})

test.concurrent('a part without a place makes no placed part move', () => {
  const rows = [0, 1, 2, 3]
  const grid = rows.flatMap(row => rows.map(column => [`part-${row}-${column}`, [4 + 9 * column, 4 + 7 * row]] as const))
  const places = Object.fromEntries([['support', [40, 3]], ...grid]) as ArchitectureDraft['places']
  const parts = [planned('support', 'container', 'shop'), ...grid.map(([id]) => planned(id, 'component', 'support'))]
  // It connects to the four in the middle, so without places Groma would move the others aside for it.
  const middle = ['part-1-1', 'part-1-2', 'part-2-1', 'part-2-2']
  const plan = draftOf([...parts, planned('hub', 'component', 'support')], middle.map(id => ['hub', id]), { places })
  const scene = sceneOf(shop(), plan)
  checkStanding(scene)
  const now = rectsOf(scene)
  const corner = now.get('support')!
  for (const [id, place] of grid) assert.deepEqual([now.get(id)!.gx - corner.gx, now.get(id)!.gy - corner.gy], place, id)
})

test.concurrent('a planned connection between two parts of today moves nothing', () => {
  const now = rectsOf(sceneOf(shop(), draftOf([], [['catalog', 'checkout'], ['mailer', 'catalog']])))
  for (const [id, rect] of rectsOf(sceneOf(shop()))) assert.deepEqual(now.get(id), rect, id)
})

test.concurrent('a draft for an empty project is arranged like every other map', () => {
  const plan = draftOf([
    planned('member', 'actor'), planned('library', 'system'),
    planned('site', 'container', 'library'), planned('search', 'component', 'site'), planned('shelf', 'component', 'site'),
    planned('desk', 'container', 'library'), planned('loans', 'component', 'desk'),
  ], [['member', 'search'], ['search', 'shelf'], ['shelf', 'loans']])
  const world = withPlannedParts({ ...worldOf([]), drafts: [plan] })
  assert.deepEqual(rectsOf(sheetScene(world)), rectsOf(placeWorld(world)))
})

test.concurrent('a part that is built leaves the rest of its plan where it is', () => {
  const names = ['invoices', 'payments', 'reminders', 'refunds']
  const plan = draftOf(
    [planned('billing', 'container', 'shop'), ...names.map(id => planned(id, 'component', 'billing'))],
    [['checkout', 'payments'], ['payments', 'invoices'], ['invoices', 'reminders']],
  )
  const before = rectsOf(sceneOf(shop(), plan))
  const built = worldOf([
    ...shop().elements, part('billing', 'container', 'shop'),
    part('invoices', 'component', 'billing', { code: [{ scanner: 'fixture', file: 'invoices.ts', lines: 40 }] }),
  ], [['customer', 'checkout'], ['checkout', 'orders'], ['orders', 'mailer'], ['invoices', 'orders']])
  const parts = plan.parts.map(item => 'id' in item && ['billing', 'invoices'].includes(item.id) ? { state: 'built' as const, id: item.id } : item)
  const scene = sceneOf(built, { ...plan, parts })
  const after = rectsOf(scene)
  for (const id of names.slice(1)) assert.deepEqual(after.get(id), before.get(id), id)
  checkStanding(scene)
})

test.concurrent('the map marks what each draft plans, changes and takes away', () => {
  const waiting = draftOf([
    planned('reviews', 'component', 'api'),
    { state: 'current', id: 'orders', change: 'Asks for a review' }, { state: 'current', id: 'checkout' }, { state: 'leaving', id: 'worker' },
  ])
  const approved = draftOf([
    planned('clerk', 'actor'), planned('bank', 'system', null, { external: true }),
    planned('billing', 'container', 'shop'), planned('money', 'group', 'billing'), planned('payments', 'component', 'billing', { group: 'money' }),
  ], [], { id: 'billing-plan', approved: true })
  const { islands, slabs, zones, buildings } = sceneOf(shop(), waiting, approved)
  const marks = Object.fromEntries([
    ...islands.map(item => [item.element?.id ?? item.key, item.draftMark]), ...zones.map(item => [item.groupId, item.draftMark]),
    ...[...slabs, ...buildings].map(item => [item.id, item.draftMark]),
  ].filter(([, mark]) => mark !== undefined))
  // What stands on the worker goes with it. All external systems are approved plans, but one person exists already.
  assert.deepEqual(marks, {
    reviews: 'drafted', orders: 'changes', worker: 'goes', mailer: 'goes', catalog: 'goes',
    clerk: 'approved', bank: 'approved', 'island:external': 'approved', billing: 'approved', money: 'approved', payments: 'approved',
  })
})
