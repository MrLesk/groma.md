import type { StructuralResult } from '../../curate.ts'
import { hasDraftPage } from '../../drafts/store.ts'
import {
  localSliceGraph,
  readElementOutlineAtRevision,
  resolveSupergraphSliceRevision,
  stripSlicePrefix,
} from '../../history/supergraph-history.ts'
import { findRecordProject, type ProjectTree } from '../../project-discovery.ts'
import { splitSupergraphId } from '../../supergraph.ts'
import { hasSuperprojectFlow } from '../../supergraph-flows.ts'
import type { ArchitectureGraph, RelationshipConnection } from '../../types.ts'
import type { WebPayload } from './payload.ts'
import { readSource, type SourcePayload } from '../source/read.ts'

async function readElementSource(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  world: ArchitectureGraph,
  revision: string | null,
  elementId: string,
  file: string,
): Promise<SourcePayload | undefined> {
  const fileSlash = file.indexOf('/')
  const fileKey = tree !== undefined && fileSlash > 0
    ? findRecordProject(tree, file.slice(0, fileSlash))?.key
    : undefined
  const sliceKey = fileKey ?? splitSupergraphId(elementId).projectKey
  const resolved = await resolveSupergraphSliceRevision(repositoryRoot, tree, revision, sliceKey)
  const localFile = stripSlicePrefix(sliceKey, file)
  return readSource(resolved.targetRoot, localSliceGraph(world, sliceKey), resolved.revision, elementId, localFile, {
    isolateGitEnv: resolved.isolateGitEnv,
    subPathPrefix: resolved.subPathPrefix,
  })
}

function applyComparisonCodeSelection(
  selected: Pick<WebPayload, 'world' | 'revision' | 'comparison'>,
  element: string,
  file: string | null,
  reads: 'code' | 'source',
): void {
  const change = selected.comparison?.components[element]
  if (change === undefined) return
  const useBefore = reads === 'code'
    ? change.after === undefined
    : change.files.find(item => item.file === file)?.status === 'removed'
  if (useBefore) selected.revision = selected.comparison!.from
  selected.world = {
    ...selected.world,
    elements: selected.world.elements.map(item => item.id !== element
      ? item
      : { ...item, code: [...(change.after?.code ?? []), ...(change.before?.code ?? [])] }),
  }
}

export async function sourceSelectionResponse(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  selected: Pick<WebPayload, 'world' | 'revision' | 'comparison'>,
  url: URL,
  reads: 'code' | 'source',
): Promise<Response> {
  const element = url.searchParams.get('element')
  if (element === null) return new Response('Component selection required', { status: 400 })
  const file = url.searchParams.get('file')
  applyComparisonCodeSelection(selected, element, file, reads)
  if (reads === 'code') {
    try {
      const structure = await readElementOutlineAtRevision(repositoryRoot, tree, selected.world, selected.revision?.id ?? null, element)
      return structure === undefined ? new Response('Component not found', { status: 404 }) : Response.json(structure)
    } catch (error) {
      return new Response(error instanceof Error ? error.message : String(error), { status: 500 })
    }
  }
  if (file === null) return new Response('Source selection required', { status: 400 })
  const source = await readElementSource(repositoryRoot, tree, selected.world, selected.revision?.id ?? null, element, file).catch(() => undefined)
  return source === undefined ? new Response('Source file not found', { status: 404 }) : Response.json(source)
}

function endpointSliceKey(tree: ProjectTree, rawEndpoint: string): string | undefined {
  const byDoubleColon = splitSupergraphId(rawEndpoint).projectKey
  if (byDoubleColon !== undefined) return byDoubleColon
  const slash = rawEndpoint.indexOf('/')
  if (slash <= 0) return undefined
  const head = rawEndpoint.slice(0, slash)
  return findRecordProject(tree, head) === undefined ? undefined : head
}

function stripEndpointSlice(sliceKey: string, value: string): string {
  const split = splitSupergraphId(value)
  if (split.projectKey === sliceKey) return split.localId
  return stripSlicePrefix(sliceKey, value)
}

/** For a request naming only the endpoints, use the stored row on the map already open in this session. */
function ownerOfRow(world: ArchitectureGraph, source: string, target: string) {
  for (const relationship of world.relationships) {
    const row = relationship.connections?.find(item => item.source === source && item.target === target)
    if (row) return row.storedIn
  }
  return undefined
}

function primaryWriteSliceKey(
  repositoryRoot: string,
  tree: ProjectTree,
  candidate: Record<string, unknown>,
): string | undefined | 'superproject' {
  if (typeof candidate.relation === 'string' && typeof candidate.name === 'string') {
    const source = endpointSliceKey(tree, candidate.name)
    return source !== undefined && source === endpointSliceKey(tree, candidate.relation) ? source : 'superproject'
  }
  if (candidate.thing === 'flow') return 'superproject'
  if (typeof candidate.id === 'string') {
    // A superproject stores flows and drafts itself, even when it has no architecture of its own.
    if (hasSuperprojectFlow(repositoryRoot, candidate.id) || hasDraftPage(repositoryRoot, candidate.id)) return 'superproject'
    return splitSupergraphId(candidate.id).projectKey
  }
  if (typeof candidate.parent === 'string') return splitSupergraphId(candidate.parent).projectKey
  return undefined
}

function localizeWriteInput(sliceKey: string, candidate: Record<string, unknown>): Record<string, unknown> {
  if (sliceKey === 'root') return candidate
  const localInput: Record<string, unknown> = { ...candidate }
  for (const field of ['id', 'parent', 'relation', 'newSource', 'newTarget', 'group', 'newId'] as const) {
    if (typeof localInput[field] === 'string') {
      localInput[field] = stripEndpointSlice(sliceKey, localInput[field] as string)
    }
  }
  if ((candidate.thing === 'relation' || candidate.kind === 'relation') && typeof localInput.name === 'string') {
    localInput.name = stripEndpointSlice(sliceKey, localInput.name as string)
  }
  for (const listField of ['alsoIds', 'combine', 'members'] as const) {
    if (Array.isArray(localInput[listField])) {
      localInput[listField] = (localInput[listField] as string[]).map(item => stripEndpointSlice(sliceKey, item))
    }
  }
  return localInput
}

/** Relationship edits go through the combined map so core can protect flows in every affected project. */
export function resolveSupergraphWriteTarget<Input>(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  world: ArchitectureGraph,
  input: Input,
): { targetRoot: string; localInput: Input; sliceKey?: string } {
  if (tree === undefined || input === null || typeof input !== 'object') {
    return { targetRoot: repositoryRoot, localInput: input }
  }
  const candidate = input as Record<string, unknown> & Pick<RelationshipConnection, 'storedIn'>
  if (typeof candidate.id === 'string' && typeof candidate.relation === 'string') {
    const storedIn = candidate.storedIn ?? ownerOfRow(world, candidate.id, candidate.relation)
    const sliceKey = storedIn && 'project' in storedIn ? storedIn.project : undefined
    const row = sliceKey === undefined ? candidate : localizeWriteInput(sliceKey, candidate)
    return { targetRoot: repositoryRoot, localInput: { ...row, storedIn } as Input, sliceKey }
  }
  const sliceKey = primaryWriteSliceKey(repositoryRoot, tree, candidate)
  if (sliceKey === 'superproject') {
    return { targetRoot: repositoryRoot, localInput: input }
  }
  if (sliceKey === undefined) {
    if (!tree.hasBundle) {
      throw new Error('Select a repository or open its map to add top-level architecture elements.')
    }
    return { targetRoot: repositoryRoot, localInput: input }
  }
  // The key's own project takes the write with local IDs; another project could hold a record with the same local ID.
  const owner = findRecordProject(tree, sliceKey)
  if (owner === undefined) throw new Error(`Unknown project "${sliceKey}"`)
  return {
    targetRoot: owner.root,
    localInput: localizeWriteInput(sliceKey, candidate) as Input,
    sliceKey,
  }
}

export function qualifyWriteResult(
  sliceKey: string | undefined,
  tree: ProjectTree | undefined,
  result: string | StructuralResult,
): string | StructuralResult {
  if (tree === undefined || sliceKey === undefined || sliceKey === 'root') return result
  if (typeof result === 'string') return `${sliceKey}::${result}`
  return {
    ...result,
    id: `${sliceKey}::${result.id}`,
    affectedIds: result.affectedIds.map(id => `${sliceKey}::${id}`),
  }
}
