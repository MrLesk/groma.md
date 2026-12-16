import { expect, test } from 'bun:test'
import path from 'node:path'
import type { WorkItem } from '../src/types.ts'
import { loadTerminalModel } from '../src/view-host.ts'
import { initialState, reduceViewer, litAction, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { toggleFlow } from '../src/viewers/tui/flow-navigation.ts'
import { litLegs, projectFlowStep } from '../src/viewers/tui/flow.ts'
import { projectWorld } from '../src/viewers/tui/projection.ts'
import { viewerTheme } from '../src/viewers/tui/atoms/theme.ts'
import { detailsContentWidth } from '../src/viewers/tui/layout.ts'
import { taskRecordView } from '../src/viewers/tui/panes/details.ts'
import { openWorkTask } from '../src/viewers/tui/work/navigation.ts'
import { pinsOf } from '../src/work/pins.ts'
import { mapViewportOf, withFixture } from './helpers.ts'

const fixture = path.resolve(import.meta.dir, '../test/fixtures/flows')

test.concurrent('flow reading, endpoint inspection and return retain the authored step and membership', async () => {
  const model = await withFixture(fixture, loadTerminalModel)
  const before = initialState(model)
  let state = toggleFlow(before, 'process-request')
  expect(state.currentId).toBe(before.currentId)
  expect(state.level).toBe(before.level)
  expect(state.flowReading).toBe(true)
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'down')
  expect(state.actionStep).toBe(1)
  const ids = litLegs(model, litAction(model, state)).map(leg => leg.id)
  state = reduceViewer(model, state, 'enter')
  expect(state.currentId).toBe('worker')
  expect(state.flowReading).toBe(false)
  expect(state.actionStep).toBe(1)
  state = reduceViewer(model, state, 'dismiss')
  expect(state.flowReading).toBe(true)
  expect(state.actionStep).toBe(1)
  expect(litLegs(model, litAction(model, state)).map(leg => leg.id)).toEqual(ids)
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

test.concurrent('stepping a flow keeps the map and marks each endpoint on the shape that draws it', async () => {
  const model = await withFixture(fixture, loadTerminalModel)
  const state = toggleFlow(initialState(model), 'process-request')
  const selected = reduceViewer(model, reduceViewer(model, state, 'step-action'), 'step-action')
  for (const size of [{ width: 120, height: 36 }, { width: 200, height: 60 }]) {
    const viewport = mapViewportOf(size)
    const before = projectWorld(model, { viewport, currentId: state.currentId, level: state.level })
    const target = model.flows[0]!.steps[selected.actionStep!]!.target
    const after = projectWorld(model, { viewport, currentId: selected.currentId, level: selected.level, attentionIds: [target] })
    expect(after.items.map(item => [item.key, item.worldBounds])).toEqual(before.items.map(item => [item.key, item.worldBounds]))
    expect(after.relationships.map(route => [route.ids, route.worldRoute])).toEqual(before.relationships.map(route => [route.ids, route.worldRoute]))
    const step = projectFlowStep(model, after, selected.activeActionId, selected.actionStep)!
    expect(step.id).toBe(model.flows[0]!.steps[1]!.relationshipId)
    // Both ends stand inside one container, which the root draws collapsed.
    expect([step.source.visibleKey, step.target.visibleKey]).toEqual(['api', 'api'])
    const inside = projectWorld(model, { viewport, level: 'components', currentId: 'entry' })
    const exact = projectFlowStep(model, inside, selected.activeActionId, selected.actionStep)!
    expect([exact.source.visibleKey, exact.target.visibleKey]).toEqual(['entry', 'worker'])
  }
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
    const opened = enterReference(initialState(model), item)
    expect(opened.work).toBeUndefined()
    expect(opened.flowReading).toBe(true)
    expect(litAction(model, opened).id).toBe(flowId)
    // A reference opens its flow; it does not toggle off a flow that is already lit.
    expect(litAction(model, enterReference(opened, item)).id).toBe(flowId)
  }
  // A flow has no single element to stand on, so a task naming only a flow places no pin.
  expect(pinsOf(model.work.items, model, 'Done')).toEqual([])
})
