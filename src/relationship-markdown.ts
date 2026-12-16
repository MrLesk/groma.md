import {
  collectNodes,
  nodeText,
  relationshipTargetFilename,
  tableHeaderNames,
} from './architecture-markdown.ts'
import { isVirtualComponent } from './origin.ts'
import type {
  ArchitectureDocument,
  ArchitectureElement,
  ElementStatus,
  MarkdownElement,
  MarkdownNode,
  RelationshipConnection,
} from './types.ts'

const columns = ['Source', 'Target', 'Description', 'Technology']
type Invalid = (code: string, filename: string, message: string) => never

/**
 * Whether a relationship may name its endpoints this way. An endpoint names either an exact source file or
 * an element, by a link to its document in the table and by its ID on the command line. Each argument is
 * the element an endpoint names, or undefined when that endpoint names a source file.
 *
 * - Two source files are always fine.
 * - A relationship with an actor or an external system may name its other endpoint as an element too.
 * - Otherwise every named element must be a virtual component, so a component that owns code is only
 *   ever named by one of its files.
 */
export function allowsNamedElements(source: ArchitectureElement | undefined, target: ArchitectureElement | undefined): boolean {
  const named = [source, target].filter(element => element !== undefined)
  if (named.length === 0) return true
  if (named.some(element => element.kind === 'actor' || element.external)) return true
  return named.every(isVirtualComponent)
}

/**
 * Refuses the endpoints a command names when allowsNamedElements does not allow them. For each named
 * element that owns code, the error lists its files as `typedFile` writes them: in the form the command
 * accepts where it runs, such as storefront-web/src/components/CartDrawer.tsx at a superproject root.
 */
export function requireAllowedNamedElements(
  source: ArchitectureElement | undefined,
  target: ArchitectureElement | undefined,
  typedFile: (file: string) => string,
): void {
  if (allowsNamedElements(source, target)) return
  const filesToUse = [source, target].flatMap(element => {
    if (element === undefined || element.code.length === 0) return []
    const files = [...new Set(element.code.map(reference => typedFile(reference.file)))]
    return [`Name ${element.id} by one of its files: ${files.join(', ')}.`]
  })
  throw new Error(['code relationships require source-file endpoints.', ...filesToUse].join(' '))
}

/** Reads one endpoint cell: the file or element ID it links to, and the element when the link names one. */
function endpoint(
  cell: MarkdownElement | undefined,
  filename: string,
  byDocument: ReadonlyMap<string, ArchitectureElement>,
  invalid: Invalid,
): { value: string; namedElement?: ArchitectureElement } {
  const links = collectNodes(cell, 'a')
  if (links.length !== 1) invalid('INVALID_RELATIONSHIP', filename, 'each endpoint must contain exactly one Markdown link')
  const resolved = relationshipTargetFilename(filename, links[0]?.[1]?.href)
  const concept = resolved === null ? undefined : byDocument.get(resolved)
  if (concept) return { value: concept.id, namedElement: concept }
  // A link into the architecture folder names a concept. Any other link names a source file, which may have no owner
  // until the next scan, for example after a detach.
  const architectureRoot = filename.split('/')[0]
  if (resolved === null || resolved.startsWith(`${architectureRoot}/`)) {
    invalid('UNKNOWN_RELATIONSHIP_TARGET', filename, `endpoint "${resolved}" names no architecture concept`)
  }
  const isSuperprojectRoot = filename === `${architectureRoot}/relationships.md`
  if (!isSuperprojectRoot && (resolved === '.' || resolved === '..' || resolved.startsWith('../'))) {
    invalid('INVALID_RELATIONSHIP', filename, `endpoint "${resolved}" lies outside the repository`)
  }
  return { value: resolved }
}

function readRow(
  row: MarkdownElement,
  filename: string,
  status: ElementStatus,
  authored: boolean,
  byDocument: ReadonlyMap<string, ArchitectureElement>,
  invalid: Invalid,
): RelationshipConnection {
  const cells = (row.slice(2) as MarkdownNode[]).filter((node): node is MarkdownElement => Array.isArray(node) && node[0] === 'td')
  if (cells.length !== 4) invalid('INVALID_RELATIONSHIP', filename, 'relationship row must contain four cells')
  const source = endpoint(cells[0], filename, byDocument, invalid)
  const target = endpoint(cells[1], filename, byDocument, invalid)
  if (!allowsNamedElements(source.namedElement, target.namedElement)) {
    invalid('INVALID_RELATIONSHIP', filename, `${source.value} to ${target.value}: code relationships require source-file endpoints`)
  }
  const description = nodeText(cells[2]).trim()
  const technology = nodeText(cells[3]).trim()
  if (!description || !technology) invalid('INVALID_RELATIONSHIP', filename, 'description and technology must not be empty')
  return { source: source.value, target: target.value, description, technology, status, authored }
}

function sectionHeading(title: string): { status: ElementStatus; authored: boolean } | undefined {
  if (title === 'Relationships') return { status: 'stable', authored: true }
  if (title === 'Derived relationships') return { status: 'stable', authored: false }
  if (title === 'Draft relationships') return { status: 'draft', authored: true }
  return undefined
}

function rows(document: ArchitectureDocument, invalid: Invalid): { row: MarkdownElement; status: ElementStatus; authored: boolean }[] {
  let section: { status: ElementStatus; authored: boolean } | undefined
  const result: { row: MarkdownElement; status: ElementStatus; authored: boolean }[] = []
  for (const node of document.nodes) {
    if (!Array.isArray(node)) continue
    if (node[0] === 'h2') {
      section = sectionHeading(nodeText(node).trim())
    }
    if (node[0] !== 'table' || section === undefined) continue
    if (tableHeaderNames(node).join('|') !== columns.join('|')) {
      invalid('INVALID_RELATIONSHIP', document.sourceFilename, `relationship table must use columns "${columns.join(' | ')}"`)
    }
    result.push(...collectNodes(node, 'tbody').flatMap(body => collectNodes(body, 'tr'))
      .map(row => ({ row, ...section! })))
  }
  return result
}

/** The section records whether core or an author owns a linked interaction. */
export function storedRelationships(
  documents: readonly ArchitectureDocument[],
  elements: readonly ArchitectureElement[],
  invalid: Invalid,
): StoredRelationship[] {
  const byDocument = new Map(elements.map(element => [element.sourceFilename, element]))
  const result: StoredRelationship[] = []
  const pairs = new Set<string>()
  for (const document of documents) {
    for (const { row, status, authored } of rows(document, invalid)) {
      const connection = readRow(row, document.sourceFilename, status, authored, byDocument, invalid)
      const pair = `${connection.authored}\0${connection.source}\0${connection.target}`
      if (pairs.has(pair)) invalid('INVALID_RELATIONSHIP', document.sourceFilename, `each ordered endpoint pair has one ${connection.authored ? 'authored' : 'derived'} row`)
      pairs.add(pair)
      result.push({ ...connection, document: document.sourceFilename })
    }
  }
  return result
}

/** The document is storage location, not relationship identity or persisted metadata. */
export interface StoredRelationship extends RelationshipConnection {
  document: string
}

export function storedConnections(
  documents: readonly ArchitectureDocument[],
  elements: readonly ArchitectureElement[],
  invalid: Invalid,
): RelationshipConnection[] {
  return storedRelationships(documents, elements, invalid).map(({ document: _document, ...connection }) => connection)
}
