import assert from 'node:assert/strict'
import { test } from 'bun:test'

import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { clickTreeRow, detailsCommands, initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { litOf } from '../src/viewers/tui/navigation-lit.ts'
import { SCREEN, box, relationshipPairsFixtureRoot, terminalModel, uses, worldOf } from './helpers.ts'

const CELL = { x: 0, y: 0, width: 1, height: 1 }

function linkedWorld(): TerminalViewModel {
  return worldOf([
    box('sys', 'system', CELL, { children: ['observed:store'] }),
    box('store', 'container', CELL, { parent: 'observed:sys', children: ['observed:a', 'observed:b', 'observed:c'] }),
    ...['a', 'b', 'c'].map(id => box(id, 'component', CELL, { parent: 'observed:store' })),
  ], [uses('a-reads-b', 'a', 'b'), uses('a-reads-c', 'a', 'c')])
}

/** The lit relationships, by their two ends. */
function litEnds(model: TerminalViewModel, state: ViewerState): string[] {
  const ids = litOf(model, state)!.relationshipIds
  return model.relationships.filter(({ id }) => ids.has(id)).map(({ source, target }) => `${source}>${target}`.replaceAll('observed:', '')).sort()
}

test.concurrent('browsing the relationships lights none of them, Enter lights only that one until another element is chosen, and Enter again follows it', () => {
  const model = linkedWorld()
  let state: ViewerState = { ...initialState(model, SCREEN), zoom: 'components', currentId: 'observed:a', focus: 'details' }
  state = reduceViewer(model, state, 'down')
  assert.equal(state.actionCursor, 'a-reads-b')
  assert.deepEqual(litEnds(model, state), ['a>b', 'a>c'])
  state = reduceViewer(model, state, 'enter')
  assert.deepEqual(litEnds(model, state), ['a>b'])
  const other = clickTreeRow(model, state, 'observed:c')
  assert.deepEqual(litEnds(model, clickTreeRow(model, other, 'observed:a')), ['a>b', 'a>c'])
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.currentId, 'observed:b')
})

test.concurrent('a combined relationship pair is one details command and lights every relationship it summarizes', async () => {
  const model = await terminalModel(relationshipPairsFixtureRoot)
  let state: ViewerState = { ...initialState(model, SCREEN), currentId: 'site', focus: 'details' }
  assert.equal(detailsCommands(model, state).length, 2)
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'enter')
  assert.deepEqual(litEnds(model, state), ['speakers>people', 'talks>people', 'talks>sessions'])
})

test.concurrent('a lit pair stays the same pair when the map zooms out to its system, and the details open on it', async () => {
  const model = await terminalModel(relationshipPairsFixtureRoot)
  const talksToSessions = model.relationships.find(({ source, target }) => source === 'talks' && target === 'sessions')!.id
  let state: ViewerState = { ...initialState(model, SCREEN), zoom: 'components', currentId: 'talks', focus: 'details', actionCursor: talksToSessions }
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.activeActionId, talksToSessions)
  state = reduceViewer(model, { ...state, focus: 'architecture' }, 'system')
  assert.equal(state.currentId, 'site')
  state = reduceViewer(model, state, 'toggle-details')
  const [sitePair] = detailsCommands(model, state)
  assert.notEqual(sitePair!.id, talksToSessions)
  assert.deepEqual([state.focus, state.actionCursor], ['details', sitePair!.id])
  assert.equal(reduceViewer(model, state, 'toggle-selection').activeActionId, undefined)
  assert.equal(reduceViewer(model, state, 'enter').currentId, 'backend')
})
