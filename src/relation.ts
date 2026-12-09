import { normalizeRepositoryPath } from './architecture-markdown.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { resolveFlows } from './flow-model.ts'
import { requireText } from './naming.ts'
import { isVirtualComponent } from './origin.ts'
import { allowsNamedElements, storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { placeRelationships, saveRelationships } from './relationship-storage.ts'
import { relationshipRemovalBlocker } from './removable.ts'
import { sourceIndex } from './source-index.ts'
import type { ArchitectureElement, RelationshipConnection, ElementStatus } from './types.ts'
import { checkEdit, type EditValues } from './authoring-conflict.ts'

/** Exact source files or the element IDs a relationship names by document. */
export interface RelationEnds {
  source: string
  target: string
}

export interface RelationInput extends RelationEnds {
  description?: string
  technology?: string
  original?: EditValues
}

interface Ends {
  rows: StoredRelationship[]
  records: Awaited<ReturnType<typeof loadArchitecture>>
  model: ReturnType<typeof buildArchitectureModel>
  input: RelationEnds
  source: ArchitectureElement
  target: ArchitectureElement
  row: StoredRelationship | undefined
}

type Sentence = Pick<RelationshipConnection, 'description' | 'technology' | 'status'>

async function loadEnds(repositoryRoot: string, rawInput: RelationEnds): Promise<Ends> {
  const input = {
    source: normalizeRepositoryPath(rawInput.source),
    target: normalizeRepositoryPath(rawInput.target),
  }
  const records = await loadArchitecture(repositoryRoot)
  const { documents } = records
  const model = buildArchitectureModel(documents)
  const index = sourceIndex(model.elements)
  const source = index.owner(input.source) ?? index.resolve(input.source)
  if (!source) throw new Error(`unknown source "${rawInput.source}"`)
  const target = index.owner(input.target) ?? index.resolve(input.target)
  if (!target) throw new Error(`unknown target "${rawInput.target}"`)
  // An endpoint that is not an owned source file names its element by ID.
  const namedSource = index.byFile.has(input.source) ? undefined : source
  const namedTarget = index.byFile.has(input.target) ? undefined : target
  if (!allowsNamedElements(namedSource, namedTarget)) {
    throw new Error('code relationships require source-file endpoints')
  }
  const connections = storedRelationships(documents, model.elements, (_code, filename, message) => {
    throw new Error(`${filename}: ${message}`)
  })
  const row = [...connections].sort((left, right) => Number(right.authored) - Number(left.authored))
    .find(item => item.source === input.source && item.target === input.target)
  return { rows: connections, records, model, input, source, target, row }
}

function requireRow(ends: Ends): RelationshipConnection {
  if (!ends.row) throw new Error(`${ends.input.source} does not relate to ${ends.input.target}`)
  return ends.row
}

async function writeRow(
  repositoryRoot: string,
  ends: Ends,
  change: { drop?: RelationshipConnection; add?: Sentence },
): Promise<string> {
  const rows = ends.rows.filter(row => row !== change.drop)
  if (change.add) rows.push({ ...ends.input, ...change.add, authored: true, document: ends.source.sourceFilename })
  await saveRelationships(repositoryRoot, ends.records.documents, ends.model.elements, ends.rows,
    placeRelationships(rows, ends.model.elements))
  return ends.source.id
}

/** Authored text takes ownership of the current interaction for these exact endpoints. */
export async function addRelation(repositoryRoot: string, input: RelationInput, status: ElementStatus = 'stable'): Promise<string> {
  const description = requireText(input.description, '--description')
  const technology = requireText(input.technology, '--technology')
  const ends = await loadEnds(repositoryRoot, input)
  if (ends.row?.authored) throw new Error(`${ends.input.source} already relates to ${ends.input.target}; use groma edit relation`)
  return writeRow(repositoryRoot, ends, { drop: status === 'stable' ? ends.row : undefined, add: { description, technology, status } })
}

export async function editRelation(repositoryRoot: string, input: RelationInput): Promise<string> {
  if (input.description === undefined && input.technology === undefined) {
    throw new Error('--description or --technology is required')
  }
  const ends = await loadEnds(repositoryRoot, input)
  const current = requireRow(ends)
  checkEdit(input.original, current, {
    description: input.description?.trim(), technology: input.technology?.trim(),
  })
  return writeRow(repositoryRoot, ends, {
    drop: current,
    add: {
      status: current.status,
      description: input.description === undefined ? current.description : requireText(input.description, '--description'),
      technology: input.technology === undefined ? current.technology : requireText(input.technology, '--technology'),
    },
  })
}

export async function acceptRelation(repositoryRoot: string, input: RelationEnds): Promise<string> {
  const ends = await loadEnds(repositoryRoot, input)
  const current = requireRow(ends)
  if (!current.authored || current.status !== 'draft') throw new Error('not a draft relationship')
  return writeRow(repositoryRoot, ends, { drop: current, add: { ...current, status: 'stable' } })
}

/** Removes the row unless `relationshipRemovalBlocker` names a reason to keep it. */
export async function removeRelation(repositoryRoot: string, input: RelationEnds): Promise<string> {
  const ends = await loadEnds(repositoryRoot, input)
  const current = requireRow(ends)
  const flowIds = resolveFlows(ends.records.flows, ends.model)
    .filter(flow => flow.steps.some(step => step.source === ends.source.id && step.target === ends.target.id))
    .map(flow => flow.id)
  const hasVirtualEnd = isVirtualComponent(ends.source) || isVirtualComponent(ends.target)
  const blocker = relationshipRemovalBlocker(current, hasVirtualEnd, flowIds)
  if (blocker !== undefined) throw new Error(blocker)
  return writeRow(repositoryRoot, ends, { drop: current })
}
