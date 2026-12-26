import assert from 'node:assert/strict'
import { test } from 'bun:test'

import { detailsCommands, initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { litOf } from '../src/viewers/tui/navigation-lit.ts'
import { createMapSearch, reduceSearch } from '../src/viewers/tui/navigation-search.ts'
import { selectedWorkId } from '../src/viewers/tui/work/model.ts'
import { taskRecordView } from '../src/viewers/tui/panes/details.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { detailsContentWidth } from '../src/viewers/tui/layout.ts'
import { viewerTheme } from '../src/viewers/tui/atoms/theme.ts'
import { SCREEN, box, navigationWorld, terminalModel, uses, viewerFixtureRoot, worldOf } from './helpers.ts'

function actionWorld() {
  return worldOf([
    box('buyer', 'actor', { x: 0, y: 0, width: 1, height: 1 }),
    box('product', 'system', { x: 0, y: 0, width: 1, height: 1 }, {
      children: ['observed:api', 'observed:web', 'observed:jobs'],
    }),
    ...['api', 'web', 'jobs'].map(id => box(
      id,
      'container',
      { x: 0, y: 0, width: 1, height: 1 },
      { parent: 'observed:product' },
    )),
  ], [
    uses('buyer-api', 'buyer', 'api'),
    uses('buyer-web', 'buyer', 'web'),
    uses('api-web', 'api', 'web'),
    uses('api-jobs', 'api', 'jobs'),
  ])
}

test.concurrent('search follows matches live, zooming closer only to draw them, and without a match or when cancelled the prior view is back', async () => {
  const model = await terminalModel(viewerFixtureRoot)
  const search = createMapSearch(model)
  const before: ViewerState = { ...initialState(model, SCREEN), zoom: 'system' }
  let state = reduceSearch(model, search, before, { type: 'open' })
  for (const char of 'view') state = reduceSearch(model, search, state, { type: 'char', char })
  const matches = state.search?.matches ?? []
  assert.deepEqual(
    matches.map(match => match.representationId).sort(),
    ['order-page', 'order-viewer', 'stock-page', 'stock-viewer'],
  )

  assert.equal(state.currentId, matches[0]!.representationId)
  assert.equal(state.zoom, 'containers')
  assert.equal(reduceSearch(model, search, { ...state, zoom: 'close-up' }, { type: 'next' }).zoom, 'close-up')
  state = reduceSearch(model, search, state, { type: 'next' })
  assert.equal(state.currentId, matches[1]!.representationId)

  const cancelled = reduceSearch(model, search, state, { type: 'cancel' })
  assert.equal(cancelled.search, undefined)
  assert.deepEqual([cancelled.currentId, cancelled.zoom], [before.currentId, 'system'])

  const typo = [...'zzz']
  const lost = typo.reduce((current, char) => reduceSearch(model, search, current, { type: 'char', char }), state)
  assert.deepEqual([lost.search?.matches, lost.currentId, lost.zoom], [[], before.currentId, 'system'])
  assert.deepEqual(reduceSearch(model, search, lost, { type: 'accept' }), lost)
  const found = typo.reduce(current => reduceSearch(model, search, current, { type: 'delete' }), lost)
  assert.deepEqual([found.currentId, found.zoom], [matches[0]!.representationId, 'containers'])
})

test.concurrent('search finds a group by its title, and the group lights the relationships that leave it', () => {
  const cell = { x: 0, y: 0, width: 1, height: 1 }
  const model = worldOf([
    box('shop', 'system', cell, { children: ['observed:api'] }),
    box('api', 'container', cell, { parent: 'observed:shop', children: ['observed:basket', 'observed:order', 'observed:log'] }),
    box('basket', 'component', cell, { parent: 'observed:api', group: 'Checkout' }),
    box('order', 'component', cell, { parent: 'observed:api', group: 'Checkout' }),
    box('log', 'component', cell, { parent: 'observed:api' }),
  ], [uses('basket-order', 'basket', 'order'), uses('order-log', 'order', 'log')])
  const search = createMapSearch(model)
  let state = reduceSearch(model, search, { ...initialState(model, SCREEN), zoom: 'system' }, { type: 'open' })
  for (const char of 'checkout') state = reduceSearch(model, search, state, { type: 'char', char })
  const [group] = model.sheet.zones
  assert.deepEqual([state.currentId, state.zoom], [group!.key, 'components'])
  const lit = litOf(model, state)!
  assert.deepEqual([[...lit.relationshipIds], [...lit.uses], [...lit.usedBy]], [['order-log'], ['observed:log'], []])
})

/** The elements of the chosen task, which light on the map without any relationship. */
function litElements(model: TerminalViewModel, state: ViewerState): string[] {
  const lit = litOf(model, state)
  assert.equal(lit?.relationshipIds.size, 0)
  return [...lit!.involved]
}

test.concurrent('Work focus keeps architecture and flow state while tasks own the side panes', () => {
  const base = actionWorld()
  const model = {
    ...base,
    work: {
      statuses: ['To Do', 'In Progress', 'Done'],
      defaultStatus: 'To Do',
      items: [
        {
          id: 'TASK-1', title: 'First', status: 'In Progress', assignees: [], references: ['api'], modifiedFiles: [],
          acceptanceCriteriaCompleted: 0, acceptanceCriteriaCount: 0, updatedAt: '2026-08-30T12:00:00Z',
        },
        {
          id: 'TASK-2', title: 'Second', status: 'In Progress', assignees: [], references: ['web'], modifiedFiles: [],
          acceptanceCriteriaCompleted: 0, acceptanceCriteriaCount: 0, updatedAt: '2026-08-30T12:00:00Z',
        },
      ],
    },
  }
  const before: ViewerState = {
    ...initialState(model, SCREEN),
    currentId: 'observed:product',
    focus: 'hierarchy',
    panes: { hierarchy: true, details: false },
    detailsScroll: 4,
    activeActionId: 'buyer-api',
    actionCursor: 'buyer-api',
  }

  let state = reduceViewer(model, before, 'toggle-work')
  assert.equal(state.currentId, before.currentId)
  assert.equal(state.focus, 'hierarchy')
  assert.equal(selectedWorkId(state.work), 'TASK-1')
  assert.deepEqual(litElements(model, state), ['observed:api'])

  state = reduceViewer(model, state, 'down')
  assert.equal(selectedWorkId(state.work), 'TASK-2')
  assert.deepEqual(litElements(model, state), ['observed:web'])
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.focus, 'details')

  state = reduceViewer(model, state, 'toggle-work')
  assert.equal(state.work, undefined)
  assert.equal(state.currentId, before.currentId)
  assert.equal(state.focus, 'architecture')
  assert.deepEqual(state.panes, before.panes)
  assert.equal(state.detailsScroll, before.detailsScroll)
  assert.equal(state.actionCursor, before.actionCursor)

  // The list of commits takes the place of the tasks, and leaves the panes as they were before both.
  let history = reduceViewer(model, before, 'toggle-work')
  history = reduceViewer(model, history, 'toggle-history')
  history = reduceViewer(model, history, 'toggle-history')
  assert.deepEqual(history.panes, before.panes)

  // The row under the details cursor stands for both relationships between the buyer and the product.
  assert.deepEqual([...litOf(model, state)!.relationshipIds], ['buyer-api', 'buyer-web'])
})

test.concurrent('component Tasks and global Work open the same record, diff and architecture reference', () => {
  const model = { ...navigationWorld(), work: {
    statuses: ['To Do', 'In Progress', 'Done'], defaultStatus: 'To Do', items: [{
      id: 'TASK-1', title: 'Change a component', status: 'In Progress', assignees: [],
      references: ['pmid'], modifiedFiles: ['src/change.ts'],
      acceptanceCriteriaCompleted: 1, acceptanceCriteriaCount: 2, updatedAt: '2026-09-04T12:00:00Z',
    }],
  } }
  const before: ViewerState = { ...initialState(model, SCREEN), currentId: 'observed:pmid', zoom: 'components', focus: 'details' }
  let component = reduceViewer(model, before, 'tab')
  component = reduceViewer(model, component, 'tab')
  assert.equal(component.detailsTab, 'tasks')
  component = reduceViewer(model, component, 'down')
  component = reduceViewer(model, component, 'down')
  component = reduceViewer(model, component, 'enter')
  const global = reduceViewer(model, reduceViewer(model, initialState(model, SCREEN), 'toggle-work'), 'enter')
  assert.deepEqual(component.taskRecord, global.taskRecord)
  assert.equal(selectedWorkId(component.work), selectedWorkId(global.work))
  assert.equal(component.currentId, before.currentId)
  component = { ...component, taskRecord: { id: 'TASK-1', row: 0, details: { id: 'TASK-1', description: '', acceptanceCriteria: [], definitionOfDone: [], implementationPlan: '', implementationNotes: '', comments: [] } } }
  const rows = taskRecordView(viewerTheme(), model.work.items[0]!, component.taskRecord!.details, detailsContentWidth(component), undefined)
  const readTo = (id: string) => {
    const row = rows.links.findIndex(link => link && ('file' in link ? link.file : link.reference) === id)
    assert.ok(row >= 0)
    while (component.taskRecord!.row < row) component = reduceViewer(model, component, 'down')
  }
  readTo('src/change.ts')
  component = reduceViewer(model, component, 'enter')
  assert.equal(component.diffView?.file, 'src/change.ts')
  assert.equal(component.taskRecord?.id, 'TASK-1')
  component = reduceViewer(model, component, 'dismiss')
  readTo('pmid')
  component = reduceViewer(model, component, 'enter')
  assert.equal(component.work, undefined)
  assert.equal(component.taskRecord, undefined)
  assert.equal(component.currentId, 'observed:pmid')
  assert.equal(component.zoom, 'components')
})

test.concurrent('folding the Backlog hierarchy leaves map arrows usable', () => {
  const model = actionWorld()
  const before = initialState(model, SCREEN)
  let state = reduceViewer(model, before, 'toggle-work')
  state = reduceViewer(model, state, 'toggle-hierarchy')
  assert.equal(state.focus, 'architecture')
  const expected = reduceViewer(model, before, 'down')
  state = reduceViewer(model, state, 'down')
  assert.equal(state.currentId, expected.currentId)
  assert.notEqual(state.currentId, before.currentId)
  assert.deepEqual([state.focus, state.work], ['architecture', undefined])
})

test.concurrent('How navigates declarations while What follows a selected relationship', () => {
  const base = navigationWorld()
  const model = { ...base, relationships: [uses('read', 'ann', 'pleft')] }
  let state: ViewerState = {
    ...initialState(model, SCREEN), currentId: 'observed:pleft', focus: 'details', detailsTab: 'how',
    codeStructure: { elementId: 'observed:pleft', files: [{ file: 'src/part.ts', declarations: [
      { kind: 'function', name: 'run', line: 8, visibility: 'public', entry: true },
      { kind: 'function', name: 'save', line: 18, visibility: 'public', entry: false },
    ] }] },
  }
  assert.deepEqual(detailsCommands(model, state), [])
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.sourceView?.line, 18)
  state = reduceViewer(model, state, 'dismiss')
  state = reduceViewer(model, state, 'up')
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.sourceView?.line, 8)
  state = reduceViewer(model, state, 'dismiss')
  state = { ...state, focus: 'details', detailsTab: 'what', actionCursor: undefined }
  assert.deepEqual(detailsCommands(model, state).map(item => item.id), ['read'])
  state = reduceViewer(model, state, 'down')
  assert.equal(state.activeActionId, undefined)
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.activeActionId, 'read')
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.activeActionId, 'read')
  assert.equal(state.currentId, 'observed:ann')
})

test.concurrent('a newly opened element starts on its first details tab while a key that keeps the selection keeps the tab', () => {
  const model = navigationWorld()
  const onHow: ViewerState = { ...initialState(model, SCREEN), zoom: 'close-up', currentId: 'observed:pleft', detailsTab: 'how' }
  const neighbour = reduceViewer(model, onHow, 'right')
  assert.equal(neighbour.currentId, 'observed:pmid')
  assert.equal(neighbour.detailsTab, 'what')
  const stayed = reduceViewer(model, onHow, 'up')
  assert.equal(stayed.currentId, 'observed:pleft')
  assert.equal(stayed.detailsTab, 'how')
})
