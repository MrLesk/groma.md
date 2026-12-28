import type { ArchitectureFlow } from '../../types.ts'
import { touchedElements } from '../../work/pins.ts'
import { flowRouteIds } from '../flows.ts'
import type { RelationshipPair } from '../relationship-text.ts'
import type { Lit } from './map/lit.ts'
import type { TerminalViewModel } from './model.ts'
import type { ViewerState } from './navigation.ts'
import { pickedPair, selectionPairs, shownFlow } from './navigation-selection.ts'
import { selectedWorkItem } from './work/model.ts'

const NOTHING: ReadonlySet<string> = new Set()

/** What the map lights: the elements of a task, a flow, a relationship picked in the details, or everything the chosen element uses and is used by. */
export function litOf(world: TerminalViewModel, state: ViewerState): Lit | undefined {
  if (state.work !== undefined) return litTask(world, state)
  const flow = shownFlow(world, state)
  if (flow !== undefined) return litFlow(world, state, flow)
  const { currentId } = state
  if (currentId === undefined) return undefined
  const picked = pickedPair(world, state)
  return litRelationships(currentId, picked === undefined ? selectionPairs(world, currentId) : [picked])
}

/** The flow under the cursor of the hierarchy, while the reader moves through it. */
export function browsedFlow(world: TerminalViewModel, { focus, tree, work, history }: ViewerState): ArchitectureFlow | undefined {
  if (focus !== 'hierarchy' || work !== undefined || history !== undefined) return undefined
  return world.flows.find(flow => flow.id === tree.cursor)
}

function litTask(world: TerminalViewModel, { work }: ViewerState): Lit | undefined {
  const task = selectedWorkItem(world.work, work)
  const involved = new Set(task === undefined ? [] : touchedElements(task, world))
  if (involved.size === 0) return undefined
  return { relationshipIds: NOTHING, uses: NOTHING, usedBy: NOTHING, involved, isFlow: false }
}

/** With a step chosen, only that step of the flow is lit. */
function litFlow(world: TerminalViewModel, state: ViewerState, flow: ArchitectureFlow): Lit {
  const step = state.actionStep === undefined ? undefined : flow.steps[state.actionStep]
  const steps = step === undefined ? flow.steps : [step]
  return {
    // While the flow is being read, the details say nothing about the chosen element.
    chosen: state.flowReading ? undefined : state.currentId,
    relationshipIds: flowRouteIds({ id: flow.id, step: state.actionStep }, world),
    uses: NOTHING, usedBy: NOTHING,
    involved: new Set(steps.flatMap(({ source, target }) => [source, target])),
    isFlow: true, step,
  }
}

function litRelationships(chosen: string, pairs: readonly RelationshipPair[]): Lit {
  const [used, using] = [true, false].map(outgoing => pairs.filter(pair => pair.outgoing === outgoing).flatMap(pair => pair.relationships))
  return {
    chosen,
    relationshipIds: new Set([...used!, ...using!].map(({ id }) => id)),
    uses: new Set(used!.map(({ target }) => target)),
    usedBy: new Set(using!.map(({ source }) => source)),
    involved: NOTHING, isFlow: false,
  }
}
