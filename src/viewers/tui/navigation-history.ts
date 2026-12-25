import type { GitRevision } from '../../history/revisions.ts'
import type { TerminalViewModel } from './model.ts'
import type { ViewerAction, ViewerState } from './navigation.ts'
import { closeWork } from './work/model.ts'

/** The open list of the commits that changed the architecture. */
export interface HistoryState {
  /** Newest first. Absent until the list is asked for, and null while it is read. */
  revisions?: readonly GitRevision[] | null
  cursor: number
  /** The commits that Groma could not read when the reader tried to open them. */
  unsupported: ReadonlySet<string>
}

function openHistory(current: ViewerState): ViewerState {
  return {
    ...closeWork(current),
    history: { cursor: 0, unsupported: new Set() },
    focus: 'hierarchy',
    overlay: undefined,
    detailsScroll: 0,
    actionCursor: undefined,
  }
}

const closeHistory = (current: ViewerState): ViewerState => ({ ...current, history: undefined, focus: 'architecture' })

/** The list was read. Its cursor starts on the shown commit, or on the newest one from the working tree. */
export function withRevisions(current: ViewerState, revisions: readonly GitRevision[]): ViewerState {
  const { history, revisionId } = current
  if (history === undefined) return current
  const cursor = Math.max(0, revisions.findIndex(({ id }) => id === revisionId))
  return { ...current, history: { ...history, revisions, cursor } }
}

/** Asks for a commit. The list stays open until the map shows the commit, because Groma may not be able to read it. */
function chooseRevision(world: TerminalViewModel, current: ViewerState, history: HistoryState, cursor: number): ViewerState {
  const revision = history.revisions?.[cursor]
  if (revision === undefined || history.unsupported.has(revision.id)) return current
  const wanted: ViewerState = { ...current, revisionId: revision.id, history: { ...history, cursor } }
  return revision.id === world.revision?.id ? closeHistory(wanted) : wanted
}

/** The wanted commit cannot be read: the map stays at what it shows, and the list marks the commit. */
export function refuseRevision(world: TerminalViewModel, current: ViewerState): ViewerState {
  const { history, revisionId } = current
  const kept: ViewerState = { ...current, revisionId: world.revision?.id }
  if (history === undefined || revisionId === undefined) return kept
  return { ...kept, history: { ...history, unsupported: new Set([...history.unsupported, revisionId]) } }
}

function reduceOpenHistory(
  world: TerminalViewModel,
  current: ViewerState,
  history: HistoryState,
  action: ViewerAction,
): ViewerState {
  if (action === 'toggle-history' || action === 'dismiss') return closeHistory(current)
  if (action === 'up' || action === 'down') {
    const last = Math.max(0, (history.revisions?.length ?? 1) - 1)
    const step = action === 'down' ? 1 : -1
    return { ...current, history: { ...history, cursor: Math.max(0, Math.min(last, history.cursor + step)) } }
  }
  if (action === 'enter') return chooseRevision(world, current, history, history.cursor)
  return current
}

/** Returns to the live architecture. */
export function leaveRevision(current: ViewerState): ViewerState {
  return { ...current, revisionId: undefined, actionCursor: undefined, detailsScroll: 0 }
}

/** The map shows another commit, or the working tree again. An open list of commits or tasks closes, and so do the files in the details. */
export function onOtherRevision(current: ViewerState): ViewerState {
  const hasList = current.history !== undefined || current.work !== undefined
  return {
    ...closeWork(current),
    history: undefined,
    focus: hasList ? 'architecture' : current.focus,
    taskRecord: undefined,
    sourceView: undefined,
    diffView: undefined,
    codeStructure: undefined,
    detailsScroll: 0,
  }
}

/** Opens the revision list, moves in it, asks for one commit, or closes it. A revision has no tasks. */
export function reduceHistoryNavigation(
  world: TerminalViewModel,
  current: ViewerState,
  action: ViewerAction,
): ViewerState | undefined {
  if (current.history !== undefined) return reduceOpenHistory(world, current, current.history, action)
  if (action === 'toggle-history') return openHistory(current)
  return action === 'toggle-work' && world.revision !== undefined ? current : undefined
}

/** A clicked history row chooses the same revision as keyboard Enter. */
export function clickHistoryRevision(world: TerminalViewModel, current: ViewerState, revisionId: string): ViewerState {
  const { history } = current
  const row = history?.revisions?.findIndex(({ id }) => id === revisionId)
  return history === undefined || row === undefined ? current : chooseRevision(world, current, history, row)
}
