import assert from 'node:assert/strict'
import { test } from 'bun:test'

import type { WorkSnapshot } from '../src/types.ts'
import { outlineStopKeys } from '../src/viewers/tui/navigation-details.ts'
import { taskRecordView } from '../src/viewers/tui/panes/details.ts'
import { viewerTheme } from '../src/viewers/tui/atoms/theme.ts'
import { detailsContentWidth } from '../src/viewers/tui/layout.ts'

import { initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { navigationWorld } from './helpers.ts'

const emptyRecord = { id: 'TASK-1', description: '', acceptanceCriteria: [], definitionOfDone: [], implementationPlan: '', implementationNotes: '', comments: [] }

function workWithModifiedFile(): WorkSnapshot {
  return {
    statuses: ['To Do', 'In Progress', 'Done'],
    defaultStatus: 'To Do',
    items: [{
      id: 'TASK-1',
      title: 'Change orders',
      status: 'In Progress',
      assignees: [],
      references: ['ann'],
      modifiedFiles: ['src/orders.ts'],
      acceptanceCriteriaCompleted: 0,
      acceptanceCriteriaCount: 1,
      updatedAt: '2026-09-03T12:00:00Z',
    }],
  }
}

test.concurrent('details declarations open source at their exact line and Escape returns', () => {
  const model = navigationWorld()
  let state: ViewerState = {
    ...initialState(model),
    currentId: 'observed:pleft',
    focus: 'details',
    detailsTab: 'how',
    codeStructure: {
      elementId: 'observed:pleft',
      files: [{
        file: 'src/orders.ts',
        declarations: [{
          kind: 'type',
          name: 'OrderBook',
          line: 5,
          visibility: 'public',
          entry: true,
          members: [{ name: 'total', line: 6, visibility: 'public', entry: false }],
        }],
      }],
    },
  }

  const stops = outlineStopKeys(state)
  assert.equal(stops.length, 2)
  state = reduceViewer(model, state, 'down')
  assert.equal(state.actionCursor, stops[0])
  state = reduceViewer(model, state, 'enter')
  assert.deepEqual(state.sourceView, { file: 'src/orders.ts', line: 5, returnScroll: 0 })
  assert.equal(state.detailsScroll, 2)
  state = reduceViewer(model, state, 'dismiss')
  assert.equal(state.sourceView, undefined)
  assert.equal(state.actionCursor, stops[0])
  state = reduceViewer(model, state, 'down')
  for (let step = 0; step < 5; step++) state = reduceViewer(model, state, 'down')
  const before = state
  state = reduceViewer(model, state, 'enter')
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'dismiss')
  assert.equal(state.detailsScroll, before.detailsScroll)
  assert.equal(state.actionCursor, before.actionCursor)
  assert.equal(detailsContentWidth(state), detailsContentWidth(before))
})

test.concurrent('declarations sharing a line are separate cursor stops', () => {
  const model = navigationWorld()
  let state: ViewerState = {
    ...initialState(model),
    currentId: 'observed:pleft',
    focus: 'details',
    detailsTab: 'how',
    codeStructure: {
      elementId: 'observed:pleft',
      files: [{
        file: 'src/reader.ts',
        declarations: [
          { kind: 'type', name: 'Reader', line: 1, visibility: 'public', entry: false, members: [{ name: 'read', line: 1, visibility: 'public', entry: false }] },
          { kind: 'function', name: 'next', line: 2, visibility: 'public', entry: false },
        ],
      }],
    },
  }

  const visited: (string | undefined)[] = []
  for (let step = 0; step < 3; step++) {
    state = reduceViewer(model, state, 'down')
    visited.push(state.actionCursor)
  }
  assert.equal(new Set(visited).size, 3)
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.sourceView?.line, 2)
})

test.concurrent('a task modified file opens its diff and Escape returns to the record', () => {
  const work = workWithModifiedFile()
  const model = { ...navigationWorld(), work }
  const task = work.items[0]!
  const owner = model.elements.find(element => element.id === 'pmid')!
  owner.code = [{ scanner: 'typescript', file: 'src/orders.ts' }]
  task.references = ['src/orders.ts']
  let state: ViewerState = {
    ...initialState(model),
    currentId: 'observed:ann',
    focus: 'details',
    taskRecord: { id: 'TASK-1', row: 0, details: emptyRecord },
  }

  const rows = taskRecordView(viewerTheme(), task, emptyRecord, detailsContentWidth(state), undefined)
  const fileRow = rows.links.findIndex(link => link && 'file' in link && link.file === 'src/orders.ts')
  for (let count = 0; count < fileRow; count++) state = reduceViewer(model, state, 'down')
  const readingRow = state.taskRecord!.row
  state = reduceViewer(model, state, 'enter')
  assert.deepEqual(state.diffView, { file: 'src/orders.ts' })
  state = reduceViewer(model, state, 'dismiss')
  assert.equal(state.diffView, undefined)
  assert.deepEqual(state.taskRecord, { id: 'TASK-1', row: readingRow, details: emptyRecord })
  const referenceRow = rows.links.findIndex(link => link && 'reference' in link && link.reference === 'src/orders.ts')
  for (let row = readingRow; row < referenceRow; row++) state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'enter')
  assert.equal(state.currentId, owner.representationId)
  assert.equal(state.taskRecord, undefined)
})
