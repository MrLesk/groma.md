import { resolveTaskFlow, resolveTaskReference } from '../../work/pins.ts'
import type { CodeFile } from '../source/structure.ts'
import { openFlow } from './flow-navigation.ts'
import type { TerminalViewModel } from './model.ts'
import type { ViewerAction, ViewerFocus, ViewerState } from './navigation.ts'
import { goToElement } from './navigation-selection.ts'
import { viewerTheme } from './atoms/theme.ts'
import { detailsContentWidth } from './layout.ts'
import { closeWork } from './work/model.ts'
import { outlineRowKey, outlineSymbols, taskRecordView } from './panes/details.ts'

export interface CodeStructureState {
  elementId: string
  files: CodeFile[]
}

export interface SourceViewState {
  file: string
  line: number
  returnScroll: number
  text?: string
}

export interface DiffViewState {
  file: string
}

/** What lies over the details, and the pane that had the keys before. */
export interface DetailsOverlay {
  shows: 'profile' | 'keys'
  before: ViewerFocus
}

type OutlineState = Pick<ViewerState, 'currentId' | 'detailsTab' | 'codeStructure'>

/** An outline row the details cursor can stop on, with the source line Enter opens. */
interface OutlineStop {
  key: string
  file: string
  line: number
}

/** Every outline row of the How tab, in the order the pane draws them. */
function outlineStops(state: OutlineState): OutlineStop[] {
  const structure = state.codeStructure
  if (state.detailsTab !== 'how' || structure === undefined || structure.elementId !== state.currentId) return []
  // readCodeStructure returns files in the component's Code order, the order the pane draws them.
  return structure.files.flatMap(file => outlineSymbols(file)
    .map((symbol, row) => ({ key: outlineRowKey(file.file, row), file: file.file, line: symbol.line })))
}

/** The details cursor keys of the How tab's outline rows, in authored order. */
export function outlineStopKeys(state: OutlineState): string[] {
  return outlineStops(state).map(stop => stop.key)
}

/** Opens the profile or the keys box, one in place of the other, or closes it and gives the keys back to the pane that had them. */
export function toggleOverlay(current: ViewerState, shows: DetailsOverlay['shows']): ViewerState {
  const { overlay } = current
  if (overlay?.shows === shows) return { ...current, overlay: undefined, focus: overlay.before, detailsScroll: 0 }
  return { ...current, overlay: { shows, before: overlay?.before ?? current.focus }, focus: 'details', detailsScroll: 0 }
}

/** While the profile or the keys box lies over the details, Escape closes it, and it has the keys of the details: the arrows scroll it. */
export function reduceOverlay(current: ViewerState, action: ViewerAction): ViewerState | undefined {
  if (current.overlay === undefined) return undefined
  if (action === 'dismiss') return toggleOverlay(current, current.overlay.shows)
  if (current.focus !== 'details' || action === 'toggle-work') return undefined
  return action === 'up' || action === 'down' ? scrollDetails(current, action === 'down' ? 1 : -1) : current
}

function scrollDetails(current: ViewerState, step: 1 | -1): ViewerState {
  return { ...current, detailsScroll: Math.max(0, current.detailsScroll + step) }
}

/** Cursor stops in the selected element's details. */
function detailsStops(
  state: ViewerState,
  commandIds: readonly string[],
): string[] {
  if (state.sourceView !== undefined || state.diffView !== undefined) return []
  return [...outlineStopKeys(state), ...commandIds]
}

/** Reads records, moves other details cursors, and opens sources, diffs or references. */
export function reduceDetailsNavigation(
  world: TerminalViewModel,
  current: ViewerState,
  action: ViewerAction,
  commandIds: readonly string[],
): ViewerState | undefined {
  if (current.taskRecord !== undefined && current.diffView === undefined) {
    if (action === 'up' || action === 'down') return moveRecordCursor(world, current, action === 'down' ? 1 : -1)
    return action === 'enter' ? openTaskRow(world, current) : undefined
  }
  const stops = detailsStops(current, commandIds)
  if (action === 'up' || action === 'down') {
    return moveDetailsCursor(current, stops, action === 'down' ? 1 : -1)
  }
  return action === 'enter' ? openDetailsCursor(current) : undefined
}

/** Read each rendered row, selecting a link only when its row is reached. */
function recordContent(world: TerminalViewModel, current: ViewerState) {
  const item = world.work?.items.find(item => item.id === current.taskRecord?.id)
  return item === undefined ? undefined : taskRecordView(viewerTheme(), item, current.taskRecord?.details, detailsContentWidth(current), current.taskRecord?.row, current.taskRecord?.diff?.files)
}

function moveRecordCursor(world: TerminalViewModel, current: ViewerState, step: 1 | -1): ViewerState {
  const content = recordContent(world, current)
  if (content === undefined) return current
  const row = Math.max(0, Math.min(content.lines.length - 1, current.taskRecord!.row + step))
  return { ...current, taskRecord: { ...current.taskRecord!, row } }
}

/** The reading row is the only authority for which task file or reference Enter opens. */
function openTaskRow(world: TerminalViewModel, current: ViewerState): ViewerState {
  const record = current.taskRecord!
  const link = recordContent(world, current)?.links[record.row]
  if (link === undefined) return current
  if ('file' in link) return { ...current, diffView: { file: link.file }, detailsScroll: 0 }
  const task = world.work?.items.find(item => item.id === record.id)
  if (task === undefined) return current
  const element = resolveTaskReference(task, link.reference, world)
  if (element !== undefined) {
    return goToElement(world, closeWork(current), element, { actionCursor: undefined, focus: 'architecture' })
  }
  const flow = resolveTaskFlow(task, link.reference, world)
  return flow === undefined ? current : openFlow(current, flow.id)
}

function moveDetailsCursor(current: ViewerState, stops: readonly string[], step: 1 | -1): ViewerState {
  const index = stops.indexOf(current.actionCursor ?? '')
  if (stops.length === 0 || (index === stops.length - 1 && (step > 0 || current.detailsScroll > 0))) {
    return scrollDetails(current, step)
  }
  const next = index < 0
    ? (step > 0 ? 0 : stops.length - 1)
    : Math.max(0, Math.min(stops.length - 1, index + step))
  return { ...current, actionCursor: stops[next], detailsScroll: 0 }
}

function openDetailsCursor(
  current: ViewerState,
): ViewerState | undefined {
  const stop = outlineStops(current).find(candidate => candidate.key === current.actionCursor)
  if (stop === undefined) return undefined
  return {
    ...current,
    sourceView: { file: stop.file, line: stop.line, returnScroll: current.detailsScroll },
    detailsScroll: Math.max(0, stop.line - 3),
  }
}
