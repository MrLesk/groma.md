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
import { loadSuperprojectAuthoringContext } from '../../supergraph-authoring.ts'
import type { ArchitectureGraph } from '../../types.ts'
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

function sameProjectOf(tree: ProjectTree, source: string, target: string): string | undefined {
  const sourceSlice = endpointSliceKey(tree, source)
  return sourceSlice !== undefined && sourceSlice === endpointSliceKey(tree, target) ? sourceSlice : undefined
}

function relationWriteSliceKey(tree: ProjectTree, candidate: Record<string, unknown>): string | undefined | 'superproject' {
  if (typeof candidate.relation !== 'string') return undefined
  // The combined map checks parent flows before routing a stored link to its owner.
  if (candidate.relationProject !== undefined) return 'superproject'
  const rawSource = (candidate.thing === 'relation' || candidate.kind === 'relation')
    ? candidate.name
    : candidate.id
  if (typeof rawSource !== 'string') return 'superproject'
  return sameProjectOf(tree, rawSource, candidate.relation) ?? 'superproject'
}

/**
 * The owner of an edited or removed relationship. A pane names the document that stores the row it shows, so that
 * owner is used as sent. A request that names no owner falls back to its endpoints: `superproject` when a superproject
 * stores the row, else the project that both endpoints name. Either way the write runs through the combined map, so
 * parent flows are checked before the row changes.
 */
async function storedRelationOwner(tree: ProjectTree, candidate: Record<string, unknown>): Promise<string | undefined> {
  if (typeof candidate.id !== 'string' || typeof candidate.relation !== 'string') return undefined
  if (candidate.thing === 'relation' || candidate.kind === 'relation') return undefined
  if (typeof candidate.relationProject === 'string') return candidate.relationProject
  if (candidate.relationProject !== undefined || candidate.relationSuperproject !== undefined) return 'superproject'
  const project = sameProjectOf(tree, candidate.id, candidate.relation)
  if (project === undefined) return undefined
  const context = await loadSuperprojectAuthoringContext(tree)
  const storing = await context.storingSuperproject({ source: candidate.id, target: candidate.relation })
  return storing === undefined ? project : 'superproject'
}

function primaryWriteSliceKey(
  repositoryRoot: string,
  tree: ProjectTree,
  candidate: Record<string, unknown>,
): string | undefined | 'superproject' {
  const relKey = relationWriteSliceKey(tree, candidate)
  if (relKey !== undefined) return relKey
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
  const localInput: Record<string, unknown> = { ...candidate }
  for (const field of ['id', 'parent', 'relation', 'group', 'newId'] as const) {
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

/** Routes a web write on a supergraph element or record to its owning repository root with local IDs. */
export async function resolveSupergraphWriteTarget<Input>(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  input: Input,
): Promise<{ targetRoot: string; localInput: Input; sliceKey?: string }> {
  if (tree === undefined || input === null || typeof input !== 'object') {
    return { targetRoot: repositoryRoot, localInput: input }
  }
  const candidate = input as Record<string, unknown>
  const storedOwner = await storedRelationOwner(tree, candidate)
  if (storedOwner === 'superproject') return { targetRoot: repositoryRoot, localInput: input }
  if (storedOwner !== undefined) {
    return {
      targetRoot: repositoryRoot,
      localInput: { ...localizeWriteInput(storedOwner, candidate), relationProject: storedOwner } as Input,
      sliceKey: storedOwner,
    }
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
