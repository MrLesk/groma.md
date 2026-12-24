import assert from 'node:assert/strict'
import { test } from 'bun:test'

import type { Point } from '../src/types.ts'
import { layoutOf, type MapLayout } from '../src/viewers/tui/map/layout/layout.ts'
import { mapOf } from '../src/viewers/tui/map/map.ts'
import { routeWires, type Route } from '../src/viewers/tui/map/routes/router.ts'
import { related, wiresOf } from '../src/viewers/tui/map/routes/wires.ts'
import { holds, type Size } from '../src/viewers/tui/map/bounds.ts'
import { ZOOMS, type Zoom } from '../src/viewers/tui/map/zoom.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { initialState } from '../src/viewers/tui/navigation.ts'
import { litOf } from '../src/viewers/tui/navigation-lit.ts'
import { SCREEN, box, largeWorldFixtureRoot, openclawFixtureRoot, terminalModel, uses, worldOf } from './helpers.ts'

const CELL = { x: 0, y: 0, width: 1, height: 1 }

/** Two containers of one system that use each other, and one of another system. */
function twoSystems() {
  return worldOf([
    box('system', 'system', CELL, { children: ['observed:left', 'observed:other'] }),
    box('left', 'container', CELL, { parent: 'observed:system', children: ['observed:a', 'observed:d'] }),
    box('other', 'container', CELL, { parent: 'observed:system', children: ['observed:c'] }),
    box('far', 'system', CELL, { children: ['observed:right'] }),
    box('right', 'container', CELL, { parent: 'observed:far', children: ['observed:b'] }),
    box('a', 'component', CELL, { parent: 'observed:left' }),
    box('d', 'component', CELL, { parent: 'observed:left' }),
    box('b', 'component', CELL, { parent: 'observed:right' }),
    box('c', 'component', CELL, { parent: 'observed:other' }),
  ], [uses('a-uses-b', 'a', 'b'), uses('d-uses-b', 'd', 'b'), uses('a-uses-c', 'a', 'c'), uses('c-uses-d', 'c', 'd'), uses('a-uses-d', 'a', 'd')])
}

const ends = (routes: readonly Route[]): string[] =>
  routes.map(({ source, target }) => `${source.key} ${target.key}`.replaceAll('observed:', '')).sort()

test.concurrent('one route between two boxes carries every relationship between what stands on them', () => {
  const routes = mapOf(twoSystems(), 'containers', SCREEN).routesFor(undefined)
  assert.deepEqual(ends(routes), ['left other', 'left right'])
  const [toOther, toRight] = ['other', 'right'].map(id => routes.find(({ target }) => target.key === `observed:${id}`)!)
  assert.deepEqual([toOther!.relationshipIds, toOther!.returnIds], [['a-uses-c'], ['c-uses-d']])
  assert.deepEqual([toRight!.relationshipIds, toRight!.returnIds], [['a-uses-b', 'd-uses-b'], []])
})

test.concurrent('at Components the routes join whole lists until an element is chosen, then its own names', () => {
  const model = twoSystems()
  const map = mapOf(model, 'components', SCREEN)
  assert.deepEqual(ends(map.routesFor(undefined)), ['left other', 'left right'])
  const lit = litOf(model, { ...initialState(model, SCREEN), zoom: 'components', currentId: 'observed:a' })
  // The two names of one list have a route too, which goes around the list.
  assert.deepEqual(ends(map.routesFor(lit)), ['a b', 'a c', 'a d'])
})

/** From cell to cell over free ground of the map, from one of its ends to the other. */
function assertRunsFreely(route: Route, layout: MapLayout, where: string): void {
  const way = [route.leaves, ...route.cells, route.arrives]
  assert.ok(holds(route.source.bounds, route.leaves) && holds(route.target.bounds, route.arrives), `misses its ends ${where}`)
  for (const [index, { x, y }] of way.slice(1).entries()) {
    assert.equal(Math.abs(x - way[index]!.x) + Math.abs(y - way[index]!.y), 1, `jumps ${where}`)
  }
  const closed = layout.boxes.filter(({ look }) => look === 'card' || look === 'list')
  for (const cell of route.cells) {
    assert.ok(holds({ x: 0, y: 0, width: layout.width, height: layout.height }, cell), `leaves the map ${where}`)
    assert.equal(closed.find(({ bounds }) => holds(bounds, cell))?.title, undefined, `runs over a box ${where}`)
  }
}

/** The cells on which a route runs straight on from left to right or back, and those on which it runs up or down. A turn is on both. */
function courseOf({ cells, leaves, arrives }: Route): { across: Set<string>; down: Set<string> } {
  const across = new Set<string>()
  const down = new Set<string>()
  for (const [index, { x, y }] of cells.entries()) {
    for (const beside of [cells[index - 1] ?? leaves, cells[index + 1] ?? arrives]) (beside.y === y ? across : down).add(`${x},${y}`)
  }
  return { across, down }
}

/** Two routes with no end in common may cross at a right angle, but never share a stretch or a turn. */
function assertApart(routes: readonly Route[], where: string): void {
  const courses = routes.map(route => ({ route, ...courseOf(route) }))
  for (const [index, a] of courses.entries()) {
    for (const b of courses.slice(index + 1).filter(({ route }) => !related(route, a.route))) {
      const shared = [...a.across].some(cell => b.across.has(cell)) || [...a.down].some(cell => b.down.has(cell))
      assert.ok(!shared, `shares a line with ${b.route.source.key} -> ${b.route.target.key} ${where} ${a.route.source.key} -> ${a.route.target.key}`)
    }
  }
}

/** Another route over the cell where one starts or arrives would seem to start or arrive there too. */
function assertEndsFree(routes: readonly Route[], where: string): void {
  const passing = (cell: Point) => routes.filter(({ cells }) => cells.some(({ x, y }) => x === cell.x && y === cell.y))
  for (const { source, target, cells } of routes) {
    const route = `${source.key} -> ${target.key} ${where}`
    assert.deepEqual(passing(cells[0]!).filter(other => other.source.key !== source.key), [], `the start is hidden ${route}`)
    assert.deepEqual(passing(cells.at(-1)!).filter(other => other.target.key !== target.key), [], `the arrowhead is hidden ${route}`)
  }
}

function assertRoutes(model: TerminalViewModel, zoom: Zoom, window: Size): void {
  const layout = layoutOf(model, zoom, window)
  const where = `at ${zoom} in ${window.width}x${window.height}:`
  const wires = wiresOf(model.relationships, layout, false)
  const routes = routeWires(wires, layout)
  assert.equal(routes.length, wires.length, `${where} some have no route`)
  for (const route of routes) assertRunsFreely(route, layout, `${where} ${route.source.key} -> ${route.target.key}`)
  assertApart(routes, where)
  // Only this zoom always has room for it.
  if (zoom === 'close-up') assertEndsFree(routes, where)
}

test.concurrent('at every zoom of real worlds, routes run over free ground from end to end and only meet to cross', async () => {
  const wide = { width: 200, height: 52 }
  // The small windows are filled to their edges.
  const worlds = [
    { root: openclawFixtureRoot, windows: [wide, SCREEN, { width: 80, height: 20 }] },
    { root: largeWorldFixtureRoot, windows: [wide] },
  ]
  for (const { root, windows } of worlds) {
    const model = await terminalModel(root)
    for (const zoom of ZOOMS) for (const window of windows) assertRoutes(model, zoom, window)
  }
})
