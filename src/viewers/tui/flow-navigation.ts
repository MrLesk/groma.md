import type { ArchitectureFlow } from '../../types.ts'
import type { TerminalViewModel } from './model.ts'
import type { ViewerAction, ViewerState } from './navigation.ts'
import { elementsById, goToElement, shownFlow } from './navigation-selection.ts'
import { closeWork } from './work/model.ts'

/** Puts out the lit flow or relationship. With no element chosen the details have nothing else to show, so the map gets the keys. */
export function clearFlow(current: ViewerState): ViewerState {
  const focus = current.focus === 'details' && current.currentId === undefined ? 'architecture' : current.focus
  return { ...current, focus, activeActionId: undefined, flowReading: false, actionStep: undefined, detailsScroll: 0 }
}

/** In a newly read architecture a flow, its step or a relationship stays lit only when it is still there. */
export function keepLit(world: TerminalViewModel, state: ViewerState): ViewerState {
  const { activeActionId, actionStep } = state
  if (activeActionId === undefined) return state
  const flow = shownFlow(world, state)
  if (flow === undefined) return world.relationships.some(({ id }) => id === activeActionId) ? state : clearFlow(state)
  return actionStep === undefined || actionStep < flow.steps.length ? state : { ...state, actionStep: undefined }
}

/** A flow row toggles: pressing the lit flow again clears it. */
export function toggleFlow(current: ViewerState, id: string): ViewerState {
  return current.activeActionId === id ? clearFlow(current) : openFlow(current, id)
}

/** Opening a flow lights its routes and opens its reader, never the zoom or the place of the map. */
export function openFlow(current: ViewerState, id: string): ViewerState {
  return {
    ...closeWork(current), activeActionId: id, actionStep: undefined, flowReading: true, focus: 'details',
    overlay: undefined, sourceView: undefined, taskRecord: undefined, detailsScroll: 0,
  }
}

/** Flow reading is separate from endpoint inspection; returning keeps the same step. Both have the keys of the details. */
export function reduceFlowReading(world: TerminalViewModel, state: ViewerState, action: ViewerAction): ViewerState | undefined {
  if (action === 'clear-action') return clearFlow(state)
  const flow = shownFlow(world, state)
  if (action === 'step-action') {
    if (flow === undefined) return state
    const actionStep = ((state.actionStep ?? -1) + 1) % flow.steps.length
    return { ...state, actionStep, flowReading: true, focus: 'details' }
  }
  if (flow === undefined || state.work !== undefined || state.focus !== 'details') return undefined
  if (!state.flowReading) return action === 'dismiss' ? { ...state, flowReading: true, detailsScroll: 0 } : undefined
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
  const actionStep = state.actionStep ?? 0
  const endpoint = elementsById(world).get(flow.steps[actionStep]![endpointSide])!
  return goToElement(world, state, endpoint, { actionStep, actionCursor: undefined })
}
