import { expect, test } from 'bun:test'
import path from 'node:path'
import type { WorkItem } from '../src/types.ts'
import { loadTerminalModel } from '../src/view-host.ts'
import { rolesOf } from '../src/viewers/tui/map/lit.ts'
import type { Zoom } from '../src/viewers/tui/map/zoom.ts'
import { initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { litOf } from '../src/viewers/tui/navigation-lit.ts'
import { shownMap } from '../src/viewers/tui/navigation-map.ts'
import { shownFlow } from '../src/viewers/tui/navigation-selection.ts'
import { toggleFlow } from '../src/viewers/tui/flow-navigation.ts'
import { viewerTheme } from '../src/viewers/tui/atoms/theme.ts'
import { detailsContentWidth } from '../src/viewers/tui/layout.ts'
import { taskRecordView } from '../src/viewers/tui/panes/details.ts'
import { openWorkTask } from '../src/viewers/tui/work/navigation.ts'
import { pinsOf } from '../src/work/pins.ts'
import { SCREEN, withFixture } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/flows')

test.concurrent('flow reading, endpoint inspection and return retain the authored step and membership', async () => {
  const model = await withFixture(fixture, loadTerminalModel)
  let state = toggleFlow(initialState(model, SCREEN), 'process-request')
  expect(state.flowReading).toBe(true)
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'down')
  expect(state.actionStep).toBe(1)
  const { relationshipIds } = litOf(model, state)!
  state = reduceViewer(model, state, 'enter')
  expect(state.currentId).toBe('worker')
  expect(state.flowReading).toBe(false)
  expect(state.actionStep).toBe(1)
  state = reduceViewer(model, state, 'dismiss')
  expect(state.flowReading).toBe(true)
  expect(state.actionStep).toBe(1)
  expect(litOf(model, state)!.relationshipIds).toEqual(relationshipIds)
  state = reduceViewer(model, state, 'left')
  expect(state.currentId).toBe('entry')
  state = reduceViewer(model, state, 'dismiss')
  state = reduceViewer(model, state, 'up')
  state = reduceViewer(model, state, 'up')
  expect(state.actionStep).toBeUndefined()
  state = reduceViewer(model, state, 'clear-action')
  expect(state.activeActionId).toBeUndefined()
  expect(state.flowReading).toBe(false)
})

test.concurrent('stepping a flow moves nothing on the map and marks each end of the step where the zoom draws it', async () => {
  const model = await withFixture(fixture, loadTerminalModel)
  const before = { ...initialState(model, SCREEN), currentId: 'journal' }
  const opened = toggleFlow(before, 'process-request')
  const second = reduceViewer(model, reduceViewer(model, opened, 'step-action'), 'step-action')
  for (const { zoom, camera, currentId } of [opened, second]) {
    expect({ zoom, camera, currentId }).toEqual({ zoom: before.zoom, camera: before.camera, currentId: 'journal' })
  }
  const step = model.flows[0]!.steps[1]!
  expect([...litOf(model, second)!.relationshipIds]).toEqual([step.relationshipId])
  const rolesAt = (zoom: Zoom) => {
    const { layout } = shownMap(model, { ...second, zoom })
    const roleOf = rolesOf(litOf(model, second), layout)
    return [step.source, step.target].map(id => roleOf(layout.places.get(id)!))
  }
  expect(rolesAt('close-up')).toEqual(['step source', 'step target'])
  expect(rolesAt('components')).toEqual(['step source', 'step target'])
  // Both ends stand inside one container, which Containers draws closed.
  expect(rolesAt('containers')).toEqual(['step target', 'step target'])
})

test.concurrent('a flow reference in a task record lights the flow of the task\'s own project and opens its reader', async () => {
  const base = await withFixture(fixture, loadTerminalModel)
  const flow = base.flows[0]!
  const task = (id: string, projectKey?: string): WorkItem => ({
    id, title: id, status: 'In Progress', assignees: [], references: [flow.id], modifiedFiles: [],
    acceptanceCriteriaCompleted: 0, acceptanceCriteriaCount: 0, updatedAt: '', ...(projectKey === undefined ? {} : { projectKey }),
  })
  // A combined map keys a mounted project's flow as shop::<local id>, so both projects can own the same local ID.
  const model = {
    ...base,
    flows: [...base.flows, { ...flow, id: `shop::${flow.id}` }],
    work: { statuses: ['To Do', 'In Progress', 'Done'], defaultStatus: 'To Do', items: [task('TASK-1'), task('shop:TASK-1', 'shop')] },
  }
  const enterReference = (state: ViewerState, item: WorkItem): ViewerState => {
    // The record lists its rows once the reader has delivered the task's details.
    const details = { id: item.id, description: '', acceptanceCriteria: [], definitionOfDone: [], implementationPlan: '', implementationNotes: '', comments: [] }
    const opened = openWorkTask(model, state, item.id)
    let record: ViewerState = { ...opened, taskRecord: { ...opened.taskRecord!, details } }
    const row = taskRecordView(viewerTheme(), item, details, detailsContentWidth(record), undefined).links
      .findIndex(link => link !== undefined && 'reference' in link)
    while (record.taskRecord!.row < row) record = reduceViewer(model, record, 'down')
    return reduceViewer(model, record, 'enter')
  }
  for (const [item, flowId] of [[model.work.items[0]!, flow.id], [model.work.items[1]!, `shop::${flow.id}`]] as const) {
    const opened = enterReference(initialState(model, SCREEN), item)
    expect(opened.work).toBeUndefined()
    expect(opened.flowReading).toBe(true)
    expect(shownFlow(model, opened)?.id).toBe(flowId)
    // A reference opens its flow; it does not toggle off a flow that is already lit.
    expect(shownFlow(model, enterReference(opened, item))?.id).toBe(flowId)
  }
  // A flow has no single element to stand on, so a task naming only a flow places no pin.
  expect(pinsOf(model.work.items, model, 'Done')).toEqual([])
})
