import {
  collectNodes, nodeText, relationshipTargetFilename, sectionTables, tableHeaderNames, tableRows, withoutSections,
} from './architecture-markdown.ts'
import { ArchitectureModelError } from './architecture-model.ts'
import { elementLink } from './element-links.ts'
import { isArchitectureId } from './naming.ts'
import { splitSupergraphId } from './supergraph-id.ts'
import type { ArchitectureDocument, ArchitectureElement, MarkdownElement } from './types.ts'

const sectionName = 'System mappings'
const headings = new Set([`## ${sectionName}`])
type Elements = ReadonlyMap<string, ArchitectureElement>

function invalid(filename: string, message: string): never {
  throw new ArchitectureModelError('INVALID_RELATIONSHIP', filename, message)
}

function mappingRow(row: MarkdownElement, filename: string, byDocument: Elements) {
  const [external, represents] = collectNodes(row, 'td')
  const id = nodeText(external).trim()
  if (!isArchitectureId(id)) invalid(filename, `expected a local external ID, got "${id}"`)
  const links = collectNodes(represents, 'a')
  if (links.length !== 1) invalid(filename, `${id} must link to one system`)
  const file = relationshipTargetFilename(filename, links[0]![1].href)
  const target = file === null ? undefined : byDocument.get(file)
  if (target?.kind !== 'system') invalid(filename, `${id} must link to a system on this map`)
  return { id, target }
}

export function readSystemMappings(document: ArchitectureDocument | undefined, byDocument: Elements) {
  const targets = new Map<string, ArchitectureElement>()
  if (!document) return targets
  const filename = document.sourceFilename
  for (const { section, table } of sectionTables(document)) {
    if (section !== sectionName) continue
    if (tableHeaderNames(table).join('|') !== 'External ID|Represents') {
      invalid(filename, 'System mappings must use columns "External ID | Represents"')
    }
    for (const row of tableRows(table)) {
      const { id, target } = mappingRow(row, filename, byDocument)
      if (targets.has(id)) invalid(filename, `more than one system mapping for "${id}"`)
      targets.set(id, target)
    }
  }
  return targets
}

export function withSystemMappings(source: string, filename: string, targets: Elements): string {
  const base = withoutSections(source, headings)
  if (!targets.size) return base
  const rows = [...targets].map(([id, target]) => `| \`${id}\` | ${elementLink(filename, target)} |`)
  return [
    base.trimEnd(), '', `## ${sectionName}`, '', '| External ID | Represents |', '| --- | --- |', ...rows, '',
  ].join('\n')
}

/** One superproject chooses what its external IDs represent. Stored endpoints keep their original project and ID. */
export class SystemMappings {
  private readonly byId: Elements
  readonly targets: Elements

  constructor(byId: Elements, targets: Elements) {
    this.byId = byId
    this.targets = targets
  }

  /** Prepare a map change without touching the live table until its flows have been checked. */
  withTarget(externalId: string, targetId: string | null): SystemMappings {
    const targets = new Map(this.targets)
    if (targetId === null) {
      if (!targets.delete(externalId)) throw new Error(`no system mapping for "${externalId}"`)
    } else {
      if (!isArchitectureId(externalId)) throw new Error(`expected a local external ID, got "${externalId}"`)
      const target = this.byId.get(targetId)
      if (target?.kind !== 'system') throw new Error(`"${targetId}" must name a system on this map`)
      targets.set(externalId, target)
    }
    return new SystemMappings(this.byId, targets)
  }

  /** An internal system replaces the placeholder with its own architecture. Only an external can inherit arrows. */
  shown(id: string): string | undefined {
    if (!this.byId.get(id)?.external) return id
    const target = this.targets.get(splitSupergraphId(id).localId)
    if (!target) return id
    return target.external ? target.id : undefined
  }

  /** Only the additional endpoint pairs a page or flow can name through this map's shared systems. */
  sharedConnections(links: readonly { sourceId: string; targetId: string }[]) {
    if (!this.targets.size) return []
    return links.flatMap(({ sourceId, targetId }) => {
      const shown = this.connection(sourceId, targetId)
      if (!shown || (sourceId === shown.source && targetId === shown.target)) return []
      return [shown]
    })
  }

  connection(source: string, target: string) {
    const from = this.shown(source)
    const to = this.shown(target)
    if (from === undefined || to === undefined) return
    // A mapping can collapse a step. An actual self-link in a document still goes through validation.
    if (from === to && source !== target) return
    return { source: from, target: to }
  }
}
