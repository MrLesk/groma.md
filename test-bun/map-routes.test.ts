import assert from 'node:assert/strict'
import { test } from 'bun:test'

import type { Point } from '../src/types.ts'
import { mapColors } from '../src/viewers/tui/atoms/colors.ts'
import { holds, type Size } from '../src/viewers/tui/map/bounds.ts'
import { CellGrid } from '../src/viewers/tui/map/drawing/cells.ts'
import { Pen } from '../src/viewers/tui/map/drawing/pen.ts'
import { drawRoutes } from '../src/viewers/tui/map/drawing/routes.ts'
import type { MapLayout } from '../src/viewers/tui/map/layout/layout.ts'
import { mapOf } from '../src/viewers/tui/map/map.ts'
import { DIRECTIONS, directionTo, opposite, stepFrom } from '../src/viewers/tui/map/routes/directions.ts'
import type { Route } from '../src/viewers/tui/map/routes/router.ts'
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

/** What each route stands for. */
const carried = (routes: readonly Route[]): string[] => routes.map(({ relationshipIds }) => relationshipIds.join(' ')).sort()

/** The routes that Components draws while an element is chosen. */
function routesOfChosen(model: TerminalViewModel, room: Size, chosen: string): readonly Route[] {
  const lit = litOf(model, { ...initialState(model, SCREEN), zoom: 'components', currentId: chosen })
  return mapOf(model, 'components', room).routesFor(lit)
}

test.concurrent('two boxes have one route for each direction, with every relationship between what stands on them', () => {
  assert.deepEqual(carried(mapOf(twoSystems(), 'containers', SCREEN).routesFor(undefined)), ['a-uses-b d-uses-b', 'a-uses-c', 'c-uses-d'])
})

test.concurrent('Components draws no route until something is chosen, then those between it and other names', () => {
  const model = twoSystems()
  assert.deepEqual(mapOf(model, 'components', SCREEN).routesFor(undefined), [])
  const chosen = (id: string) => carried(routesOfChosen(model, SCREEN, `observed:${id}`))
  assert.deepEqual(chosen('a'), ['a-uses-b', 'a-uses-c', 'a-uses-d'])
  // The routes of a container start and end at its own edge, not at each name in it.
  assert.deepEqual(chosen('left'), ['a-uses-b d-uses-b', 'a-uses-c', 'c-uses-d'])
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

/** The characters that draw a line. The place of each is the sum of its ways out: 1 up, 2 right, 4 down, 8 left. */
const LINES = ' ╵╶╰╷│╭├╴╯─┴╮┤┬┼'
/** They point up, right, down and left. */
const ARROWHEADS = '▲▶▼◀'

const nameOf = ({ x, y }: Point): string => `${x},${y}`

/** What the drawn lines say to a person who follows them from a place, along every branch, to each arrowhead. */
function readLines(routes: readonly Route[], layout: MapLayout): Set<string> {
  const grid = new CellGrid(layout, mapColors())
  drawRoutes(routes, new Set(), new Pen(grid, { x: 0, y: 0 }))
  const touched = new Map(routes.map(({ arrives, target }) => [nameOf(arrives), target.key]))
  const said = new Set<string>()
  const follow = (source: string, first: Point, heading: number): void => {
    const passed = new Set<string>()
    const waiting = [{ at: first, heading }]
    while (waiting.length > 0) {
      const step = waiting.pop()!
      const name = `${nameOf(step.at)} ${step.heading}`
      const character = grid.at(step.at)?.character ?? ' '
      if (character === ' ' || passed.has(name)) continue
      passed.add(name)
      const points = ARROWHEADS.indexOf(character)
      if (points >= 0) said.add(`${source} > ${touched.get(nameOf(stepFrom(step.at, points)))}`)
      else waiting.push(...waysOn(character, step.heading).map(way => ({ at: stepFrom(step.at, way), heading: way })))
    }
  }
  for (const { source, cells, leaves } of routes) follow(source.key, cells[0]!, opposite(directionTo(cells[0]!, leaves)))
  return said
}

/** Where a line goes on from a cell. A line that is not open to where it comes from passes under another one, so it goes straight on. */
function waysOn(character: string, heading: number): number[] {
  const isOpen = (way: number): boolean => (LINES.indexOf(character) & 1 << way) !== 0
  const back = opposite(heading)
  return isOpen(back) ? DIRECTIONS.filter(way => way !== back && isOpen(way)) : [heading]
}

function assertRoutes(routes: readonly Route[], relationshipIds: Iterable<string>, layout: MapLayout, where: string): void {
  const drawn = new Set(routes.flatMap(route => route.relationshipIds))
  assert.deepEqual([...relationshipIds].filter(id => !drawn.has(id)), [], `some have no route ${where}`)
  for (const route of routes) assertRunsFreely(route, layout, `${where} ${route.source.key} > ${route.target.key}`)
  assert.deepEqual([...readLines(routes, layout)].sort(), routes.map(({ source, target }) => `${source.key} > ${target.key}`).sort(), where)
}

/** The relationships that a zoom can draw: not those between two things in one box. */
function drawable(model: TerminalViewModel, { places }: MapLayout): string[] {
  const boxOf = (id: string): string | undefined => places.get(id)?.key
  return model.relationships.filter(({ source, target }) => boxOf(source) !== boxOf(target)).map(({ id }) => id)
}

const WIDE = { width: 200, height: 52 }

test.concurrent('at every zoom, whoever follows the lines reads the relationships that exist and no others', async () => {
  // The small windows are filled to their edges.
  const drawings: { root: string; windows: Size[]; zooms: Zoom[] }[] = [
    { root: openclawFixtureRoot, windows: [WIDE, SCREEN, { width: 80, height: 20 }], zooms: ZOOMS.filter(zoom => zoom !== 'components') },
    { root: largeWorldFixtureRoot, windows: [WIDE], zooms: ['containers', 'close-up'] },
  ]
  for (const { root, windows, zooms } of drawings) {
    const model = await terminalModel(root)
    for (const zoom of zooms) for (const window of windows) {
      const map = mapOf(model, zoom, window)
      assertRoutes(map.routesFor(undefined), drawable(model, map.layout), map.layout, `at ${zoom} in ${window.width}x${window.height}:`)
    }
  }
})

test.concurrent('at Components, whoever follows the lines of a chosen element reads its relationships and no others', async () => {
  const model = await terminalModel(openclawFixtureRoot)
  for (const window of [WIDE, { width: 80, height: 20 }]) {
    const { layout } = mapOf(model, 'components', window)
    for (const { representationId, title } of model.elements) {
      const lit = litOf(model, { ...initialState(model, SCREEN), zoom: 'components', currentId: representationId })!
      const routes = routesOfChosen(model, window, representationId)
      assertRoutes(routes, lit.relationshipIds, layout, `for ${title} in ${window.width}x${window.height}:`)
    }
  }
})
