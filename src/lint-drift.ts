import { existsSync } from 'node:fs'
import path from 'node:path'

import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { directoryIdentity, type ProjectTree } from './project-discovery.ts'
import { storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { hasCheckedOutSourceTree, isStaleRelationshipEndpoint } from './removable.ts'
import { sourceIndex } from './source-index.ts'
import { sliceQualifiedFile } from './supergraph-id.ts'
import {
  buildSuperprojectLinkIndex,
  readSuperprojectRelationships,
  type SuperprojectLinkIndex,
  type SupergraphSliceElements,
} from './supergraph-links.ts'
import type { ArchitectureDocument, ArchitectureElement, StaleRelationship } from './types.ts'

function staleRelationships(
  root: string,
  elements: readonly ArchitectureElement[],
  rows: readonly StoredRelationship[],
): StaleRelationship[] {
  if (!rows.some(row => row.authored)) return []
  const ids = new Set(elements.map(element => element.id))
  const { byFile } = sourceIndex(elements)
  const checkedOut = hasCheckedOutSourceTree(root, elements)
  function issue(file: string) {
    if (!isStaleRelationshipEndpoint(root, checkedOut, ids.has(file), byFile.has(file), file)) return
    return existsSync(path.join(root, file)) ? 'unowned' : 'missing'
  }

  const stale: StaleRelationship[] = []
  for (const row of rows) {
    if (!row.authored) continue
    const sourceIssue = issue(row.source)
    const targetIssue = issue(row.target)
    if (sourceIssue || targetIssue) stale.push({ ...row, sourceIssue, targetIssue })
  }
  return stale
}

function formatStaleRelationshipItem(row: StaleRelationship): string {
  const { source, target, document, sourceIssue, targetIssue } = row
  const reasons = [
    sourceIssue && `${sourceIssue} file ${source}`,
    targetIssue && `${targetIssue} file ${target}`,
  ].filter(Boolean)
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

export function reviewRepositoryLinks(
  repositoryRoot: string,
  documents: readonly ArchitectureDocument[],
  elements: readonly ArchitectureElement[],
) {
  const stored = storedRelationships(documents, elements, (_code, filename, message) => {
    throw new Error(`${filename}: ${message}`)
  })
  return { stored, stale: staleRelationships(repositoryRoot, elements, stored) }
}

/** How the combined map names a stored endpoint: its display path or element ID, even for a file deleted since. */
function displaySuperEndpoint(
  canonicalTreeRoot: string,
  slices: readonly Pick<SupergraphSliceElements, 'key' | 'root'>[],
  index: SuperprojectLinkIndex,
  rawEndpoint: string,
): string {
  const mapped = index.diskToDisplayFile.get(rawEndpoint)
  if (mapped !== undefined || index.byId.has(rawEndpoint)) return mapped ?? rawEndpoint
  const absolute = path.resolve(canonicalTreeRoot, rawEndpoint)
  // A deleted file no longer has an owner. The deepest mounted folder still supplies its project key.
  let display = rawEndpoint
  let longestRoot = 0
  for (const slice of slices) {
    if (slice.root.length <= longestRoot) continue
    const rel = path.relative(slice.root, absolute).split(path.sep).join('/')
    if (rel === '' || rel === '..' || rel.startsWith('../') || path.posix.isAbsolute(rel)) continue
    display = sliceQualifiedFile(slice.key, rel)
    longestRoot = slice.root.length
  }
  return display
}

export function reviewSuperprojectLinks(
  root: string,
  slices: readonly SupergraphSliceElements[],
  index: SuperprojectLinkIndex,
  rows: readonly StoredRelationship[],
): StaleRelationship[] {
  return staleRelationships(root, index.elements, rows).map(row => ({
    ...row,
    source: displaySuperEndpoint(root, slices, index, row.source),
    target: displaySuperEndpoint(root, slices, index, row.target),
  }))
}

/** Reports stale authored/draft file relationships and waiting detached rows from saved single-repo Markdown alone. */
export function collectRepositoryDriftItems(
  repositoryRoot: string,
  documents: readonly ArchitectureDocument[],
  elements: readonly ArchitectureElement[],
): string[] {
  const { stored, stale } = reviewRepositoryLinks(repositoryRoot, documents, elements)
  return [...stale.map(formatStaleRelationshipItem), ...collectWaitingComponentItems(elements, stored)]
}

export async function crossProjectDrift(root: string, slices: readonly SupergraphSliceElements[]): Promise<StaleRelationship[]> {
  const index = buildSuperprojectLinkIndex(root, slices, new Set())
  const rows = await readSuperprojectRelationships(root, index)
  return reviewSuperprojectLinks(root, slices, index, rows)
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
  const stale = await crossProjectDrift(canonicalTreeRoot, slices)
  return [...items, ...stale.map(formatStaleRelationshipItem)]
}
