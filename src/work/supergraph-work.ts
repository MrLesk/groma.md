import {
  EMPTY_WORK_SNAPSHOT,
  type WorkItem,
  type WorkItemDetails,
  type WorkSnapshot,
  type WorkSource,
} from '@groma/work-source'

import type { ProjectTree } from '../project-discovery.ts'
import { qualifySupergraphId } from '../supergraph.ts'

function authHeaders(token: string | undefined): HeadersInit {
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function streamHostedEvents(
  baseUrl: string,
  repositoryRoot: string,
  token: string | undefined,
  signal: AbortSignal,
  onChange: () => void,
): Promise<boolean> {
  const url = new URL(`${baseUrl.replace(/\/$/, '')}/events`)
  url.searchParams.set('root', repositoryRoot)
  const response = await fetch(url, { headers: authHeaders(token), signal })
  if (!response.ok || !response.body) return false
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return true
    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n\n')
    buffer = parts.pop() ?? ''
    if (parts.some(chunk => chunk.includes('data:'))) onChange()
  }
}

/**
 * Connects to a host Backlog server when `GROMA_WORK_URL` is provided in the environment, avoiding nested `backlog`
 * CLI subprocesses when Groma runs embedded inside Backlog Web UI.
 */
export function hostedWorkSourceFromEnv(repositoryRoot: string): WorkSource | undefined {
  const baseUrl = process.env.GROMA_WORK_URL?.trim()
  if (!baseUrl) return undefined
  const token = process.env.GROMA_WORK_TOKEN?.trim()

  return {
    async read(): Promise<WorkSnapshot> {
      const url = new URL(baseUrl)
      url.searchParams.set('root', repositoryRoot)
      const response = await fetch(url, { headers: authHeaders(token) })
      if (!response.ok) return EMPTY_WORK_SNAPSHOT
      return await response.json() as WorkSnapshot
    },
    async readItem(id: string): Promise<WorkItemDetails> {
      const url = new URL(`${baseUrl.replace(/\/$/, '')}/item`)
      url.searchParams.set('root', repositoryRoot)
      url.searchParams.set('id', id)
      const response = await fetch(url, { headers: authHeaders(token) })
      if (!response.ok) throw new Error(`Task ${id} not found`)
      return await response.json() as WorkItemDetails
    },
    watch(onChange: () => void) {
      const controller = new AbortController()
      let stopped = false
      void (async () => {
        while (!stopped) {
          const ok = await streamHostedEvents(baseUrl, repositoryRoot, token, controller.signal, onChange).catch(() => false)
          if (!ok && stopped) break
          if (!stopped) await new Promise(resolve => setTimeout(resolve, 1000))
        }
      })()
      return {
        async close() {
          stopped = true
          controller.abort()
        },
      }
    },
  }
}

interface SliceWork {
  key: string
  snapshot: WorkSnapshot
  source: WorkSource
}

function qualifySliceItem(sliceKey: string, item: WorkItem, disambiguateId: boolean): WorkItem {
  return {
    ...item,
    id: disambiguateId ? `${sliceKey}:${item.id}` : item.id,
    modifiedFiles: item.modifiedFiles.map(file => `${sliceKey}/${file}`),
    references: item.references.flatMap(ref => [qualifySupergraphId(sliceKey, ref), `${sliceKey}/${ref}`]),
  }
}

function mergeSupergraphSnapshots(
  slices: readonly SliceWork[],
): { snapshot: WorkSnapshot; owners: Map<string, { source: WorkSource; rawId: string }> } {
  const owners = new Map<string, { source: WorkSource; rawId: string }>()
  const activeSlices = slices.filter(slice => slice.snapshot.statuses.length > 0)
  if (activeSlices.length === 0) return { snapshot: EMPTY_WORK_SNAPSHOT, owners }

  const idCounts = new Map<string, number>()
  for (const slice of activeSlices) {
    for (const item of slice.snapshot.items) {
      idCounts.set(item.id, (idCounts.get(item.id) ?? 0) + 1)
    }
  }

  const statuses: string[] = []
  const seenStatuses = new Set<string>()
  for (const slice of activeSlices) {
    for (const status of slice.snapshot.statuses) {
      if (!seenStatuses.has(status)) {
        seenStatuses.add(status)
        statuses.push(status)
      }
    }
  }

  const items: WorkItem[] = []
  for (const slice of activeSlices) {
    for (const item of slice.snapshot.items) {
      const collision = (idCounts.get(item.id) ?? 0) > 1
      const qualified = qualifySliceItem(slice.key, item, collision)
      owners.set(qualified.id, { source: slice.source, rawId: item.id })
      items.push(qualified)
    }
  }

  return {
    snapshot: {
      statuses,
      defaultStatus: activeSlices[0]!.snapshot.defaultStatus,
      items,
    },
    owners,
  }
}

/** Aggregates work snapshots and watches across every mounted project in a superproject tree. */
export async function createSupergraphWorkSource(
  tree: ProjectTree,
  openLeafSource: (root: string) => Promise<WorkSource & { reconfigure: () => Promise<void> }>,
): Promise<WorkSource & { reconfigure: () => Promise<void> }> {
  const targets = [
    ...(tree.hasBundle ? [{ key: 'root', root: tree.root }] : []),
    ...tree.architectureProjects.map(project => ({ key: project.key, root: project.root })),
  ]
  const entries = await Promise.all(targets.map(async target => ({
    key: target.key,
    source: await openLeafSource(target.root),
  })))
  let owners = new Map<string, { source: WorkSource; rawId: string }>()

  return {
    async read(): Promise<WorkSnapshot> {
      const slices = await Promise.all(entries.map(async entry => ({
        key: entry.key,
        source: entry.source,
        snapshot: await entry.source.read().catch(() => EMPTY_WORK_SNAPSHOT),
      })))
      const merged = mergeSupergraphSnapshots(slices)
      owners = merged.owners
      return merged.snapshot
    },
    async readItem(id: string): Promise<WorkItemDetails> {
      const found = owners.get(id)
      if (found === undefined) throw new Error(`Task ${id} not found`)
      const details = await found.source.readItem(found.rawId)
      return { ...details, id }
    },
    watch(onChange: () => void) {
      const subscriptions = entries.map(entry => entry.source.watch(onChange))
      return {
        async close() {
          await Promise.all(subscriptions.map(sub => sub.close()))
        },
      }
    },
    async reconfigure(): Promise<void> {
      await Promise.all(entries.map(entry => entry.source.reconfigure()))
    },
  }
}
