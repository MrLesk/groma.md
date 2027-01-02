import type { PaneVisibility } from '../layout.ts'
import type { WorkItem, WorkItemDetails, WorkSnapshot } from '../../../types.ts'
import { stageOf, touchedElements, type WorkStage } from '../../../work/pins.ts'
import { toggleWorkStatus, workStatusFilters } from '../../../work/status-filter.ts'
import type { TaskMark } from '../map/drawing/marks.ts'
import type { MapLayout } from '../map/layout/layout.ts'
import type { TerminalViewModel } from '../model.ts'
import type { ViewerState } from '../navigation.ts'

export interface WorkPresentationSnapshot {
  panes: PaneVisibility
  detailsScroll: number
  actionCursor?: string
}

export type WorkSelection =
  | { state: 'waiting' }
  | { state: 'selected'; taskId: string }
  | { state: 'status'; status: string }
  | { state: 'cleared' }

export interface WorkListSettings {
  /** List expansion is independent of which statuses show on the map. */
  expanded?: string[]
  shown: string[]
}

export interface WorkFocus extends WorkListSettings {
  selection: WorkSelection
  /** The selected task's description comes from a single record read, shared with Enter. */
  preview?: WorkItemDetails
  before: WorkPresentationSnapshot
}

/** One line of the Work focus list: a status header, a toggle when a task of that status touches an element, or a task. */
export type WorkRow =
  | { kind: 'status'; status: string; count: number; toggle: boolean; expanded: boolean }
  | { kind: 'task'; item: WorkItem }

export interface WorkGroup {
  status: string
  items: WorkItem[]
}

const itemsOf = (work: WorkSnapshot | undefined): WorkItem[] => work?.items ?? []

function initialExpandedStatuses(work: WorkSnapshot): string[] {
  const terminal = work.statuses.at(-1)
  return work.statuses.filter(status => status !== work.defaultStatus && status !== terminal)
}

export function workGroups(work: WorkSnapshot | undefined): WorkGroup[] {
  const items = itemsOf(work)
  if (items.length === 0) return []
  const configured = work?.statuses ?? []
  const terminal = configured.at(-1)
  const active = configured.filter(status => status !== work?.defaultStatus && status !== terminal)
  const order = [work?.defaultStatus, ...active, terminal].filter((status): status is string => {
    return status !== undefined && items.some(item => item.status === status)
  })
  for (const item of items) {
    if (!order.includes(item.status)) order.push(item.status)
  }
  return order.map(status => ({
    status,
    items: items.filter(item => item.status === status),
  }))
}

export function selectedWorkItem(
  work: WorkSnapshot | undefined,
  focus: WorkFocus | undefined,
): WorkItem | undefined {
  const taskId = selectedWorkId(focus)
  return taskId === undefined ? undefined : itemsOf(work).find(item => item.id === taskId)
}

export function selectedWorkId(focus: WorkFocus | undefined): string | undefined {
  return focus?.selection.state === 'selected' ? focus.selection.taskId : undefined
}

/** The statuses with a task that touches an element: the ones worth a toggle. */
export function mappedStatuses(model: TerminalViewModel): string[] {
  const mapped = new Set(itemsOf(model.work).filter(item => touchedElements(item, model).length > 0).map(item => item.status))
  return (model.work?.statuses ?? []).filter(status => mapped.has(status))
}

/** The statuses whose tasks show: the focus's choice, or at first every configured status but the default and final ones. */
export function shownStatuses(model: TerminalViewModel, focus: WorkListSettings | undefined): string[] {
  const work = model.work
  if (work === undefined) return []
  return focus?.shown ?? workStatusFilters(work.statuses, work.defaultStatus, []).enabled
}

export function initialWorkFocus(
  work: WorkSnapshot | undefined,
  before: WorkPresentationSnapshot,
  settings?: WorkListSettings,
): WorkFocus {
  const defaults = work === undefined ? [] : workStatusFilters(work.statuses, work.defaultStatus, []).enabled
  const expanded = settings?.expanded ?? (work === undefined ? [] : initialExpandedStatuses(work))
  const groups = workGroups(work)
  const taskId = groups.filter(group => expanded.includes(group.status)).flatMap(group => group.items)[0]?.id
  return {
    selection: taskId !== undefined ? { state: 'selected', taskId } : groups[0] === undefined ? { state: 'waiting' } : { state: 'status', status: groups[0].status },
    before,
    expanded,
    shown: settings?.shown ?? defaults,
  }
}

/** Ends Work focus. The panes and the details are as before it, and the list keeps its open and its shown statuses. */
export function closeWork(current: ViewerState): ViewerState {
  const { work } = current
  if (work === undefined) return current
  return {
    ...current,
    work: undefined,
    workList: { shown: work.shown, expanded: work.expanded },
    panes: work.before.panes,
    detailsScroll: work.before.detailsScroll,
    actionCursor: work.before.actionCursor,
    taskRecord: undefined,
    diffView: undefined,
  }
}

/** The Work focus list: each status with its count and, when it is a toggle, then its tasks. */
export function workRows(model: TerminalViewModel, settings?: WorkListSettings, elementId?: string): WorkRow[] {
  const toggles = new Set(mappedStatuses(model))
  const expanded = settings?.expanded ?? shownStatuses(model, undefined)
  const work = model.work === undefined ? undefined : { ...model.work, items: model.work.items.filter(item => elementId === undefined || touchedElements(item, model).includes(elementId)) }
  return workGroups(work).flatMap(group => {
    const open = expanded.includes(group.status)
    return [
      { kind: 'status' as const, status: group.status, count: group.items.length, toggle: toggles.has(group.status), expanded: open },
      ...(open ? group.items.map(item => ({ kind: 'task' as const, item })) : []),
    ]
  })
}

export const workRowId = (row: WorkRow): string => row.kind === 'task' ? row.item.id : `status:${row.status}`

export function workRowSelection(row: WorkRow): WorkSelection {
  return row.kind === 'task' ? { state: 'selected', taskId: row.item.id } : { state: 'status', status: row.status }
}

/** Folding a task's parent returns the cursor to that header. */
export function foldWorkStatus(model: TerminalViewModel, focus: WorkFocus, status: string, open: boolean): WorkFocus {
  const expanded = new Set(focus.expanded ?? shownStatuses(model, undefined))
  if (open) expanded.add(status)
  else expanded.delete(status)
  const selected = selectedWorkItem(model.work, focus)
  return { ...focus, expanded: [...expanded], selection: !open && selected?.status === status ? { state: 'status', status } : focus.selection }
}

function rowIndex(rows: readonly WorkRow[], selection: WorkSelection): number {
  return rows.findIndex(row => selection.state === 'selected'
    ? row.kind === 'task' && row.item.id === selection.taskId
    : selection.state === 'status' && row.kind === 'status' && row.status === selection.status)
}

/** Up and Down walk the list, statuses and tasks alike. */
export function moveWorkFocus(model: TerminalViewModel, focus: WorkFocus, step: -1 | 1, elementId?: string): WorkFocus {
  const rows = workRows(model, focus, elementId)
  if (rows.length === 0) return { ...focus, selection: { state: 'cleared' } }
  const current = rowIndex(rows, focus.selection)
  const row = rows[current < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, current + step))]!
  return { ...focus, selection: workRowSelection(row) }
}

/** Shows or hides one status's tasks on the map. */
export function toggleShownStatus(focus: WorkFocus, status: string): WorkFocus {
  return { ...focus, shown: toggleWorkStatus({ available: [], enabled: focus.shown }, status).enabled }
}

export function reconcileWorkFocus(
  work: WorkSnapshot | undefined,
  focus: WorkFocus | undefined,
): WorkFocus | undefined {
  if (focus === undefined) return undefined
  if (focus.selection.state === 'cleared' || focus.selection.state === 'status') return focus
  const task = selectedWorkItem(work, focus)
  if (focus.selection.state === 'selected') {
    return task === undefined ? { ...focus, selection: { state: 'cleared' } } : focus
  }
  return initialWorkFocus(work, focus.before)
}

/** Of several tasks at one place, the one whose stage comes first here gives the mark. */
const STAGES: readonly WorkStage[] = ['progress', 'todo', 'done']

/**
 * The task mark on every box and name of the map that a task touches, counting only the shown statuses. Work on an
 * element that a zoom does not draw stands on the box around it. The selected task gives the mark of its places.
 */
export function taskMarks(
  model: TerminalViewModel,
  { places }: MapLayout,
  focus: WorkFocus | undefined,
  settings?: WorkListSettings,
): TaskMark[] {
  const { work } = model
  if (work === undefined) return []
  const selected = selectedWorkId(focus)
  const shown = new Set(shownStatuses(model, focus ?? settings))
  const byPlace = new Map<string, WorkItem[]>()
  for (const item of workGroups(work).flatMap(group => group.items).filter(item => shown.has(item.status))) {
    for (const key of new Set(touchedElements(item, model).map(id => places.get(id)!.key))) {
      byPlace.set(key, [...(byPlace.get(key) ?? []), item])
    }
  }
  return [...byPlace].map(([key, items]) => {
    const byStage = items.toSorted((a, b) => STAGES.indexOf(stageOf(work, a)) - STAGES.indexOf(stageOf(work, b)))
    const item = items.find(({ id }) => id === selected) ?? byStage[0]!
    return { key, taskId: item.id, others: items.length - 1, stage: stageOf(work, item), selected: item.id === selected }
  })
}
