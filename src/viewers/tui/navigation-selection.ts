import type { AnnotatedElement, ArchitectureFlow } from '../../types.ts'
import { parentOfElements, relationshipPairs, type RelationshipPair } from '../relationship-text.ts'
import { zoomFor } from './map/zoom.ts'
import type { TerminalViewModel } from './model.ts'
import type { DetailsTab, ViewerState } from './navigation.ts'
import { ancestorsOf } from './tree.ts'

export function elementsById(world: TerminalViewModel): Map<string, AnnotatedElement> {
  return new Map(world.elements.map(element => [element.representationId, element]))
}

/** Actor flows have no build tab; component tasks remain beside meaning and evidence. */
export function detailsTabs(world: TerminalViewModel, currentId: string | undefined): DetailsTab[] {
  const element = world.elements.find(item => item.representationId === currentId)
  if (element?.kind === 'actor') return ['what']
  return element?.kind === 'component' ? ['what', 'how', 'tasks'] : ['what', 'how']
}

/** The selection's relationship pairs in the details pane's order: outgoing pairs, then incoming ones. */
export function selectionPairs(world: TerminalViewModel, elementId: string): RelationshipPair[] {
  const pairs = relationshipPairs(world.relationships, elementId, parentOfElements(world.elements))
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
 * returns to the top. A newly opened element starts on What, as the web details do; the same one keeps its tab and
 * the source that is open. A lit flow stays lit, and a lit relationship goes out, because it was picked at the element
 * before.
 */
export function withChosen(world: TerminalViewModel, previous: ViewerState, changes: Partial<ViewerState>): ViewerState {
  const state = {
    ...previous, returnId: undefined, flowReading: false, activeActionId: shownFlow(world, previous)?.id,
    ...changes,
  }
  const path = ancestorsOf(state.currentId, elementsById(world))
  const collapsed = new Set(
    [...state.tree.collapsed].filter(id => !path.has(id)),
  )
  const kept = state.currentId === previous.currentId && detailsTabs(world, state.currentId).includes(state.detailsTab)
  return {
    ...state,
    tree: { ...state.tree, cursor: state.currentId, collapsed },
    detailsScroll: 0,
    detailsTab: kept ? state.detailsTab : 'what',
    sourceView: kept ? state.sourceView : undefined,
  }
}

/** Chooses an element from a pane. The map zooms closer when it does not draw the element yet, and never out. */
export function goToElement(world: TerminalViewModel, state: ViewerState, element: AnnotatedElement, changes: Partial<ViewerState> = {}): ViewerState {
  return withChosen(world, state, { ...changes, zoom: zoomFor(element.kind, state.zoom), currentId: element.representationId })
}
