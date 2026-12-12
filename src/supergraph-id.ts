export const SUPERGRAPH_SEPARATOR = '::'

/** Repeated task IDs use a single colon on the map. Both Git and Backlog need the local ID. */
export function localTaskId(id: string, projectKey: string | undefined): string {
  return projectKey && id.startsWith(`${projectKey}:`) ? id.slice(projectKey.length + 1) : id
}

export function qualifySupergraphId(projectKey: string, localId: string): string {
  return `${projectKey}${SUPERGRAPH_SEPARATOR}${localId}`
}

export function sliceQualifiedId(sliceKey: string, localId: string): string {
  return sliceKey === 'root' ? localId : qualifySupergraphId(sliceKey, localId)
}

export function splitSupergraphId(id: string): { projectKey?: string; localId: string } {
  const index = id.indexOf(SUPERGRAPH_SEPARATOR)
  if (index === -1) return { localId: id }
  return {
    projectKey: id.slice(0, index),
    localId: id.slice(index + SUPERGRAPH_SEPARATOR.length),
  }
}
