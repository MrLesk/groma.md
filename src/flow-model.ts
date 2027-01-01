import { collectNodes, elementOverview, nodeText, relationshipTargetFilename, tableHeaderNames } from './architecture-markdown.ts'
import { ArchitectureModelError, tagsOf } from './architecture-model.ts'
import { requireGromaMapping } from './okf-profile.ts'
import { isArchitectureId } from './naming.ts'
import { shownId } from './supergraph-id.ts'
import type { ArchitectureDocument, ArchitectureElement, ArchitectureFlow, FlowStep, MarkdownElement, MarkdownNode, UnresolvedFlowStep } from './types.ts'

export interface FlowResolutionModel {
  elements: readonly Pick<ArchitectureElement, 'id' | 'sourceFilename'>[]
  relationships: readonly { sourceId: string; targetId: string }[]
  /** IDs among `elements` that the map hides. A flow that steps onto one is left out instead of failing. */
  hidden?: ReadonlySet<string>
  /** Connections that a draft only plans. A flow of groma 1.0.0 that steps over one is left out until the connection exists. */
  planned?: readonly { source: string; target: string }[]
  /** Elements that a shared reference replaces by the system the map shows in their place. */
  replacedBy?: ReadonlyMap<string, string>
}

/**
 * A combined map hides an external system whose project it mounts, and leaves out that element's relationships.
 * A flow that a mounted project stores and that steps onto a hidden element is left out the same way; the
 * project's own map still shows it.
 */
export function touchesHiddenElement(step: { source: string; target: string }, hidden: ReadonlySet<string>): boolean {
  return hidden.has(step.source) || hidden.has(step.target)
}

function invalid(document: ArchitectureDocument, message: string): never {
  throw new ArchitectureModelError('INVALID_FLOW', document.sourceFilename, message)
}

function textField(document: ArchitectureDocument, value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') invalid(document, `${field} must be non-empty text`)
  return value
}

function stepRows(document: ArchitectureDocument): MarkdownElement[] {
  const rows: MarkdownElement[] = []
  let inSteps = false
  for (const node of document.nodes) {
    if (!Array.isArray(node)) continue
    if (node[0] === 'h2') inSteps = nodeText(node).trim() === 'Steps'
    if (node[0] !== 'table' || !inSteps) continue
    if (tableHeaderNames(node).join('|') !== 'From|To|Action') {
      invalid(document, 'Steps table must use columns "From | To | Action"')
    }
    rows.push(...collectNodes(node, 'tbody').flatMap(body => collectNodes(body, 'tr')))
  }
  if (rows.length === 0) invalid(document, 'requires an ordered table under "## Steps"')
  return rows
}

function endpoint(document: ArchitectureDocument, cell: MarkdownNode | undefined, model: FlowResolutionModel): string {
  const links = collectNodes(cell, 'a')
  if (links.length !== 1) invalid(document, 'each step endpoint requires exactly one Markdown link')
  const filename = relationshipTargetFilename(document.sourceFilename, links[0]![1].href)
  const element = model.elements.find(candidate => candidate.sourceFilename === filename)
  if (!element) invalid(document, `step endpoint does not resolve to an element: ${String(links[0]![1].href)}`)
  return element.id
}

function resolveStep(
  document: ArchitectureDocument,
  row: MarkdownElement,
  model: FlowResolutionModel,
  flow: string,
  unresolved?: UnresolvedFlowStep[],
): FlowStep | undefined {
  const cells = collectNodes(row, 'td')
  if (cells.length !== 3) invalid(document, 'each step requires From, To and Action')
  const storedSource = endpoint(document, cells[0], model)
  const storedTarget = endpoint(document, cells[1], model)
  const replacedBy = model.replacedBy ?? new Map<string, string>()
  const source = shownId(replacedBy, storedSource)
  const target = shownId(replacedBy, storedTarget)
  // Ends that a shared reference joins into one system are not a relationship, so the flow is left out. Ends that
  // are the same in the file remain an error below.
  if (source === target && storedSource !== storedTarget) return
  if (model.hidden !== undefined && touchesHiddenElement({ source, target }, model.hidden)) return
  const matches = model.relationships.flatMap((relationship, index) => {
    return relationship.sourceId === source && relationship.targetId === target ? [index] : []
  })
  const action = textField(document, nodeText(cells[2]).trim(), 'step action')
  if (matches.length === 0 && model.planned?.some(connection => connection.source === source && connection.target === target)) return
  if (matches.length === 0 && unresolved) {
    unresolved.push({ flow, source, target })
    return
  }
  if (matches.length !== 1) {
    invalid(document, `${source} → ${target} must resolve exactly one directed relationship (found ${matches.length})`)
  }
  return {
    relationshipId: `relationship:${matches[0]}`,
    source,
    target,
    action,
  }
}

function flowId(document: ArchitectureDocument, ids: Set<string>): string {
  const groma = requireGromaMapping(document.frontmatter, document.sourceFilename)
  const id = textField(document, groma.id, 'groma.id')
  if (!isArchitectureId(id)) invalid(document, 'groma.id must be lowercase kebab-case')
  if (ids.has(id)) invalid(document, `duplicate id "${id}"`)
  ids.add(id)
  if (document.sourceFilename.split('/').slice(1).join('/') !== `flows/${id}.md`) {
    invalid(document, `flow must be stored at flows/${id}.md`)
  }
  if (Object.keys(groma).some(field => field !== 'id')) invalid(document, 'flow groma mapping only supports id')
  return id
}

/** Resolves normal Markdown links against this revision, without deriving any connections. */
export function resolveFlows(
  documents: readonly ArchitectureDocument[],
  model: FlowResolutionModel,
  unresolved?: UnresolvedFlowStep[],
): ArchitectureFlow[] {
  const ids = new Set(model.elements.map(element => element.id))
  return documents.flatMap(document => {
    const id = flowId(document, ids)
    const overview = elementOverview(document, (_code, _filename, message) => invalid(document, message))
    textField(document, overview, 'overview')
    const description = document.frontmatter.description
    if (description !== undefined && typeof description !== 'string') invalid(document, 'description must be text')
    const tags = tagsOf(document.frontmatter.tags, document.sourceFilename)
    const title = textField(document, document.frontmatter.title, 'title')
    const rows = stepRows(document)
    const steps = rows.map(row => resolveStep(document, row, model, id, unresolved)).filter(step => step !== undefined)
    // A step onto a hidden element, over a planned connection, or over a missing relationship that review shows,
    // leaves the flow out: a partial flow would misrepresent its steps.
    if (steps.length !== rows.length) return []
    return {
      id,
      title,
      ...(description === undefined ? {} : { description }),
      ...(tags === undefined ? {} : { tags }),
      overview,
      sourceFilename: document.sourceFilename,
      steps,
    }
  })
}
