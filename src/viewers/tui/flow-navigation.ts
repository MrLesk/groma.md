import type { ArchitectureFlow } from '../../types.ts'
import type { TerminalViewModel } from './model.ts'
import type { ViewerAction, ViewerState } from './navigation.ts'
import { levelFor } from './navigation-spatial.ts'

function clearFlow(current: ViewerState): ViewerState {
  return { ...current, activeActionId: undefined, flowReading: false, actionStep: undefined, detailsScroll: 0 }
}

/** A flow row toggles: pressing the lit flow again clears it. */
export function toggleFlow(current: ViewerState, id: string): ViewerState {
  return current.activeActionId === id ? clearFlow(current) : openFlow(current, id)
}

/** Opening a flow lights its routes and opens its reader, never changing map scope or geometry. */
export function openFlow(current: ViewerState, id: string): ViewerState {
  return {
    ...current, activeActionId: id, actionStep: undefined, flowReading: true, focus: 'details',
    profile: false, keys: false, sourceView: undefined, taskRecord: undefined, work: undefined,
    panes: { ...current.panes, details: true }, detailsScroll: 0,
  }
}

/** Flow reading is separate from endpoint inspection; returning keeps the same step. */
export function reduceFlowReading(world: TerminalViewModel, state: ViewerState, action: ViewerAction): ViewerState | undefined {
  if (action === 'clear-action') return clearFlow(state)
  const flow = world.flows.find(flow => flow.id === state.activeActionId)
  if (action === 'step-action') {
    if (flow === undefined) return state
    const actionStep = ((state.actionStep ?? -1) + 1) % flow.steps.length
    return { ...state, actionStep, flowReading: true, focus: 'details' }
  }
  if (flow === undefined || state.work !== undefined) return undefined
  if (action === 'dismiss' && !state.flowReading) {
    return { ...state, flowReading: true, focus: 'details', detailsScroll: 0 }
  }
  if (!state.flowReading || state.focus !== 'details') return undefined
  switch (action) {
    case 'up': return moveStep(state, flow.steps.length, -1)
    case 'down': return moveStep(state, flow.steps.length, 1)
    case 'dismiss': return { ...state, flowReading: false, focus: 'architecture' }
    case 'enter': return inspectEndpoint(world, state, flow, 'target')
    case 'left': return inspectEndpoint(world, state, flow, 'source')
    default: return undefined
  }
}

function moveStep(state: ViewerState, count: number, direction: number): ViewerState {
  const next = (state.actionStep ?? -1) + direction
  return { ...state, actionStep: next < 0 ? undefined : Math.min(next, count - 1), detailsScroll: 0 }
}

function inspectEndpoint(world: TerminalViewModel, state: ViewerState, flow: ArchitectureFlow, endpointSide: 'source' | 'target'): ViewerState {
  const step = flow.steps[state.actionStep ?? 0]!
  const id = step[endpointSide]
  const endpoint = world.elements.find(element => element.representationId === id)!
  return {
    ...state, currentId: id, level: levelFor(endpoint), flowReading: false,
    actionStep: state.actionStep ?? 0, detailsTab: 'what', detailsScroll: 0,
    actionCursor: undefined, tree: { ...state.tree, cursor: id },
  }
}
