import type { WorkItem } from '@groma/work-source'

export const SUPERGRAPH_SEPARATOR = '::'

/** Combined maps qualify task IDs with a single colon. Git and Backlog use the local ID. */
export function localTaskId(id: string, projectKey: string | undefined): string {
  return projectKey && id.startsWith(`${projectKey}:`) ? id.slice(projectKey.length + 1) : id
}

/** Keep labels and Markdown mentions short only when the local ID identifies one task. */
export function taskLabelFor(items: readonly WorkItem[]): (item: WorkItem) => string {
  const counts = new Map<string, number>()
  for (const item of items) {
    const local = localTaskId(item.id, item.projectKey)
    counts.set(local, (counts.get(local) ?? 0) + 1)
  }
  return item => {
    const local = localTaskId(item.id, item.projectKey)
    return counts.get(local) === 1 ? local : item.id
  }
}

export function qualifySupergraphId(projectKey: string, localId: string): string {
  return `${projectKey}${SUPERGRAPH_SEPARATOR}${localId}`
}

export function sliceQualifiedId(sliceKey: string, localId: string): string {
  return sliceKey === 'root' ? localId : qualifySupergraphId(sliceKey, localId)
}

/** The combined-map ID of a project's element: an actor is shared under its own ID, every other element takes its key. */
export function mapSliceElementId(
  sliceKey: string,
  elementByLocalId: ReadonlyMap<string, { readonly id: string; readonly kind: string }>,
  localId: string,
): string {
  const element = elementByLocalId.get(localId)
  if (element?.kind === 'actor') return element.id
  return sliceQualifiedId(sliceKey, localId)
}

/** A file on the combined map: `<key>/<path>` in a mounted project, the path itself in the opened root. */
export function sliceQualifiedFile(sliceKey: string, file: string): string {
  return sliceKey === 'root' ? file : `${sliceKey}/${file}`
}

/** The ID a map draws for `id`: the shared system that a shared reference puts in its place, else `id` itself. */
export function shownId(replacedBy: ReadonlyMap<string, string>, id: string): string {
  return replacedBy.get(id) ?? id
}

export function splitSupergraphId(id: string): { projectKey?: string; localId: string } {
  const index = id.indexOf(SUPERGRAPH_SEPARATOR)
  if (index === -1) return { localId: id }
  return {
    projectKey: id.slice(0, index),
    localId: id.slice(index + SUPERGRAPH_SEPARATOR.length),
  }
}
