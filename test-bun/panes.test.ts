import assert from 'node:assert/strict'
import { test } from 'bun:test'

import { textWidth } from '../src/viewers/tui/atoms/text.ts'
import { viewerTheme } from '../src/viewers/tui/atoms/theme.ts'
import { detailsContentWidth, mapWindow, terminalLayout } from '../src/viewers/tui/layout.ts'
import { initialState, reduceViewer, type ViewerAction, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { fits } from '../src/viewers/tui/map/bounds.ts'
import { shownMap } from '../src/viewers/tui/navigation-map.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import { detailsLines, taskLines } from '../src/viewers/tui/panes/details.ts'
import { detailsScrollOffset } from '../src/viewers/tui/panes/screen.ts'
import type { Line } from '../src/viewers/tui/panes/text.ts'
import { openWorkTask } from '../src/viewers/tui/work/navigation.ts'
import type { WorkItem } from '../src/types.ts'
import { SCREEN, box, navigationWorld, uses, worldOf } from './helpers.ts'

function after(model: TerminalViewModel, state: ViewerState, ...actions: ViewerAction[]): ViewerState {
  return actions.reduce((current, action) => reduceViewer(model, current, action), state)
}

/** The panes on the screen, and what has the keys. */
function screenOf(state: ViewerState): string[] {
  const { hierarchy, map, details } = terminalLayout(state)
  const shown = Object.entries({ hierarchy, map, details }).filter(([, isShown]) => isShown)
  return [...shown.map(([pane]) => pane), `keys: ${state.focus}`]
}

test.concurrent('a pane opens and folds with its key, and the map is set out in the room beside it', () => {
  const model = navigationWorld()
  const start = initialState(model, SCREEN)
  assert.deepEqual(screenOf(start), ['map', 'keys: architecture'])
  const both = after(model, start, 'toggle-hierarchy', 'toggle-details')
  assert.deepEqual(screenOf(both), ['hierarchy', 'map', 'details', 'keys: details'])
  for (const state of [start, both]) {
    const [{ layout }, window] = [shownMap(model, state), mapWindow(state)]
    assert.ok(fits(layout, window), `${layout.width}x${layout.height} in ${window.width}x${window.height}`)
  }
  const folded = after(model, both, 'toggle-details', 'toggle-hierarchy', 'toggle-hierarchy')
  assert.deepEqual([screenOf(folded), shownMap(model, folded)], [screenOf(start), shownMap(model, start)])
  // Escape gives the keys back to the map. The pane's own key folds the pane only while it has the keys.
  const left = after(model, both, 'dismiss')
  assert.deepEqual(screenOf(left), ['hierarchy', 'map', 'details', 'keys: architecture'])
  assert.deepEqual(screenOf(after(model, left, 'toggle-hierarchy')), ['hierarchy', 'map', 'details', 'keys: hierarchy'])
  assert.deepEqual(screenOf(after(model, left, 'toggle-hierarchy', 'toggle-hierarchy')), ['map', 'details', 'keys: architecture'])
})

test.concurrent('details that Enter opened fold again when the reader leaves them', () => {
  const model = navigationWorld()
  const chosen: ViewerState = { ...initialState(model, SCREEN), zoom: 'close-up', currentId: 'observed:pleft' }
  const details = after(model, chosen, 'enter')
  assert.deepEqual(screenOf(details), ['map', 'details', 'keys: details'])
  assert.deepEqual(screenOf(after(model, details, 'dismiss')), ['map', 'keys: architecture'])
  assert.equal(after(model, details, 'dismiss').currentId, 'observed:pleft')
})

test.concurrent('Tab changes the tab of the details that have the keys, and does nothing on the map', () => {
  const model = navigationWorld()
  const chosen: ViewerState = { ...initialState(model, SCREEN), zoom: 'close-up', currentId: 'observed:pleft' }
  const details = after(model, chosen, 'toggle-details', 'tab')
  assert.deepEqual([details.detailsTab, details.focus], ['how', 'details'])
  assert.deepEqual(after(model, chosen, 'tab'), chosen)
})

test.concurrent('a terminal of 80 columns keeps room for the map and shows the pane that has the keys', () => {
  const model = navigationWorld()
  const kept: ViewerState = { ...initialState(model, { width: 80, height: 24 }), panes: { hierarchy: true, details: true } }
  assert.deepEqual(screenOf(kept), ['hierarchy', 'map', 'keys: architecture'])
  const details = after(model, { ...kept, currentId: 'observed:alpha' }, 'toggle-details')
  assert.deepEqual(screenOf(details), ['map', 'details', 'keys: details'])
  for (const state of [kept, details]) assert.ok(mapWindow(state).width >= 40)
})

test.concurrent('a task record gets 80 columns of text where the terminal has them, and closing it leaves the panes as they were', () => {
  const model = navigationWorld()
  for (const width of [80, 120, 200]) {
    const before: ViewerState = { ...initialState(model, { width, height: 36 }), panes: { hierarchy: true, details: true } }
    const reading = openWorkTask(model, before, 'TASK-1')
    assert.equal(detailsContentWidth(reading), Math.min(80, width - 4))
    assert.deepEqual(screenOf(reading), width === 200 ? ['hierarchy', 'map', 'details', 'keys: details'] : ['details', 'keys: details'])
    if (width === 200) assert.ok(mapWindow(reading).width >= 40)
    // While the reader is in the task list, a record gets the wide pane only when the map keeps its room.
    const inList: ViewerState = { ...reading, focus: 'hierarchy' }
    assert.equal(detailsContentWidth(inList), width === 200 ? 80 : 28)
    assert.equal(terminalLayout(inList).map, true)
    const closed = after(model, reading, 'dismiss')
    assert.deepEqual([closed.panes, terminalLayout(closed).map], [before.panes, true])
  }
})

test.concurrent('the project profile and the keys box lie over the details, and closing them brings back what was there', () => {
  const model = { ...navigationWorld(), project: { title: 'Shop', overview: 'A shop.', overviewBlocks: [] } }
  const start = initialState(model, SCREEN)
  const inHierarchy = after(model, start, 'toggle-hierarchy')
  const reading: ViewerState = { ...start, currentId: 'observed:pleft', focus: 'details', detailsTab: 'how' }
  for (const [open, shows] of [['toggle-profile', 'profile'], ['toggle-keys', 'keys']] as const) {
    for (const before of [start, inHierarchy, reading]) {
      const opened = after(model, before, open)
      assert.deepEqual([opened.overlay?.shows, opened.focus, terminalLayout(opened).details], [shows, 'details', true])
      for (const close of [open, 'dismiss'] as const) {
        const closed = after(model, opened, close)
        assert.deepEqual([closed.overlay, closed.focus, closed.currentId, closed.detailsTab], [undefined, before.focus, before.currentId, before.detailsTab])
        assert.deepEqual(screenOf(closed), screenOf(before))
      }
    }
  }
  const profile = after(model, start, 'toggle-profile')
  assert.equal(after(model, profile, 'toggle-hierarchy').overlay?.shows, 'profile')
  for (const action of ['toggle-details', 'toggle-work'] as const) assert.equal(after(model, profile, action).overlay, undefined)
})

const INVOICES = 'Reconciles the outstanding invoices with the payments of the last quarter'

/** A container whose names, texts and lists are all wider than the details. */
function longNames() {
  const cell = { x: 0, y: 0, width: 1, height: 1 }
  const api = {
    ...box('api', 'container', cell, {
      parent: 'observed:shop', children: ['observed:reader'], overview: INVOICES, technology: 'TypeScript, PostgreSQL, OpenTelemetry, Kubernetes',
    }),
    tags: ['finance', 'customer-facing', 'audited-every-year'],
  }
  const model = worldOf([
    box('shop', 'system', cell, { children: ['observed:api'] }),
    api,
    box('reader', 'component', cell, { parent: 'observed:api', title: 'Reader of scanned paper invoices' }),
    box('ledger', 'system', cell, { external: true, title: 'Ledger of the parent company' }),
    box('clerk', 'actor', cell, { title: 'Clerk in the accounting department' }),
  ], [{ ...uses('api-ledger', 'api', 'ledger'), description: INVOICES }, { ...uses('clerk-api', 'clerk', 'api'), description: INVOICES }])
  return { model, api }
}

const textOf = (lines: readonly Line[]): string[] => lines.map(line => line.map(part => part.text).join(''))

test.concurrent('the details wrap every name, text and list that is wider than the pane', () => {
  const { model, api } = longNames()
  const task: WorkItem = {
    id: 'TASK-1', title: INVOICES, status: 'Waiting for the auditors', assignees: ['@accounting-team', '@night-shift'], references: [], modifiedFiles: [],
    acceptanceCriteriaCompleted: 12, acceptanceCriteriaCount: 15, updatedAt: '2026-09-03T12:00:00Z',
  }
  const width = 28
  const rows = [
    ...(['what', 'how'] as const).flatMap(tab => textOf(detailsLines(viewerTheme(), api, model, width, tab, undefined, undefined, undefined).lines)),
    ...textOf(taskLines(viewerTheme(), task, width)),
  ]
  assert.deepEqual(rows.filter(row => textWidth(row) > width), [])
  const text = rows.map(row => row.trim()).join(' ')
  const whole = [...model.elements.filter(element => element.id !== 'shop' && element.id !== 'api').map(element => element.title), ...api.tags, INVOICES, ...task.assignees]
  assert.deepEqual(whole.filter(part => !text.includes(part)), [])
})

test.concurrent('the row under the cursor is in view with its name first and all its lines, and going up from the first one returns to the top', () => {
  const { model, api } = longNames()
  let state: ViewerState = { ...initialState(model, SCREEN), currentId: 'observed:api', focus: 'details' }
  const height = 8
  const inView = (): string[] => {
    const pane = detailsLines(viewerTheme(), api, model, 28, 'what', undefined, state.actionCursor, undefined)
    const top = detailsScrollOffset(pane, state.detailsScroll, height)
    return textOf(pane.lines).slice(top, top + height).map(row => row.trim())
  }
  const start = inView()
  for (const name of ['Ledger of the parent company', 'Clerk in the accounting department']) {
    state = reduceViewer(model, state, 'down')
    const rows = inView()
    assert.ok(rows.join(' ').includes(`${name} ${INVOICES}`), rows.join('\n'))
  }
  state = after(model, state, 'up', 'up')
  assert.deepEqual(inView(), start)
})
