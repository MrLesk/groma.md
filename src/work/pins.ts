import type { ArchitectureFlow, ArchitectureGraph, WorkItem, WorkSnapshot } from '../types.ts'
import { sourceIndex } from '../source-index.ts'
import { localTaskId, qualifySupergraphId, taskLabelFor } from '../supergraph-id.ts'

/** Eight hues that read on paper and on dark paper; the brand green stays out of it for the checkmark and the selection. */
export const PIN_COLOURS = ['#E0685E', '#2F9ED6', '#8B5CF6', '#E8A317', '#1BA39C', '#D6409F', '#6B8E23', '#FF7A1A']

/** One assignee on one task, or one generic marker for an unassigned task, standing on the element the task touched last. */
export interface WorkPin {
  /** `${assignee ?? 'task'} ${taskId}`: one pin per assignee-task pair, or one per unassigned task. */
  key: string
  assignee: string | null
  taskId: string
  taskLabel: string
  title: string
  status: string
  /** True for the configured default status: future work shown with draft treatment. */
  draft: boolean
  terminal: boolean
  done: number
  total: number
  /** Representation id of the element the pin stands on. */
  elementId: string
  colour: string
}

/** Two letters of the handle, for the badge. */
export function monogram(assignee: string): string {
  return assignee.replace(/^@/, '').slice(0, 2).toUpperCase()
}

const taskNumber = (item: WorkItem): number => Number.parseFloat(localTaskId(item.id, item.projectKey).replace(/^\D+/, ''))

function mapFile(item: WorkItem, original: string): string {
  const current = item.renamedFiles?.[original]
  const file = typeof current === 'string' ? current : original
  return item.projectKey && item.projectKey !== 'root' ? `${item.projectKey}/${file}` : file
}

/** A task saves IDs local to its own project; the combined map qualifies a mounted project's IDs with its key. */
function mapId(item: WorkItem, localId: string): string {
  return item.projectKey && item.projectKey !== 'root' ? qualifySupergraphId(item.projectKey, localId) : localId
}

/** Match one saved reference against this project's IDs and exact source paths. */
export function resolveTaskReference(item: WorkItem, reference: string, world: Pick<ArchitectureGraph, 'elements'>) {
  const index = sourceIndex(world.elements)
  const local = index.resolve(mapId(item, reference)) ?? index.owner(mapFile(item, reference))
  if (local) return local
  // Actors with the same ID share one identity across the combined map.
  const shared = index.resolve(reference)
  return shared?.kind === 'actor' ? shared : undefined
}

/** Match one saved reference against this project's flow IDs. A flow has no single element, so it places no pin. */
export function resolveTaskFlow(item: WorkItem, reference: string, world: Pick<ArchitectureGraph, 'flows'>): ArchitectureFlow | undefined {
  const id = mapId(item, reference)
  return world.flows.find(flow => flow.id === id)
}

/** The elements a task touches, each once: those whose code holds one of its modified files, newest file first, then those it references. */
export function touchedElements(item: WorkItem, world: Pick<ArchitectureGraph, 'elements'>): string[] {
  const index = sourceIndex(world.elements)
  const ids = [
    ...[...item.modifiedFiles].reverse().map(file => index.owner(mapFile(item, file))?.representationId),
    ...item.references.map(reference => resolveTaskReference(item, reference, world)?.representationId),
  ]
  return [...new Set(ids.filter((id): id is string => id !== undefined))]
}

export type WorkStage = 'todo' | 'progress' | 'done'

/** What the status of a task means: the default one is still to do, and the last one is done. */
export function stageOf({ statuses, defaultStatus }: Pick<WorkSnapshot, 'statuses' | 'defaultStatus'>, { status }: WorkItem): WorkStage {
  if (status === defaultStatus) return 'todo'
  return status === statuses.at(-1) ? 'done' : 'progress'
}

export interface ElementWorkGroup {
  stage: WorkStage
  items: WorkItem[]
}

/** Tasks touching one exact architecture element, grouped by configured workflow meaning. */
export function elementWorkGroups(
  work: WorkSnapshot,
  elementId: string,
  world: Pick<ArchitectureGraph, 'elements'>,
): ElementWorkGroup[] {
  const grouped: Record<WorkStage, WorkItem[]> = { todo: [], progress: [], done: [] }
  for (const item of work.items) {
    if (touchedElements(item, world).includes(elementId)) grouped[stageOf(work, item)].push(item)
  }
  return (['todo', 'progress', 'done'] as const)
    .filter(stage => grouped[stage].length > 0)
    .map(stage => ({ stage, items: grouped[stage] }))
}

/**
 * Pins for the available work: one per assignee and task, or one generic pin
 * for an unassigned task, standing on the first element the task touches; a
 * task that touches no element has no pin. Colours follow the pins in task
 * order, so every visible marker differs.
 */
export function pinsOf(
  items: readonly WorkItem[],
  world: Pick<ArchitectureGraph, 'elements'>,
  terminalStatus: string | undefined,
  defaultStatus?: string,
): WorkPin[] {
  const pins: WorkPin[] = []
  const labelFor = taskLabelFor(items)
  for (const item of [...items].sort((a, b) => taskNumber(a) - taskNumber(b))) {
    const elementId = touchedElements(item, world)[0]
    if (elementId === undefined) continue
    const assignees = item.assignees.length === 0 ? [null] : item.assignees
    for (const assignee of assignees) {
      pins.push({
        key: `${assignee ?? 'task'} ${item.id}`,
        assignee,
        taskId: item.id,
        taskLabel: labelFor(item),
        title: item.title,
        status: item.status,
        draft: item.status === defaultStatus,
        terminal: item.status === terminalStatus,
        done: item.acceptanceCriteriaCompleted,
        total: item.acceptanceCriteriaCount,
        elementId,
        colour: PIN_COLOURS[pins.length % PIN_COLOURS.length]!,
      })
    }
  }
  return pins
}
