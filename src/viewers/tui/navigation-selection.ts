import type { AnnotatedElement } from '../../types.ts'
import { parentOfElements, relationshipPairs, type RelationshipPair } from '../relationship-text.ts'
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
 * returns to the top. A newly opened element starts on What, as the web details do; the same one keeps its tab.
 */
export function syncTree(world: TerminalViewModel, previous: ViewerState, changes: Partial<ViewerState>): ViewerState {
  const state = { ...previous, ...changes }
  const path = ancestorsOf(state.currentId, elementsById(world))
  const collapsed = new Set(
    [...state.tree.collapsed].filter(id => !path.has(id)),
  )
  const kept = state.currentId === previous.currentId && detailsTabs(world, state.currentId).includes(state.detailsTab)
  return {
    ...state,
    tree: { ...state.tree, cursor: state.currentId, collapsed },
    flowReading: false,
    detailsScroll: 0,
    detailsTab: kept ? state.detailsTab : 'what',
  }
}
