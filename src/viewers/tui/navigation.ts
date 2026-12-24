import type { ArchitectureSearch } from '../../search.ts'
import type { TaskDiffPayload } from '../source/diff.ts'
import { flowsThrough } from '../flows.ts'
import { clearFlow, keepLit, reduceFlowReading, toggleFlow } from './flow-navigation.ts'
import type { PaneVisibility } from './layout.ts'
import type { Size } from './map/bounds.ts'
import type { MapDirection } from './map/stops.ts'
import { nextZoom, type Zoom } from './map/zoom.ts'
import { moveChosen, openingZoom, reduceZoomAndPan, zoomTo } from './navigation-map.ts'
import { compareSemanticElements } from '../../element-order.ts'
import { detailsTabs, elementsById, goToElement, pickedCommandId, selectionPairs, shownFlow, withChosen } from './navigation-selection.ts'
import { initialTree } from './tree.ts'
import type { TreeState } from './tree.ts'
import type { TerminalViewModel } from './model.ts'
import { searchAgain, type SearchState } from './navigation-search.ts'
import { leaveRevision, reduceHistoryNavigation, type HistoryState } from './navigation-history.ts'
import {
  reduceDetailsNavigation,
  reduceOverlay,
  toggleOverlay,
  type CodeStructureState,
  type DetailsOverlay,
  type DiffViewState,
  type SourceViewState,
} from './navigation-details.ts'
import { initialWorkFocus, reconcileWorkFocus } from './work/model.ts'
import type { WorkFocus, WorkListSettings } from './work/model.ts'
import { reduceComponentTasks, reduceWorkFocus } from './work/navigation.ts'
import { reduceTree } from './navigation-tree.ts'
import type { AnnotatedRelationship, ArchitectureFlow, Point, WorkItemDetails } from '../../types.ts'

export type ViewerFocus = 'architecture' | 'hierarchy' | 'details'
export type DetailsTab = 'what' | 'how' | 'tasks'
export type ViewerAction =
  | 'enter'
  | 'toggle-selection'
  | 'closer'
  | 'out'
  | Zoom
  | MapDirection
  | `pan-${MapDirection}`
  | 'tab'
  | 'toggle-details'
  | 'toggle-hierarchy'
  | 'toggle-profile'
  | 'toggle-keys'
  | 'toggle-history'
  | 'dismiss'
  | 'clear-action'
  | 'step-action'
  | 'toggle-work'

export interface ViewerState {
  zoom: Zoom
  /** The chosen element: the map lights it and the details describe it. */
  currentId?: string
  /** The element chosen at a closer zoom, while the box around it stands for it. */
  returnId?: string
  /** The size of the whole terminal. */
  screen: Size
  /** The cell of the map in the top left corner of its window. */
  camera: Point
  focus: ViewerFocus
  tree: TreeState
  /** The panes the reader keeps open. Others open while they are needed. */
  panes: PaneVisibility
  /** Rows beyond the selected link, or from the top in a plain reading view. */
  detailsScroll: number
  detailsTab: DetailsTab
  /** The project profile or the keys box, which lies over whatever the details pane showed before. */
  overlay?: DetailsOverlay
  /** The full record of one task is showing in the details pane; its details arrive from the work source. */
  taskRecord?: { id: string; row: number; details?: WorkItemDetails; diff?: TaskDiffPayload | null }
  /** The source outline of the selected component's Code files, read once per selection for the How tab. */
  codeStructure?: CodeStructureState
  /** A source file open read-only in the details pane at one line; its text arrives from the reader. */
  sourceView?: SourceViewState
  /** A task's modified file open as a unified diff in the details pane; the diff arrives from the reader. */
  diffView?: DiffViewState
  /** The focused authored flow or single relationship. */
  activeActionId?: string
  /** The flow reader owns details until an endpoint is inspected. */
  flowReading?: boolean
  /** Zero-based authored step; absent while the complete flow is shown. */
  actionStep?: number
  /** The relationship, task, file or reference under the details cursor. */
  actionCursor?: string
  search?: SearchState
  /** The current-branch revision list shown in the hierarchy pane. */
  history?: HistoryState
  /** The commit the viewer should show; absent means the live working tree. */
  revisionId?: string
  /** Present only while the terminal is using its task-focused side panes. */
  work?: WorkFocus
  workList?: WorkListSettings
}

/** The whole architecture, with nothing chosen and every pane folded. */
export function initialState(world: TerminalViewModel, screen: Size): ViewerState {
  return {
    zoom: openingZoom(world, screen),
    screen,
    camera: { x: 0, y: 0 },
    focus: 'architecture',
    tree: initialTree(),
    panes: { hierarchy: false, details: false },
    detailsScroll: 0,
    detailsTab: 'what',
    revisionId: world.revision?.id,
  }
}

/** The pickable command rows the details pane shows for its tab. */
export function detailsCommands(
  world: TerminalViewModel,
  state: Pick<ViewerState, 'currentId' | 'detailsTab'>,
): (AnnotatedRelationship | ArchitectureFlow)[] {
  if (state.currentId === undefined || state.detailsTab !== 'what') return []
  // A relationship pair is picked by its first relationship.
  const relationships = selectionPairs(world, state.currentId).map(pair => pair.relationships[0]!)
  return [...relationships, ...flowsThrough(state.currentId, world)]
}

function reduceMapNavigation(world: TerminalViewModel, current: ViewerState, action: ViewerAction): ViewerState {
  if (action === 'toggle-details' || action === 'toggle-hierarchy') return reducePaneKeys(world, current, action)
  if (action === 'toggle-keys') return toggleOverlay(current, 'keys')
  if (action === 'toggle-profile') return world.project === undefined ? current : toggleOverlay(current, 'profile')
  const handled = reduceOverlay(current, action)
    ?? (current.work === undefined ? undefined : reduceWorkFocus(world, current, action))
    ?? reduceShortcuts(world, current, action)
  if (handled !== undefined) return handled
  if (current.focus === 'architecture') return reduceMapKeys(world, current, action)
  if (action === 'dismiss') return { ...current, focus: 'architecture' }
  if (current.focus === 'hierarchy') return reduceTree(world, current, action)
  return reduceSelectionDetails(world, current, action)
}

/** The keys that mean something else in a pane. */
function reduceMapKeys(world: TerminalViewModel, current: ViewerState, action: ViewerAction): ViewerState {
  if (action === 'dismiss') return dismissOnMap(world, current)
  if (action === 'enter') return current.zoom === 'close-up' ? enterDetails(world, current) : zoomTo(world, current, nextZoom(current.zoom, 1))
  return isMapDirection(action) ? moveChosen(world, current, action) : current
}

/** Escape puts out everything that is lit. With nothing lit it leaves a revision. */
function dismissOnMap(world: TerminalViewModel, current: ViewerState): ViewerState {
  const isLit = current.currentId !== undefined || current.activeActionId !== undefined
  if (!isLit && world.revision !== undefined) return leaveRevision(current)
  return withChosen(world, clearFlow(current), { currentId: undefined })
}

function isMapDirection(action: ViewerAction): action is MapDirection {
  return action === 'up' || action === 'down' || action === 'left' || action === 'right'
}

function reduceShortcuts(world: TerminalViewModel, current: ViewerState, action: ViewerAction): ViewerState | undefined {
  if (action === 'toggle-work') {
    return {
      ...current, work: initialWorkFocus(world.work, current, current.workList), focus: 'hierarchy',
      panes: { hierarchy: true, details: true }, overlay: undefined, detailsScroll: 0, actionCursor: undefined,
    }
  }
  if (action === 'tab') {
    if (current.flowReading || current.focus !== 'details' || current.taskRecord || current.sourceView) return current
    const tabs = detailsTabs(world, current.currentId)
    if (tabs.length < 2) return current
    return { ...current, detailsTab: tabs[(tabs.indexOf(current.detailsTab) + 1) % tabs.length]!, detailsScroll: 0, actionCursor: undefined }
  }
  // A source is the only thing to read here that Escape closes: a task record and its diffs belong to Work focus.
  if (action === 'dismiss' && current.sourceView !== undefined) return { ...current, sourceView: undefined, detailsScroll: current.sourceView.returnScroll }
  return reduceFlowReading(world, current, action)
}

function reduceSelectionDetails(world: TerminalViewModel, current: ViewerState, action: ViewerAction): ViewerState {
  if (current.detailsTab === 'tasks' && current.taskRecord === undefined) return reduceComponentTasks(world, current, action)
  const commands = detailsCommands(world, current)
  const handled = reduceDetailsNavigation(world, current, action, commands.map(item => item.id))
  if (handled !== undefined) return handled
  if (action !== 'enter' && action !== 'toggle-selection') return current
  const picked = commands.find(item => item.id === current.actionCursor)
  if (picked === undefined) return current
  if ('steps' in picked) return toggleFlow(current, picked.id)
  if (shownFlow(world, current) !== undefined) return followRelationship(world, current, picked)
  const pickedId = pickedCommandId(world, current)
  if (action === 'enter' && picked.id === pickedId) return followRelationship(world, current, picked)
  return { ...current, activeActionId: pickedId === picked.id ? undefined : picked.id, actionStep: undefined }
}

/** The one terminal reducer: zooming and moving the map work everywhere, history owns its modal rules, and the rest goes to the map and the panes. */
export function reduceViewer(world: TerminalViewModel, state: ViewerState, action: ViewerAction): ViewerState {
  return reduceZoomAndPan(world, state, action)
    ?? reduceHistoryNavigation(world, state, action)
    ?? reduceMapNavigation(world, state, action)
}

/** The pane keys open and focus their pane, or fold it when already focused, which gives the keys to the map. */
function reducePaneKeys(
  world: TerminalViewModel,
  current: ViewerState,
  action: 'toggle-details' | 'toggle-hierarchy',
): ViewerState {
  const pane = action === 'toggle-details' ? 'details' : 'hierarchy'
  if (current.focus === pane) {
    const ended = pane === 'details' ? { overlay: undefined, flowReading: false } : {}
    return { ...current, ...ended, panes: { ...current.panes, [pane]: false }, focus: 'architecture' }
  }
  const state: ViewerState = pane === 'details' ? enterDetails(world, current) : { ...current, focus: pane }
  const cursor = state.tree.cursor ?? state.currentId
  return { ...state, panes: { ...state.panes, [pane]: true }, tree: { ...state.tree, cursor } }
}

/** Details that open describe the chosen element, the lit flow or the task. With none of them that is the system itself. */
function withSubject(world: TerminalViewModel, current: ViewerState): ViewerState {
  if (current.currentId !== undefined || current.work !== undefined) return current
  if (shownFlow(world, current) !== undefined) return { ...current, flowReading: true }
  const system = [...world.elements].sort(compareSemanticElements).find(element => element.kind === 'system' && !element.external)
  return system === undefined ? current : goToElement(world, current, system)
}

/**
 * The peer a relationship row names becomes the selection, and the relationship stays lit. A details command exists only
 * while an element is selected, and a relationship command is its pair's first relationship.
 */
function followRelationship(world: TerminalViewModel, current: ViewerState, relationship: AnnotatedRelationship): ViewerState {
  const pair = selectionPairs(world, current.currentId!).find(candidate => candidate.relationships[0]!.id === relationship.id)!
  return goToElement(world, current, elementsById(world).get(pair.peerId)!, { actionCursor: undefined, activeActionId: current.activeActionId })
}

/** A click on a hierarchy row: the cursor lands there and Enter follows. */
export function clickTreeRow(world: TerminalViewModel, state: ViewerState, id: string): ViewerState {
  return reduceViewer(world, { ...state, focus: 'hierarchy', tree: { ...state.tree, cursor: id } }, 'enter')
}

/** The details get the keys, with the cursor on the lit relationship or flow, else where it was. */
function enterDetails(world: TerminalViewModel, current: ViewerState): ViewerState {
  const state = withSubject(world, current)
  return { ...state, focus: 'details', actionCursor: pickedCommandId(world, state) ?? state.actionCursor }
}

/**
 * The state on a newly read architecture. What is no longer there is no longer chosen, lit or found, and what was read
 * from another revision goes. Anything new in the state that names a part of the architecture needs a line here.
 */
export function withNewWorld(
  before: TerminalViewModel,
  next: TerminalViewModel,
  state: ViewerState,
  architectureSearch: ArchitectureSearch,
): ViewerState {
  const elements = elementsById(next)
  const isGone = (id: string | undefined): boolean => id !== undefined && !elements.has(id)
  const { search, currentId, returnId, flowReading } = state
  const sameRevision = before.revision?.id === next.revision?.id
  const read: ViewerState = {
    ...state,
    // The first elements of an empty project open the map anew.
    zoom: before.elements.length === 0 ? openingZoom(next, state.screen) : state.zoom,
    returnId: isGone(returnId) ? undefined : returnId,
    search: search && { ...search, before: withNewWorld(before, next, search.before, architectureSearch) },
    work: next.revision === undefined ? reconcileWorkFocus(next.work, state.work) : undefined,
    revisionId: next.revision?.id,
    ...(sameRevision ? {} : { taskRecord: undefined, sourceView: undefined, diffView: undefined, codeStructure: undefined }),
  }
  const chosen = isGone(currentId) ? withChosen(next, read, { currentId: undefined, flowReading }) : read
  return searchAgain(next, architectureSearch, keepLit(next, chosen))
}
