import assert from 'node:assert/strict'
import { test } from 'bun:test'

import type { CellRect } from '../src/sheet/types.ts'
import type { Bounds } from '../src/types.ts'
import { textWidth } from '../src/viewers/tui/atoms/text.ts'
import { layoutOf, type MapBox, type MapLayout } from '../src/viewers/tui/map/layout/layout.ts'
import { ZOOMS, type Zoom } from '../src/viewers/tui/map/zoom.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { box, largeWorldFixtureRoot, navigationWorld, openclawFixtureRoot, terminalModel, worldOf } from './helpers.ts'

const CELL = { x: 0, y: 0, width: 1, height: 1 }
const WINDOWS = [{ width: 200, height: 52 }, { width: 120, height: 32 }, { width: 80, height: 20 }]

/** One container with two groups, one without any, a person and an external system. */
function groupedWorld() {
  return worldOf([
    box('person', 'actor', CELL),
    box('product', 'system', CELL, { children: ['observed:service', 'observed:store'] }),
    box('service', 'container', CELL, { parent: 'observed:product', children: ['observed:read', 'observed:write'] }),
    box('store', 'container', CELL, { parent: 'observed:product', children: ['observed:rows'] }),
    box('read', 'component', CELL, { parent: 'observed:service', group: 'Queries' }),
    box('write', 'component', CELL, { parent: 'observed:service', group: 'Commands' }),
    box('rows', 'component', CELL, { parent: 'observed:store' }),
    box('vendor', 'system', CELL, { external: true }),
  ])
}

/** A list whose two long names stand above each other in three columns and side by side in two, next to a higher list. */
function longNamesWorld() {
  const list = (container: string, titles: readonly string[]) => {
    const components = titles.map((title, index) => box(`${container}-${index}`, 'component', CELL, { parent: `observed:${container}`, title }))
    return [box(container, 'container', CELL, { parent: 'observed:system', children: components.map(({ representationId }) => representationId) }), ...components]
  }
  const long = 'a component with a long name'
  return worldOf([
    box('system', 'system', CELL, { children: ['observed:mixed', 'observed:short'] }),
    ...list('mixed', ['first', 'second', long, long, 'third', 'fourth']),
    ...list('short', Array.from({ length: 8 }, () => 'brief')),
  ])
}

interface SetOut {
  layout: MapLayout
  /** Where the boxes stand on the web map, by their keys. */
  webRects: ReadonlyMap<string, CellRect>
  where: string
}

/** Every zoom of a model in every window. */
function setOut(model: TerminalViewModel): SetOut[] {
  const { islands, slabs, zones, buildings } = model.sheet
  const webRects = new Map([
    ...[...islands, ...zones].map(({ key, rect }) => [key, rect] as const),
    ...[...slabs, ...buildings].map(({ representationId, rect }) => [representationId, rect] as const),
  ])
  return ZOOMS.flatMap(zoom => WINDOWS.map(window => ({
    layout: layoutOf(model, zoom, window), webRects, where: `at ${zoom} in ${window.width}x${window.height}`,
  })))
}

async function setOutProjects(roots: readonly string[]): Promise<SetOut[]> {
  const models = await Promise.all(roots.map(root => terminalModel(root)))
  return models.flatMap(model => setOut(model))
}

// The tests only read them, so they are made once.
const realMaps = setOutProjects([openclawFixtureRoot, largeWorldFixtureRoot])

function encloses(outer: Bounds, inner: Bounds): boolean {
  return inner.x >= outer.x && inner.y >= outer.y
    && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height
}

function overlap(a: Bounds, b: Bounds): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

function assertStandsApart({ layout, where }: SetOut): void {
  const everything = [...layout.boxes, ...layout.names]
  const map = { x: 0, y: 0, width: layout.width, height: layout.height }
  for (const [holder, held] of Map.groupBy(everything, ({ parent }) => parent)) {
    const surface = holder === undefined ? map : layout.boxes.find(({ key }) => key === holder)!.bounds
    for (const [index, item] of held.entries()) {
      assert.ok(encloses(surface, item.bounds), `${item.title} leaves what holds it ${where}`)
      const other = held.slice(index + 1).find(({ bounds }) => overlap(bounds, item.bounds))
      assert.equal(other?.title, undefined, `overlaps ${item.title} ${where}`)
    }
  }
}

function assertHoldsItsText({ title, text, bounds, look }: MapBox, where: string): void {
  const widest = Math.max(textWidth(title), ...text.map(textWidth))
  assert.ok(widest < bounds.width, `${title} is wider than its box ${where}`)
  if (look === 'card') assert.ok(text.length < bounds.height, `${title} is higher than its box ${where}`)
}

/** Side by side in one row of the web map, the first one left of the second. */
function isLeftOnWeb(a: CellRect, b: CellRect): boolean {
  return a.gx + a.w <= b.gx && a.gy < b.gy + b.d && b.gy < a.gy + a.d
}

function isAboveOnWeb(a: CellRect, b: CellRect): boolean {
  return a.gy + a.d <= b.gy && a.gx < b.gx + b.w && b.gx < a.gx + a.w
}

/** Two boxes in one row of the web map may come to stand above each other, but the right one never on the left. The same goes for a column. */
function assertKeepSides({ layout, webRects, where }: SetOut): void {
  for (const a of layout.boxes) {
    const webA = webRects.get(a.key)!
    for (const b of layout.boxes) {
      if (b === a || b.parent !== a.parent) continue
      const webB = webRects.get(b.key)!
      const swapsAcross = isLeftOnWeb(webA, webB) && b.bounds.x + b.bounds.width <= a.bounds.x
      const swapsDown = isAboveOnWeb(webA, webB) && b.bounds.y + b.bounds.height <= a.bounds.y
      if (swapsAcross || swapsDown) assert.fail(`${a.title} and ${b.title} swap sides ${where}`)
    }
  }
}

test.concurrent('every zoom draws one more C4 level, and the close-up draws the components as boxes', () => {
  const model = groupedWorld()
  const drawn = (places: MapLayout['boxes'] | MapLayout['names']): string[] => places.flatMap(({ elementId }) => elementId?.replace('observed:', '') ?? []).sort()
  const at = (zoom: Zoom) => {
    const { boxes, names } = layoutOf(model, zoom, WINDOWS[0]!)
    return { boxes: drawn(boxes), names: drawn(names) }
  }
  assert.deepEqual(at('system'), { boxes: ['person', 'product', 'vendor'], names: [] })
  assert.deepEqual(at('containers'), { boxes: ['person', 'product', 'service', 'store', 'vendor'], names: [] })
  assert.deepEqual(at('components'), { boxes: ['product', 'service', 'store'], names: ['person', 'read', 'rows', 'vendor', 'write'] })
  assert.deepEqual(at('close-up'), { boxes: ['person', 'product', 'read', 'rows', 'service', 'store', 'vendor', 'write'], names: [] })
})

test.concurrent('a component stands in its group, and the group in its container', () => {
  const model = groupedWorld()
  for (const zoom of ['components', 'close-up'] as const) {
    const { boxes, places } = layoutOf(model, zoom, WINDOWS[0]!)
    const read = places.get('observed:read')!
    const group = boxes.find(({ key }) => key === read.parent)!
    assert.deepEqual([group.kind, group.title, group.parent], ['group', 'Queries', 'observed:service'], zoom)
  }
})

test.concurrent('at every zoom, boxes and names stand apart on what holds them and have room for their text', async () => {
  for (const map of [...setOut(longNamesWorld()), ...await realMaps]) {
    assertStandsApart(map)
    for (const item of map.layout.boxes) assertHoldsItsText(item, map.where)
    for (const { title, bounds } of map.layout.names) assert.ok(textWidth(title) < bounds.width, `${title} is wider than its line ${map.where}`)
  }
})

test.concurrent('no zoom lets neighbours of the web map swap sides', async () => {
  for (const map of [...setOut(navigationWorld()), ...await realMaps]) assertKeepSides(map)
})

test.concurrent('setting the map out leaves the shared sheet as it is', () => {
  const model = groupedWorld()
  const sheet = structuredClone(model.sheet)
  setOut(model)
  assert.deepEqual(model.sheet, sheet)
})
