import { existsSync } from 'node:fs'
import path from 'node:path'

import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { directoryIdentity, type ProjectTree } from './project-discovery.ts'
import { storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { hasCheckedOutSourceTree, isStaleRelationshipEndpoint } from './removable.ts'
import { sourceIndex } from './source-index.ts'
import {
  aliasedSuperElements,
  buildSuperprojectLinkIndex,
  displaySuperEndpoint,
  readParsedSuperFile,
  type SupergraphSliceElements,
} from './supergraph-links.ts'
import type { ArchitectureDocument, ArchitectureElement } from './types.ts'

function endpointDriftReason(
  rootDir: string,
  checkedOutSources: boolean,
  diskEndpoint: string,
  isElement: boolean,
  isOwnedFile: boolean,
  displayEndpoint = diskEndpoint,
): string | undefined {
  if (!isStaleRelationshipEndpoint(rootDir, checkedOutSources, isElement, isOwnedFile, diskEndpoint)) {
    return undefined
  }
  if (checkedOutSources && !existsSync(path.join(rootDir, diskEndpoint))) {
    return `missing file ${displayEndpoint}`
  }
  return existsSync(path.join(rootDir, diskEndpoint))
    ? `unowned file ${displayEndpoint}`
    : `missing file ${displayEndpoint}`
}

function formatStaleRelationshipItem(
  source: string,
  target: string,
  document: string,
  reasons: readonly string[],
): string {
  return [
    `stale relationship  ${source} -> ${target}  ${document}`,
    `  ${reasons.join('; ')}`,
    `  repoint with groma edit relation ${source} ${target} --new-source/--new-target <file>, or remove with groma remove relation ${source} ${target}`,
  ].join('\n')
}

function collectWaitingComponentItems(
  elements: readonly ArchitectureElement[],
  stored: readonly StoredRelationship[],
): string[] {
  const items: string[] = []
  for (const element of elements) {
    if (element.kind !== 'component') continue
    const owned = new Set(element.code.map(ref => ref.file))
    const waiting = stored.filter(row => row.document === element.sourceFilename && row.source !== element.id && !owned.has(row.source))
    if (waiting.length === 0) continue
    items.push([
      `waiting detached relationships  ${element.id}  ${element.sourceFilename}`,
      ...waiting.map(row => `  ${row.source} -> ${row.target} (${row.authored ? 'authored' : 'derived'})`),
      `  run groma scan to transfer live files, or repoint/remove stale rows before removing ${element.id}`,
    ].join('\n'))
  }
  return items
}

/** Reports stale authored/draft file relationships and waiting detached rows from saved single-repo Markdown alone. */
export function collectRepositoryDriftItems(
  repositoryRoot: string,
  documents: readonly ArchitectureDocument[],
  elements: readonly ArchitectureElement[],
): string[] {
  const index = sourceIndex(elements)
  const elementIds = new Set(elements.map(element => element.id))
  const checkedOutSources = hasCheckedOutSourceTree(repositoryRoot, elements)
  const stored = storedRelationships(documents, elements, (_code, filename, message) => {
    throw new Error(`${filename}: ${message}`)
  })
  const items: string[] = []
  for (const row of stored) {
    if (!row.authored) continue
    const reasons = [
      endpointDriftReason(repositoryRoot, checkedOutSources, row.source, elementIds.has(row.source), index.byFile.has(row.source)),
      endpointDriftReason(repositoryRoot, checkedOutSources, row.target, elementIds.has(row.target), index.byFile.has(row.target)),
    ].filter((reason): reason is string => reason !== undefined)
    if (reasons.length > 0) {
      items.push(formatStaleRelationshipItem(row.source, row.target, row.document, reasons))
    }
  }
  items.push(...collectWaitingComponentItems(elements, stored))
  return items
}

/** Reports stale cross-repository relationships in `<superproject>/groma/relationships.md` without requiring scanners. */
export async function collectSuperprojectDriftItems(tree: ProjectTree): Promise<string[]> {
  const canonicalTreeRoot = (await directoryIdentity(tree.root))?.canonicalRoot ?? path.resolve(tree.root)
  const items: string[] = []
  const slices: SupergraphSliceElements[] = []
  if (tree.hasBundle) {
    const rootRecords = await loadArchitecture(canonicalTreeRoot)
    const rootElements = buildArchitectureModel(rootRecords.documents).elements
    items.push(...collectRepositoryDriftItems(canonicalTreeRoot, rootRecords.documents, rootElements))
    slices.push({ key: 'root', root: canonicalTreeRoot, rawElements: rootElements })
  }
  const filesystem = GromaFileSystem.find(canonicalTreeRoot)
  if (filesystem === undefined || !filesystem.exists('relationships.md')) return items

  for (const project of tree.architectureProjects) {
    const records = await loadArchitecture(project.root)
    slices.push({ key: project.key, root: project.root, rawElements: buildArchitectureModel(records.documents).elements })
  }
  const index = buildSuperprojectLinkIndex(canonicalTreeRoot, slices, new Set())
  const doc = await readParsedSuperFile(filesystem, 'relationships.md')
  const rows = storedRelationships([doc], aliasedSuperElements(index), (_code, filename, message) => {
    throw new Error(`${filename}: ${message}`)
  })

  const checkedOutSources = hasCheckedOutSourceTree(canonicalTreeRoot, index.elements)
  for (const row of rows) {
    const displaySource = displaySuperEndpoint(canonicalTreeRoot, slices, index, row.source)
    const displayTarget = displaySuperEndpoint(canonicalTreeRoot, slices, index, row.target)
    const reasons = [
      endpointDriftReason(canonicalTreeRoot, checkedOutSources, row.source, index.byId.has(row.source), index.ownerByDiskFile.has(row.source), displaySource),
      endpointDriftReason(canonicalTreeRoot, checkedOutSources, row.target, index.byId.has(row.target), index.ownerByDiskFile.has(row.target), displayTarget),
    ].filter((reason): reason is string => reason !== undefined)
    if (reasons.length > 0) {
      items.push(formatStaleRelationshipItem(displaySource, displayTarget, row.document, reasons))
    }
  }
  return items
}
