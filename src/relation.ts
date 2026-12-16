import { normalizeRepositoryPath } from './architecture-markdown.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { checkEdit, type EditValues } from './authoring-conflict.ts'
import { resolveFlows } from './flow-model.ts'
import { requireText } from './naming.ts'
import { isVirtualComponent } from './origin.ts'
import { requireAllowedNamedElements, storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { placeRelationships, saveRelationships } from './relationship-storage.ts'
import { hasCheckedOutSourceTree, isStaleRelationshipEndpoint, relationshipRemovalBlocker } from './removable.ts'
import { sourceIndex } from './source-index.ts'
import { sourceRelationships } from './source-relationships.ts'
import type { ArchitectureElement, ArchitectureFlow, ElementStatus, RelationshipConnection } from './types.ts'

/** Exact source files or the element IDs a relationship names by document. */
export interface RelationEnds {
  source: string
  target: string
}

export interface RelationInput extends RelationEnds {
  newSource?: string
  newTarget?: string
  description?: string
  technology?: string
  original?: EditValues
}

type ElementSourceIndex = ReturnType<typeof sourceIndex<ArchitectureElement>>

interface LoadedRelationStore {
  records: Awaited<ReturnType<typeof loadArchitecture>>
  model: ReturnType<typeof buildArchitectureModel>
  index: ElementSourceIndex
  rows: StoredRelationship[]
}

interface LiveEnds {
  input: RelationEnds
  source: ArchitectureElement
  target: ArchitectureElement
}

type Sentence = Pick<RelationshipConnection, 'description' | 'technology' | 'status'>

async function loadRelationStore(repositoryRoot: string): Promise<LoadedRelationStore> {
  const records = await loadArchitecture(repositoryRoot)
  const model = buildArchitectureModel(records.documents)
  const index = sourceIndex(model.elements)
  const rows = storedRelationships(records.documents, model.elements, (_code, filename, message) => {
    throw new Error(`${filename}: ${message}`)
  })
  return { records, model, index, rows }
}

function resolveLiveEnds(index: ElementSourceIndex, rawInput: RelationEnds): LiveEnds {
  const input = {
    source: normalizeRepositoryPath(rawInput.source),
    target: normalizeRepositoryPath(rawInput.target),
  }
  const source = index.owner(input.source) ?? index.resolve(input.source)
  if (!source) throw new Error(`unknown source "${rawInput.source}"`)
  const target = index.owner(input.target) ?? index.resolve(input.target)
  if (!target) throw new Error(`unknown target "${rawInput.target}"`)
  const namedSource = index.byFile.has(input.source) ? undefined : source
  const namedTarget = index.byFile.has(input.target) ? undefined : target
  // In one project a command names a file by its repository path, the path the Code reference stores.
  requireAllowedNamedElements(namedSource, namedTarget, file => file)
  return { input, source, target }
}

function findRow(rows: readonly StoredRelationship[], ends: RelationEnds): StoredRelationship | undefined {
  return [...rows]
    .sort((left, right) => Number(right.authored) - Number(left.authored))
    .find(item => item.source === ends.source && item.target === ends.target)
}

function requireStoredRow(store: LoadedRelationStore, rawEnds: RelationEnds): StoredRelationship {
  const normalized = {
    source: normalizeRepositoryPath(rawEnds.source),
    target: normalizeRepositoryPath(rawEnds.target),
  }
  const found = findRow(store.rows, normalized)
  if (found !== undefined) return found
  // Fall back to endpoint lookup so unknown endpoints still report unknown source/target.
  resolveLiveEnds(store.index, rawEnds)
  throw new Error(`${normalized.source} does not relate to ${normalized.target}`)
}

function brokenResolvingFlowIds(
  store: LoadedRelationStore,
  afterRows: readonly StoredRelationship[],
  parentFlows: readonly ArchitectureFlow[],
): string[] {
  const localFlows = store.records.flows.flatMap(flowDoc => {
    try { return resolveFlows([flowDoc], store.model) } catch { return [] }
  })
  const resolving = [...localFlows, ...parentFlows]
  if (resolving.length === 0) return []
  const afterEdges = new Set(sourceRelationships(store.model.elements, afterRows).map(rel => `${rel.sourceId}\0${rel.targetId}`))
  return resolving
    .filter(flow => flow.steps.some(step => !afterEdges.has(`${step.source}\0${step.target}`)))
    .map(flow => flow.id)
}

async function commitRows(
  repositoryRoot: string,
  store: LoadedRelationStore,
  nextRows: readonly StoredRelationship[],
  ownerId: string,
): Promise<string> {
  await saveRelationships(
    repositoryRoot,
    store.records.documents,
    store.model.elements,
    store.rows,
    placeRelationships(nextRows, store.model.elements),
  )
  return ownerId
}

/** Authored text takes ownership of the current interaction for these exact endpoints. */
export async function addRelation(repositoryRoot: string, input: RelationInput, status: ElementStatus = 'stable'): Promise<string> {
  const description = requireText(input.description, '--description')
  const technology = requireText(input.technology, '--technology')
  const store = await loadRelationStore(repositoryRoot)
  const ends = resolveLiveEnds(store.index, input)
  const existing = findRow(store.rows, ends.input)
  if (existing?.authored) throw new Error(`${ends.input.source} already relates to ${ends.input.target}; use groma edit relation`)
  const drop = status === 'stable' ? existing : undefined
  const nextRows: StoredRelationship[] = [
    ...store.rows.filter(row => row !== drop),
    { ...ends.input, description, technology, status, authored: true, document: ends.source.sourceFilename },
  ]
  return commitRows(repositoryRoot, store, nextRows, ends.source.id)
}

function hasEditFields(input: RelationInput): boolean {
  return input.description !== undefined
    || input.technology !== undefined
    || input.newSource !== undefined
    || input.newTarget !== undefined
}

export async function editRelation(
  repositoryRoot: string,
  input: RelationInput,
  parentFlows: readonly ArchitectureFlow[] = [],
): Promise<string> {
  if (!hasEditFields(input)) {
    throw new Error('--description, --technology, --new-source or --new-target is required')
  }
  const store = await loadRelationStore(repositoryRoot)
  const current = requireStoredRow(store, input)
  const nextEnds = resolveLiveEnds(store.index, {
    source: input.newSource ?? input.source,
    target: input.newTarget ?? input.target,
  })
  const endpointChanged = nextEnds.input.source !== current.source || nextEnds.input.target !== current.target
  const targetCollision = endpointChanged ? findRow(store.rows, nextEnds.input) : undefined
  if (targetCollision?.authored) {
    throw new Error(`${nextEnds.input.source} already relates to ${nextEnds.input.target}; use groma edit relation`)
  }
  checkEdit(input.original, current, {
    description: input.description?.trim(),
    technology: input.technology?.trim(),
  })
  const nextSentence: Sentence = {
    status: current.status,
    description: input.description === undefined ? current.description : requireText(input.description, '--description'),
    technology: input.technology === undefined ? current.technology : requireText(input.technology, '--technology'),
  }
  const droppedAtDestination = current.status === 'stable' ? targetCollision : undefined
  const nextRows: StoredRelationship[] = [
    ...store.rows.filter(row => row !== current && row !== droppedAtDestination),
    { ...nextEnds.input, ...nextSentence, authored: true, document: nextEnds.source.sourceFilename },
  ]
  const brokenFlows = brokenResolvingFlowIds(store, nextRows, parentFlows)
  if (brokenFlows.length > 0) {
    throw new Error(`cannot change relationship: used by flows ${brokenFlows.join(', ')}`)
  }
  return commitRows(repositoryRoot, store, nextRows, nextEnds.source.id)
}

export async function acceptRelation(repositoryRoot: string, input: RelationEnds): Promise<string> {
  const store = await loadRelationStore(repositoryRoot)
  const ends = resolveLiveEnds(store.index, input)
  const current = findRow(store.rows, ends.input)
  if (!current) throw new Error(`${ends.input.source} does not relate to ${ends.input.target}`)
  if (!current.authored || current.status !== 'draft') throw new Error('not a draft relationship')
  const derivedDuplicate = store.rows.find(row => !row.authored && row.source === ends.input.source && row.target === ends.input.target)
  const nextRows: StoredRelationship[] = [
    ...store.rows.filter(row => row !== current && row !== derivedDuplicate),
    { ...current, status: 'stable', authored: true, document: ends.source.sourceFilename },
  ]
  return commitRows(repositoryRoot, store, nextRows, ends.source.id)
}

/** Removes the row unless `relationshipRemovalBlocker` names a reason to keep it. */
export async function removeRelation(
  repositoryRoot: string,
  input: RelationEnds,
  parentFlows: readonly ArchitectureFlow[] = [],
): Promise<string> {
  const store = await loadRelationStore(repositoryRoot)
  const current = requireStoredRow(store, input)
  const sourceOwner = store.index.owner(current.source) ?? store.index.resolve(current.source)
  const targetOwner = store.index.owner(current.target) ?? store.index.resolve(current.target)
  const elementIds = new Set(store.model.elements.map(element => element.id))
  const checkedOut = hasCheckedOutSourceTree(repositoryRoot, store.model.elements)
  const nextRows = store.rows.filter(row => row !== current)
  const flowIds = brokenResolvingFlowIds(store, nextRows, parentFlows)
  const hasVirtualEnd = (sourceOwner !== undefined && isVirtualComponent(sourceOwner))
    || (targetOwner !== undefined && isVirtualComponent(targetOwner))
  const hasStaleEnd = isStaleRelationshipEndpoint(repositoryRoot, checkedOut, elementIds.has(current.source), sourceOwner !== undefined, current.source)
    || isStaleRelationshipEndpoint(repositoryRoot, checkedOut, elementIds.has(current.target), targetOwner !== undefined, current.target)
  const blocker = relationshipRemovalBlocker(current, hasVirtualEnd, flowIds, hasStaleEnd)
  if (blocker !== undefined) throw new Error(blocker)
  const hostOwner = store.model.elements.find(element => element.sourceFilename === current.document)
  return commitRows(repositoryRoot, store, nextRows, sourceOwner?.id ?? hostOwner?.id ?? current.source)
}
