import type { WorkItem } from '@groma/work-source'
import type { ArchitectureElement, LinkedGromaProject } from './types.ts'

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

/** Addresses a stored row on a combined map. People share their ID, other elements and files take the project's key. */
export function sliceEndpoint(key: string, elements: readonly Pick<ArchitectureElement, 'id' | 'kind'>[]) {
  const byId = new Map(elements.map(element => [element.id, element]))
  return (endpoint: string): string => {
    const element = byId.get(endpoint)
    if (element === undefined) return sliceQualifiedFile(key, endpoint)
    return element.kind === 'actor' ? endpoint : sliceQualifiedId(key, endpoint)
  }
}

/** A file on the combined map: `<key>/<path>` in a mounted project, the path itself in the opened root. */
export function sliceQualifiedFile(sliceKey: string, file: string): string {
  return sliceKey === 'root' ? file : `${sliceKey}/${file}`
}

/** Each combined map interprets external references against the projects it mounts. */
export class ExternalVisibility {
  /** References to mounted internal systems hide the placeholder and its connections. */
  readonly suppressed = new Set<string>()
  /** Explicit references to a shared external system move the connections to that system. */
  readonly shared = new Map<string, string>()
  readonly linked = new Map<string, LinkedGromaProject>()

  /** Only the arrow moves. Stored links and the IDs of parts a draft changes keep their original meaning. */
  connection(source: string, target: string) {
    if (this.suppressed.has(source) || this.suppressed.has(target)) return
    const from = this.shared.get(source) ?? source
    const to = this.shared.get(target) ?? target
    // Sharing can collapse a step. An actual self-link in a document still goes through validation.
    if (from === to && source !== target) return
    return { source: from, target: to }
  }
}

export function splitSupergraphId(id: string): { projectKey?: string; localId: string } {
  const index = id.indexOf(SUPERGRAPH_SEPARATOR)
  if (index === -1) return { localId: id }
  return {
    projectKey: id.slice(0, index),
    localId: id.slice(index + SUPERGRAPH_SEPARATOR.length),
  }
}
