import { nodeText } from '../architecture-markdown.ts'
import { ArchitectureModelError } from '../architecture-model.ts'
import { resolveFlows, type FlowResolutionModel } from '../flow-model.ts'
import { storedRelationships, type StoredRelationship } from '../relationship-markdown.ts'
import type { ArchitectureDocument, ArchitectureElement, ArchitectureFlow, ArchitectureModel, ArchitectureRecords, MarkdownNode } from '../types.ts'
import { pairOf } from './names.ts'

/*
 * How groma 1.0.0 stored a draft, spread over many records: its outcome under drafts/, each planned part as an element
 * document with the status `draft` and the id of its draft in `groma.draft`, and planned connections as rows under
 * "## Draft relationships". upgrade.ts turns these records into pages, and upgrade-superproject.ts does so for a
 * superproject. The rest of Groma knows the old form in three places only: architecture-model.ts lets its fields pass,
 * markdown-emitter.ts removes them, and flow-model.ts leaves out a flow over what is only planned.
 */

export const DRAFT_ROWS = 'Draft relationships'

/** The draft that a document of the old form names. */
export function oldDraftOf({ frontmatter: { groma } }: ArchitectureDocument): string | undefined {
  const { draft } = (typeof groma === 'object' && groma !== null ? groma : {}) as Record<string, unknown>
  return typeof draft === 'string' ? draft : undefined
}

function isHeading(node: MarkdownNode): boolean {
  return Array.isArray(node) && node[0] === 'h2'
}

/** What stands under "## Draft relationships". */
function draftRowNodes({ nodes }: ArchitectureDocument): MarkdownNode[] {
  const heading = nodes.findIndex(node => isHeading(node) && nodeText(node).trim() === DRAFT_ROWS)
  if (heading === -1) return []
  const next = nodes.findIndex((node, index) => index > heading && isHeading(node))
  return nodes.slice(heading + 1, next === -1 ? undefined : next)
}

export function isOldForm(document: ArchitectureDocument): boolean {
  return document.frontmatter.status === 'draft' || oldDraftOf(document) !== undefined || draftRowNodes(document).length > 0
}

function invalid(code: string, filename: string, message: string): never {
  throw new ArchitectureModelError(code, filename, message)
}

/** The rows for planned connections. They have the same columns as the authored ones. */
export function oldDraftRows(documents: readonly ArchitectureDocument[], elements: readonly ArchitectureElement[]): StoredRelationship[] {
  return storedRelationships(documents.map(document => (
    { ...document, nodes: [['h2', {}, 'Relationships'], ...draftRowNodes(document)] }
  )), elements, invalid)
}

/** The parts of which nothing exists: neither code of their own, nor a part that stands on them. */
export function onlyPlanned({ elements }: ArchitectureModel, documents: ReadonlyMap<string, ArchitectureDocument>): Set<string> {
  const parentOf = new Map(elements.map(element => [element.id, element.parentId]))
  const planned = new Set(elements.map(element => element.id))
  for (const { id, code } of elements) {
    if (code.length === 0 && documents.get(id)!.frontmatter.status === 'draft') continue
    for (let part: string | null | undefined = id; typeof part === 'string'; part = parentOf.get(part)) planned.delete(part)
  }
  return planned
}

export interface OldArrows {
  /** The rows that lead over something that is only planned. */
  rows: StoredRelationship[]
  /** The other rows, which stay in their documents. */
  staying: StoredRelationship[]
  /** The flows that lead over something that is only planned. */
  flows: ArchitectureFlow[]
}

export function oldArrows(records: ArchitectureRecords, model: ArchitectureModel, planned: ReadonlySet<string>): OldArrows {
  const documents = new Set(model.elements.filter(element => planned.has(element.id)).map(element => element.sourceFilename))
  const draftRows = oldDraftRows(records.documents, model.elements)
  const stored = storedRelationships(records.documents, model.elements, invalid)
  const isPlanned = (row: StoredRelationship): boolean => planned.has(row.source) || planned.has(row.target) || documents.has(row.document)

  const existing = new Set(model.relationships.map(({ sourceId, targetId }) => pairOf(sourceId, targetId)))
  const owner = new Map(model.elements.flatMap(({ id, code }) => [[id, id] as const, ...code.map(({ file }) => [file, id] as const)]))
  const ends = [...model.relationships, ...draftRows.map(row => ({ sourceId: owner.get(row.source) ?? '', targetId: owner.get(row.target) ?? '' }))]
  const relationships = [...new Map(ends.map(end => [pairOf(end.sourceId, end.targetId), end])).values()]
  const flows = records.flows.flatMap(flow => readableFlow(flow, { elements: model.elements, relationships }))
    .filter(flow => flow.steps.some(({ source, target }) => planned.has(source) || planned.has(target) || !existing.has(pairOf(source, target))))
  return { rows: [...draftRows, ...stored.filter(isPlanned)], staying: stored.filter(row => !isPlanned(row)), flows }
}

/** A flow that led over a missing relationship before stays as it is, and so does one that leads to a mounted project. */
function readableFlow(document: ArchitectureDocument, model: FlowResolutionModel): ArchitectureFlow[] {
  try { return resolveFlows([document], model, []) } catch { return [] }
}
