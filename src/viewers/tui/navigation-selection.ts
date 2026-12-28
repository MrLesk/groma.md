import type { AnnotatedElement, ArchitectureFlow } from '../../types.ts'
import { relationshipPairs, type RelationshipPair } from '../relationship-text.ts'
import { choicesById, parentsFor, type Choice } from './choices.ts'
import { zoomFor } from './map/zoom.ts'
import type { TerminalViewModel } from './model.ts'
import type { DetailsTab, ViewerState } from './navigation.ts'
import { ancestorsOf } from './tree.ts'

export function elementsById(world: TerminalViewModel): Map<string, AnnotatedElement> {
  return new Map(world.elements.map(element => [element.representationId, element]))
}

/** Nobody builds an actor or a group, so they have no How; component tasks remain beside meaning and evidence. */
export function detailsTabs(world: TerminalViewModel, currentId: string | undefined): DetailsTab[] {
  const element = world.elements.find(item => item.representationId === currentId)
  if (element === undefined || element.kind === 'actor') return ['what']
  return element.kind === 'component' ? ['what', 'how', 'tasks'] : ['what', 'how']
}

/** The selection's relationship pairs in the details pane's order: outgoing pairs, then incoming ones. */
export function selectionPairs(world: TerminalViewModel, chosen: string): RelationshipPair[] {
  const pairs = relationshipPairs(world.relationships, chosen, parentsFor(world, chosen))
  return [...pairs.filter(pair => pair.outgoing), ...pairs.filter(pair => !pair.outgoing)]
}

/** The flow that is lit on the map, which stays lit while the details show one of its elements. */
export function shownFlow(world: TerminalViewModel, state: Pick<ViewerState, 'activeActionId'>): ArchitectureFlow | undefined {
  return world.flows.find(flow => flow.id === state.activeActionId)
}

/** The selection's pair holding the picked relationship. */
export function pickedPair(world: TerminalViewModel, state: Pick<ViewerState, 'currentId' | 'activeActionId'>): RelationshipPair | undefined {
  if (state.currentId === undefined) return undefined
  return selectionPairs(world, state.currentId)
    .find(pair => pair.relationships.some(relationship => relationship.id === state.activeActionId))
}

/** The details command id of the picked action: a flow's own id, or the first relationship of the pair holding the picked relationship. */
export function pickedCommandId(world: TerminalViewModel, state: Pick<ViewerState, 'currentId' | 'activeActionId'>): string | undefined {
  const pair = pickedPair(world, state)
  return pair === undefined ? state.activeActionId : pair.relationships[0]!.id
}

/**
 * Selection changes keep the panes in step: the tree cursor follows, its path unhides, and the details scroll
 * returns to the top. What is newly chosen starts on What, as the web details do; the same element keeps its tab and
 * the source that is open. A lit flow stays lit, and a lit relationship goes out, because it was picked at the choice
 * before.
 */
export function withChosen(world: TerminalViewModel, previous: ViewerState, changes: Partial<ViewerState>): ViewerState {
  const state = {
    ...previous, returnId: undefined, flowReading: false, activeActionId: shownFlow(world, previous)?.id,
    ...changes,
  }
  const path = ancestorsOf(state.currentId, choicesById(world))
  const collapsed = new Set(
    [...state.tree.collapsed].filter(id => !path.has(id)),
  )
  const kept = state.currentId === previous.currentId && detailsTabs(world, state.currentId).includes(state.detailsTab)
  return {
    ...state,
    tree: { ...state.tree, cursor: treeRowId(world, state.currentId), collapsed },
    detailsScroll: 0,
    detailsTab: kept ? state.detailsTab : 'what',
    sourceView: kept ? state.sourceView : undefined,
  }
}

/** The row of the hierarchy for what is chosen. The hierarchy has no groups, so the row of its container stands for one. */
export function treeRowId(world: TerminalViewModel, chosen: string | undefined): string | undefined {
  const choice = choicesById(world).get(chosen ?? '')
  return choice?.kind === 'group' ? choice.parent : chosen
}

/** Chooses an element or a group from a pane. The map zooms closer when it does not draw it yet, and never out. */
export function goToChoice(world: TerminalViewModel, state: ViewerState, { kind, representationId }: Choice, changes: Partial<ViewerState> = {}): ViewerState {
  return withChosen(world, state, { ...changes, zoom: zoomFor(kind, state.zoom), currentId: representationId })
}
