import assert from 'node:assert/strict'
import { test } from 'bun:test'

import type { WorkSnapshot } from '../src/types.ts'
import { outlineStopKeys } from '../src/viewers/tui/navigation-details.ts'
import { detailsLines, taskRecordView } from '../src/viewers/tui/panes/details.ts'
import { detailsScrollOffset } from '../src/viewers/tui/panes/screen.ts'
import { viewerTheme } from '../src/viewers/tui/atoms/theme.ts'
import { detailsContentWidth } from '../src/viewers/tui/layout.ts'

import { initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { openWorkTask } from '../src/viewers/tui/work/navigation.ts'
import { SCREEN, navigationWorld } from './helpers.ts'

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
  const owner = model.elements.find(element => element.id === 'pleft')!
  const file = 'src/accounting/operations/order-book.ts'
  owner.code = [{ scanner: 'typescript', file, lines: 120 }]
  let state: ViewerState = {
    ...initialState(model, SCREEN),
    currentId: 'observed:pleft',
    focus: 'details',
    detailsTab: 'how',
    codeStructure: {
      elementId: 'observed:pleft',
      files: [{
        file,
        declarations: [{
          kind: 'type',
          name: 'OrderBook',
          line: 5,
          visibility: 'public',
          entry: true,
          members: [{ name: 'totalWithOutstandingDiscounts', line: 6, visibility: 'public', entry: false }],
        }],
      }],
    },
  }

  const width = detailsContentWidth(state)
  const outline = () => {
    const pane = detailsLines(viewerTheme(), owner, model, width, 'how', undefined, state.actionCursor, state.codeStructure?.files)
    const rows = pane.lines.map(line => line.map(part => part.text).join(''))
    for (const row of rows) assert.ok(row.length <= width, `Outline spills out of the pane: ${row}`)
    const height = 8
    const top = detailsScrollOffset(pane, 0, height)
    const visible = rows.slice(top, top + height).map(row => row.trim()).join('')
    return { rows, visible, selected: rows[pane.cursor ?? -1] }
  }
  const stops = outlineStopKeys(state)
  assert.equal(stops.length, 2)
  state = reduceViewer(model, state, 'down')
  assert.equal(state.actionCursor, stops[0])
  const type = outline()
  assert.ok(type.rows.map(row => row.trim()).join('').includes(file))
  assert.ok(type.rows.some(row => row.includes('order-book.ts')))
  assert.ok(type.rows.some(row => row.includes('120 lines')))
  assert.ok(type.selected?.includes('OrderBook'))
  state = reduceViewer(model, state, 'enter')
  assert.deepEqual(state.sourceView, { file, line: 5, returnScroll: 0 })
  assert.equal(state.detailsScroll, 2)
  state = reduceViewer(model, state, 'dismiss')
  assert.equal(state.sourceView, undefined)
  assert.equal(state.actionCursor, stops[0])
  state = reduceViewer(model, state, 'down')
  assert.equal(state.actionCursor, stops[1])
  const member = outline()
  assert.ok(member.visible.includes('totalWithOutstandingDiscounts()'))
  assert.ok(member.visible.includes('line 6'))
  assert.ok(member.selected?.includes('totalWith'))
  for (let step = 0; step < 5; step++) state = reduceViewer(model, state, 'down')
  const before = state
  state = reduceViewer(model, state, 'enter')
  assert.deepEqual(state.sourceView, { file, line: 6, returnScroll: before.detailsScroll })
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'dismiss')
  assert.equal(state.detailsScroll, before.detailsScroll)
  assert.equal(state.actionCursor, before.actionCursor)
  assert.equal(detailsContentWidth(state), detailsContentWidth(before))
})

test.concurrent('declarations sharing a line are separate cursor stops', () => {
  const model = navigationWorld()
  let state: ViewerState = {
    ...initialState(model, SCREEN),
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
  const opened = openWorkTask(model, { ...initialState(model, SCREEN), currentId: 'observed:ann' }, 'TASK-1')
  let state: ViewerState = { ...opened, taskRecord: { ...opened.taskRecord!, details: emptyRecord } }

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
