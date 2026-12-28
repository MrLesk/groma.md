import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'bun:test'

import type { Point } from '../src/types.ts'
import { stopInTheMiddle, nextCamera, type MapView } from '../src/viewers/tui/map/camera.ts'
import { nearestInDirection } from '../src/viewers/tui/map/stops.ts'
import { ZOOMS } from '../src/viewers/tui/map/zoom.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { litOf } from '../src/viewers/tui/navigation-lit.ts'
import { clickMap, mapViewOf, shownMap, zoomTo } from '../src/viewers/tui/navigation-map.ts'
import { createMapSearch, reduceSearch } from '../src/viewers/tui/navigation-search.ts'
import { SCREEN, box, largeWorldFixtureRoot, navigationWorld, repositoryRoot, terminalModel, worldOf } from './helpers.ts'

// The tests only read it, so it is composed once.
const largeWorld = terminalModel(largeWorldFixtureRoot)

const CELL = { x: 0, y: 0, width: 1, height: 1 }

const zoomAndChoice = ({ zoom, currentId }: ViewerState) => [zoom, currentId?.replace('observed:', '')]

test.concurrent('the map opens at the closest of the first three zooms that shows all of it, with nothing chosen', async () => {
  const model = await largeWorld
  const opened = [{ width: 300, height: 84 }, { width: 200, height: 56 }, { width: 80, height: 24 }].map(screen => initialState(model, screen))
  assert.deepEqual(opened.map(zoomAndChoice), [['components', undefined], ['containers', undefined], ['system', undefined]])
})

test.concurrent('further out the box around the chosen element stands for it, and closer the element is chosen again', () => {
  const model = navigationWorld()
  const closeUp: ViewerState = { ...initialState(model, SCREEN), zoom: 'close-up', currentId: 'observed:pmid' }
  const components = reduceViewer(model, closeUp, 'out')
  const containers = reduceViewer(model, components, 'out')
  const system = reduceViewer(model, containers, 'out')
  assert.deepEqual([components, containers, system].map(zoomAndChoice), [['components', 'pmid'], ['containers', 'cleft'], ['system', 'alpha']])
  assert.deepEqual(zoomAndChoice(reduceViewer(model, system, 'enter')), ['containers', 'cleft'])
  assert.deepEqual(zoomAndChoice(reduceViewer(model, system, 'close-up')), ['close-up', 'pmid'])
  // Another choice on the way ends that.
  const neighbour = reduceViewer(model, containers, 'right')
  assert.deepEqual(zoomAndChoice(reduceViewer(model, neighbour, 'closer')), ['components', 'cright'])
})

/** One container with a group of two components and one component outside it. */
function groupWorld(): TerminalViewModel {
  return worldOf([
    box('system', 'system', CELL, { children: ['observed:container'] }),
    box('container', 'container', CELL, { parent: 'observed:system', children: ['observed:alone', 'observed:first', 'observed:second'] }),
    box('alone', 'component', CELL, { parent: 'observed:container' }),
    ...['first', 'second'].map(id => box(id, 'component', CELL, { parent: 'observed:container', group: 'pair' })),
  ])
}

test.concurrent('Enter goes into a system, a container and a group to the first thing inside, and opens the details at the end', () => {
  const model = navigationWorld()
  let state: ViewerState = { ...initialState(model, SCREEN), zoom: 'system', currentId: 'observed:alpha' }
  const passed = Array.from({ length: 4 }, () => {
    state = reduceViewer(model, state, 'enter')
    return [...zoomAndChoice(state), state.focus]
  })
  assert.deepEqual(passed, [
    ['containers', 'cleft', 'architecture'], ['components', 'pleft', 'architecture'],
    ['close-up', 'pleft', 'architecture'], ['close-up', 'pleft', 'details'],
  ])
  const grouped = groupWorld()
  const group = grouped.sheet.zones[0]!.key
  for (const zoom of ['components', 'close-up'] as const) {
    assert.deepEqual(zoomAndChoice(reduceViewer(grouped, { ...initialState(grouped, SCREEN), zoom, currentId: group }, 'enter')), [zoom, 'first'])
  }
})

/** Every element that the arrow keys alone can choose from here. */
function chosenByArrows(model: TerminalViewModel, start: ViewerState): Set<string> {
  const states = new Map<string, ViewerState>()
  const waiting = [start]
  while (waiting.length > 0) {
    const state = waiting.pop()!
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const next = reduceViewer(model, state, direction)
      assert.deepEqual([next.zoom, next.focus], [start.zoom, 'architecture'], 'an arrow neither zooms nor leaves the map')
      if (next.currentId === undefined || states.has(next.currentId)) continue
      states.set(next.currentId, next)
      waiting.push(next)
    }
  }
  return new Set(states.keys())
}

test.concurrent('at every zoom the arrow keys reach every name and every closed box', async () => {
  const model = await largeWorld
  for (const zoom of ZOOMS) {
    const start: ViewerState = { ...initialState(model, SCREEN), zoom }
    const { boxes, names } = shownMap(model, start).layout
    const drawn = [...boxes.filter(({ look }) => look === 'card'), ...names].map(({ key }) => key)
    const reached = chosenByArrows(model, start)
    assert.deepEqual(drawn.filter(id => !reached.has(id)), [], zoom)
  }
})

/** Four components in two rows of two on the web map. */
function rowsWorld(): TerminalViewModel {
  const ids = ['a', 'b', 'c', 'd']
  const model = worldOf([
    box('system', 'system', CELL, { children: ['observed:container'] }),
    box('container', 'container', CELL, { parent: 'observed:system', children: ids.map(id => `observed:${id}`) }),
    ...ids.map(id => box(id, 'component', CELL, { parent: 'observed:container' })),
  ])
  const buildings = model.sheet.buildings.map(building => {
    const index = ids.indexOf(building.id)
    return { ...building, rect: { gx: (index % 2) * 10, gy: Math.floor(index / 2) * 8, w: 6, d: 4 } }
  })
  return { ...model, sheet: { ...model.sheet, buildings } }
}

test.concurrent('an arrow chooses only what lies that way, and at the edge the choice stays', () => {
  const model = rowsWorld()
  const from = (id: string, direction: 'up' | 'down' | 'left' | 'right') => {
    const state: ViewerState = { ...initialState(model, SCREEN), zoom: 'close-up', currentId: `observed:${id}` }
    return reduceViewer(model, state, direction).currentId?.replace('observed:', '')
  }
  assert.deepEqual([from('a', 'right'), from('a', 'down'), from('b', 'down'), from('d', 'left'), from('c', 'up'), from('d', 'up')], ['b', 'c', 'd', 'c', 'a', 'b'])
  assert.deepEqual([from('b', 'right'), from('a', 'up')], ['b', 'a'])
})

test.concurrent('the arrows go from system to system, and a system with nothing in it is a stop of its own', () => {
  const model = navigationWorld()
  let state: ViewerState = { ...initialState(model, { width: 200, height: 60 }), zoom: 'containers', currentId: 'observed:cleft' }
  assert.deepEqual(zoomAndChoice(reduceViewer(model, state, 'left')), ['containers', 'ann'])
  const passed = ['right', 'right', 'right'].map(() => {
    state = reduceViewer(model, state, 'right')
    return state.currentId
  })
  assert.deepEqual(passed, ['observed:cright', 'observed:empty', 'observed:cfar'])
})

test.concurrent('a box beside the chosen one wins over a straighter one much further away', () => {
  const [a, b, c] = [{ x: 0, y: 0, width: 10, height: 8 }, { x: 11, y: 7, width: 10, height: 12 }, { x: 30, y: 0, width: 10, height: 8 }]
  const places = new Map([['a', a], ['b', b], ['c', c]])
  assert.equal(nearestInDirection(places, a, 'right'), 'b')
  assert.equal(nearestInDirection(places, b, 'left'), 'a')
})

test.concurrent('a click chooses the innermost element or group under it, and nothing on open ground', () => {
  const model = groupWorld()
  const group = model.sheet.zones[0]!.key
  for (const zoom of ['components', 'close-up'] as const) {
    const start: ViewerState = { ...initialState(model, SCREEN), zoom }
    const { places } = shownMap(model, start).layout
    for (const id of ['observed:first', group, 'observed:container', 'observed:system']) {
      const { x, y } = places.get(id)!.bounds
      assert.equal(clickMap(model, start, { x: x + 1, y }).currentId, id, zoom)
    }
    assert.equal(clickMap(model, { ...start, currentId: group }, { x: 0, y: 0 }).currentId, undefined)
  }
})

/** The view after a state, as the viewer shows it, and the state with the camera that it chose. */
function show(model: TerminalViewModel, state: ViewerState, before?: MapView, pointed?: string): { state: ViewerState; view: MapView } {
  const next = mapViewOf(model, state, litOf(model, state))
  const camera = nextCamera(before, next, pointed)
  return { state: { ...state, camera }, view: { ...next, camera } }
}

function cellOnTerminal({ layout, window, camera }: MapView, id: string): Point {
  const { x, y } = layout.places.get(id)!.bounds
  return { x: x - camera.x + window.x, y: y - camera.y + window.y }
}

function isInWindow(view: MapView, id: string): boolean {
  const { x, y } = cellOnTerminal(view, id)
  const { width, height } = view.layout.places.get(id)!.bounds
  const { window } = view
  return x >= window.x && y >= window.y && x + width <= window.x + window.width && y + height <= window.y + window.height
}

function fillsWindow({ layout, window, camera }: MapView): boolean {
  const filled = (from: number, size: number, room: number): boolean => size <= room || (from >= 0 && from + room <= size)
  return filled(camera.x, layout.width, window.width) && filled(camera.y, layout.height, window.height)
}

test.concurrent('the window follows the chosen element at every zoom and never leaves a map larger than it', async () => {
  const model = await largeWorld
  const screen = { width: 100, height: 24 }
  let { state, view } = show(model, initialState(model, screen))
  const walk = ['right', 'right', 'down', 'closer', 'down', 'right', 'right', 'closer', 'right', 'down', 'down', 'closer', 'right', 'right',
    'down', 'down', 'down', 'left', 'left', 'up', 'out', 'left', 'up', 'out', 'out'] as const
  for (const action of walk) {
    ({ state, view } = show(model, reduceViewer(model, state, action), view))
    assert.ok(isInWindow(view, state.currentId!), `${state.currentId} is out of view at ${state.zoom} after ${action}`)
    assert.ok(fillsWindow(view), `the window leaves the map at ${state.zoom} after ${action}`)
  }
})

test.concurrent('the window shows both ends of a step of a flow, and only the second one when they are too far apart', async () => {
  const model = await terminalModel(path.join(repositoryRoot, 'test/fixtures/flows'))
  const endsInWindow = [{ width: 120, height: 36 }, { width: 80, height: 36 }].map(screen => {
    const opened = show(model, { ...initialState(model, screen), zoom: 'close-up', panes: { hierarchy: false, details: true } })
    // The journal stands at the other side of the map, so the start of the flow is out of view.
    const atJournal = show(model, { ...opened.state, currentId: 'journal' }, opened.view)
    const { view } = show(model, reduceViewer(model, { ...atJournal.state, activeActionId: 'process-request' }, 'step-action'), atJournal.view)
    return ['requester', 'entry'].map(id => isInWindow(view, id))
  })
  assert.deepEqual(endsInWindow, [[true, true], [false, true]])
})

test.concurrent('the element under the mouse stays under it while the wheel zooms', async () => {
  const model = await largeWorld
  const before = show(model, { ...initialState(model, SCREEN), zoom: 'components' })
  const pointed = stopInTheMiddle(before.view)!
  const after = show(model, zoomTo(model, before.state, 'close-up'), before.view, pointed)
  assert.deepEqual(cellOnTerminal(after.view, pointed), cellOnTerminal(before.view, pointed))
})

test.concurrent('Escape in a search brings back the zoom and the place of the map from before it', async () => {
  const model = await largeWorld
  const search = createMapSearch(model)
  for (const zoom of ['containers', 'close-up'] as const) {
    let { state, view } = show(model, { ...initialState(model, { width: 100, height: 24 }), zoom });
    ({ state, view } = show(model, reduceViewer(model, state, 'pan-down'), view))
    const { camera } = state
    for (const input of [{ type: 'open' }, { type: 'char', char: 'c' }, { type: 'previous' }] as const) {
      ({ state, view } = show(model, reduceSearch(model, search, state, input), view))
    }
    assert.notDeepEqual(state.camera, camera, `the search moves the map at ${zoom}`);
    ({ state } = show(model, reduceSearch(model, search, state, { type: 'cancel' }), view))
    assert.deepEqual({ zoom: state.zoom, camera: state.camera }, { zoom, camera })
  }
})

test.concurrent('a map smaller than the window stands in its middle whatever is chosen', () => {
  const model = navigationWorld()
  for (const screen of [{ width: 200, height: 60 }, { width: 240, height: 71 }]) {
    let { state, view } = show(model, { ...initialState(model, screen), zoom: 'components' })
    for (const action of ['left', 'right', 'down'] as const) {
      ({ state, view } = show(model, reduceViewer(model, state, action), view))
      const { layout, window, camera } = view
      assert.ok(Math.abs(-camera.x - (window.width - layout.width + camera.x)) <= 1, 'as much ground on the left as on the right')
      assert.ok(Math.abs(-camera.y - (window.height - layout.height + camera.y)) <= 1, 'as much ground above as below')
    }
  }
})
