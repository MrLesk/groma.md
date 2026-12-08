import type { StructuralResult } from '../../curate.ts'
import type { ProjectTree } from '../../project-discovery.ts'
import { splitSupergraphId } from '../../supergraph.ts'
import { hasSuperprojectFlow } from '../../supergraph-links.ts'
import type { ArchitectureGraph, WorkItem, WorkSnapshot } from '../../types.ts'
import type { WebPayload } from './payload.ts'
import { readTaskDiff } from '../source/diff.ts'
import { readSource, type SourcePayload } from '../source/read.ts'
import { readCodeStructure, type CodeFile } from '../source/structure.ts'

function resolveSliceRoot(tree: ProjectTree | undefined, fallbackRoot: string, sliceKey: string | undefined): string {
  if (tree === undefined || sliceKey === undefined || sliceKey === 'root') return fallbackRoot
  return tree.architectureProjects.find(project => project.key === sliceKey)?.root ?? fallbackRoot
}

function stripSlicePrefix(sliceKey: string | undefined, file: string): string {
  if (sliceKey === undefined) return file
  const prefix = `${sliceKey}/`
  return file.startsWith(prefix) ? file.slice(prefix.length) : file
}

function localElementWorld(world: ArchitectureGraph, elementId: string, sliceKey: string | undefined): ArchitectureGraph {
  if (sliceKey === undefined) return world
  return {
    ...world,
    elements: world.elements.map(item => item.representationId !== elementId ? item : {
      ...item,
      code: item.code.map(ref => ({ ...ref, file: stripSlicePrefix(sliceKey, ref.file) })),
    }),
  }
}

export async function readElementCodeStructure(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  world: ArchitectureGraph,
  revision: string | null,
  elementId: string,
): Promise<readonly CodeFile[] | undefined> {
  const { projectKey } = splitSupergraphId(elementId)
  const targetRoot = resolveSliceRoot(tree, repositoryRoot, projectKey)
  const files = await readCodeStructure(targetRoot, localElementWorld(world, elementId, projectKey), revision, elementId)
  if (files === undefined || projectKey === undefined || tree === undefined) return files
  return files.map(entry => ({ ...entry, file: `${projectKey}/${entry.file}` }))
}

export async function readElementSource(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  world: ArchitectureGraph,
  revision: string | null,
  elementId: string,
  file: string,
): Promise<SourcePayload | undefined> {
  const fileSlash = file.indexOf('/')
  const fileKey = tree !== undefined && fileSlash > 0
    ? tree.architectureProjects.find(item => item.key === file.slice(0, fileSlash))?.key
    : undefined
  const sliceKey = fileKey ?? splitSupergraphId(elementId).projectKey
  const targetRoot = resolveSliceRoot(tree, repositoryRoot, sliceKey)
  const localFile = stripSlicePrefix(sliceKey, file)
  const localWorld: ArchitectureGraph = sliceKey === undefined ? world : {
    ...world,
    elements: world.elements.map(item => ({
      ...item,
      code: item.code.map(ref => ({ ...ref, file: stripSlicePrefix(sliceKey, ref.file) })),
    })),
  }
  return readSource(targetRoot, localWorld, revision, elementId, localFile)
}

export async function readSupergraphTaskDiff(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  item: WorkItem,
  work: WorkSnapshot,
) {
  if (tree === undefined) return readTaskDiff(repositoryRoot, item, work)
  const colonIndex = item.id.indexOf(':')
  const idKey = colonIndex > 0 ? item.id.slice(0, colonIndex) : undefined
  const firstFile = item.modifiedFiles[0] ?? ''
  const fileSlash = firstFile.indexOf('/')
  const fileKey = fileSlash > 0 ? firstFile.slice(0, fileSlash) : undefined
  const sliceKey = idKey ?? fileKey
  const targetRoot = resolveSliceRoot(tree, repositoryRoot, sliceKey)
  const localItem: WorkItem = sliceKey === undefined ? item : {
    ...item,
    modifiedFiles: item.modifiedFiles.map(file => stripSlicePrefix(sliceKey, file)),
  }
  const diff = await readTaskDiff(targetRoot, localItem, work)
  if (sliceKey === undefined) return diff
  return {
    ...diff,
    files: diff.files.map(entry => ({ ...entry, file: `${sliceKey}/${entry.file}` })),
  }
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
      const structure = await readElementCodeStructure(repositoryRoot, tree, selected.world, selected.revision?.id ?? null, element)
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
  return tree.architectureProjects.some(project => project.key === head) ? head : undefined
}

function stripEndpointSlice(sliceKey: string, value: string): string {
  const split = splitSupergraphId(value)
  if (split.projectKey === sliceKey) return split.localId
  return stripSlicePrefix(sliceKey, value)
}

function relationWriteSliceKey(tree: ProjectTree, candidate: Record<string, unknown>): string | undefined | 'superproject' {
  if (typeof candidate.relation !== 'string') return undefined
  const rawSource = (candidate.thing === 'relation' || candidate.kind === 'relation')
    ? candidate.name
    : candidate.id
  if (typeof rawSource !== 'string') return 'superproject'
  const sourceSlice = endpointSliceKey(tree, rawSource)
  const targetSlice = endpointSliceKey(tree, candidate.relation)
  if (sourceSlice !== undefined && sourceSlice === targetSlice) return sourceSlice
  return 'superproject'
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
    if (hasSuperprojectFlow(repositoryRoot, candidate.id)) return 'superproject'
    return splitSupergraphId(candidate.id).projectKey
  }
  if (typeof candidate.parent === 'string') return splitSupergraphId(candidate.parent).projectKey
  return undefined
}

function localizeWriteInput(sliceKey: string, candidate: Record<string, unknown>): Record<string, unknown> {
  const localInput: Record<string, unknown> = { ...candidate }
  for (const field of ['id', 'parent', 'relation', 'group', 'draft', 'newId'] as const) {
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
export function resolveSupergraphWriteTarget<Input>(
  repositoryRoot: string,
  tree: ProjectTree | undefined,
  input: Input,
): { targetRoot: string; localInput: Input; sliceKey?: string } {
  if (tree === undefined || input === null || typeof input !== 'object') {
    return { targetRoot: repositoryRoot, localInput: input }
  }
  const candidate = input as Record<string, unknown>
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
  return {
    targetRoot: resolveSliceRoot(tree, repositoryRoot, sliceKey),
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
