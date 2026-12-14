import path from 'node:path'

import { normalizeRepositoryPath } from './architecture-markdown.ts'
import { ArchitectureModelError } from './architecture-model.ts'
import { checkEdit } from './authoring-conflict.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { parsedDocument } from './markdown-emitter.ts'
import { requireText } from './naming.ts'
import { isVirtualComponent } from './origin.ts'
import { directoryIdentity, type ProjectTree } from './project-discovery.ts'
import { allowsNamedElements, storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { withStoredRelationships } from './relationship-storage.ts'
import { hasCheckedOutSourceTree, isStaleRelationshipEndpoint, relationshipRemovalBlocker } from './removable.ts'
import type { RelationInput } from './relation.ts'
import { sliceQualifiedId } from './supergraph-id.ts'
import type {
  ArchitectureDocument,
  ArchitectureElement,
  ArchitectureFlow,
  ElementStatus,
  FilesystemAccessHandler,
  RelationshipConnection,
} from './types.ts'

const RELATIONSHIPS_REL = 'relationships.md'
const RELATIONSHIPS_HEADER = `---\ntype: Groma Relationships\ntitle: Relationships\n---\n\nCross-repository interactions between mounted projects.\n`

export interface SupergraphSliceElements {
  key: string
  root: string
  rawElements: readonly ArchitectureElement[]
}

export interface SuperprojectLinkIndex {
  elements: ArchitectureElement[]
  byId: Map<string, ArchitectureElement>
  byDocument: Map<string, ArchitectureElement>
  ownerByDiskFile: Map<string, ArchitectureElement>
  diskToDisplayFile: Map<string, string>
  displayToDiskFile: Map<string, string>
}

export interface ResolvedSuperprojectConnection {
  sourceId: string
  targetId: string
  connection: RelationshipConnection
}

function toPosixRelative(fromRoot: string, targetPath: string): string {
  return path.relative(fromRoot, targetPath).split(path.sep).join('/')
}

function assertLeafEndpoint(element: ArchitectureElement | undefined, filename: string): void {
  if (element !== undefined && !element.external && (element.kind === 'system' || element.kind === 'container')) {
    throw new ArchitectureModelError(
      'INVALID_RELATIONSHIP',
      filename,
      `${element.id}: relationships must connect source files, components, actors, or unmounted external systems`,
    )
  }
}

function indexSliceElement(
  treeRoot: string,
  slice: SupergraphSliceElements,
  raw: ArchitectureElement,
  suppressedExternals: ReadonlySet<string>,
  acc: SuperprojectLinkIndex,
): void {
  const qualifiedId = raw.kind === 'actor' ? raw.id : sliceQualifiedId(slice.key, raw.id)
  if (suppressedExternals.has(qualifiedId)) return

  const docDiskPath = toPosixRelative(treeRoot, path.join(slice.root, raw.sourceFilename))
  const existingActor = raw.kind === 'actor' ? acc.byId.get(raw.id) : undefined
  if (existingActor !== undefined) {
    acc.byDocument.set(docDiskPath, existingActor)
    return
  }

  const mappedCode = raw.code.map(ref => {
    const diskFile = toPosixRelative(treeRoot, path.join(slice.root, ref.file))
    const displayFile = slice.key === 'root' ? ref.file : `${slice.key}/${ref.file}`
    acc.diskToDisplayFile.set(diskFile, displayFile)
    acc.displayToDiskFile.set(displayFile, diskFile)
    return { ...ref, file: diskFile }
  })

  const parentId = raw.parentId === null ? null : sliceQualifiedId(slice.key, raw.parentId)
  const mapped: ArchitectureElement = { ...raw, id: qualifiedId, parentId, sourceFilename: docDiskPath, code: mappedCode }
  acc.elements.push(mapped)
  acc.byId.set(mapped.id, mapped)
  acc.byDocument.set(docDiskPath, mapped)
  for (const codeRef of mappedCode) acc.ownerByDiskFile.set(codeRef.file, mapped)
}

export function buildSuperprojectLinkIndex(
  treeRoot: string,
  slices: readonly SupergraphSliceElements[],
  suppressedExternals: ReadonlySet<string>,
): SuperprojectLinkIndex {
  const acc: SuperprojectLinkIndex = {
    elements: [],
    byId: new Map(),
    byDocument: new Map(),
    ownerByDiskFile: new Map(),
    diskToDisplayFile: new Map(),
    displayToDiskFile: new Map(),
  }
  for (const slice of slices) {
    for (const raw of slice.rawElements) indexSliceElement(treeRoot, slice, raw, suppressedExternals, acc)
  }
  return acc
}

export async function readParsedSuperFile(
  filesystem: GromaFileSystem,
  relPath: string,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureDocument> {
  onFilesystemAccess?.({ operation: 'read-file', filename: filesystem.absolute(relPath) })
  const source = await filesystem.read(relPath)
  return parsedDocument(filesystem.sourceFilename(relPath), source)
}

export function aliasedSuperElements(index: SuperprojectLinkIndex): ArchitectureElement[] {
  return [...index.byDocument.entries()].map(([sourceFilename, element]) => ({ ...element, sourceFilename }))
}

function readStoredSuperRows(document: ArchitectureDocument, index: SuperprojectLinkIndex): StoredRelationship[] {
  const rows = storedRelationships([document], aliasedSuperElements(index), (code, filename, message) => {
    throw new ArchitectureModelError(code, filename, message)
  })
  for (const row of rows) {
    assertLeafEndpoint(index.byId.get(row.source), document.sourceFilename)
    assertLeafEndpoint(index.byId.get(row.target), document.sourceFilename)
  }
  return rows
}

export async function readSuperprojectRelationships(
  treeRoot: string,
  index: SuperprojectLinkIndex,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<StoredRelationship[]> {
  const filesystem = GromaFileSystem.find(treeRoot)
  if (filesystem === undefined || !filesystem.exists(RELATIONSHIPS_REL)) return []
  const document = await readParsedSuperFile(filesystem, RELATIONSHIPS_REL, onFilesystemAccess)
  return readStoredSuperRows(document, index)
}

export function resolveSuperprojectRelationships(
  rows: readonly StoredRelationship[],
  index: SuperprojectLinkIndex,
): ResolvedSuperprojectConnection[] {
  const resolved: ResolvedSuperprojectConnection[] = []

  for (const row of rows) {
    const sourceOwner = index.ownerByDiskFile.get(row.source) ?? index.byId.get(row.source)
    const targetOwner = index.ownerByDiskFile.get(row.target) ?? index.byId.get(row.target)
    if (sourceOwner === undefined || targetOwner === undefined || sourceOwner.id === targetOwner.id) continue
    resolved.push({
      sourceId: sourceOwner.id,
      targetId: targetOwner.id,
      connection: {
        source: index.diskToDisplayFile.get(row.source) ?? row.source,
        target: index.diskToDisplayFile.get(row.target) ?? row.target,
        description: row.description,
        technology: row.technology,
        status: row.status,
        authored: row.authored,
      },
    })
  }
  return resolved
}

function canonicalEndpoint(
  rawInput: string,
  role: 'source' | 'target',
  index: SuperprojectLinkIndex,
): { stored: string; owner: ArchitectureElement; namedElement?: ArchitectureElement } {
  const cleaned = normalizeRepositoryPath(rawInput)
  const diskCandidate = index.displayToDiskFile.get(cleaned) ?? cleaned
  const fileOwner = index.ownerByDiskFile.get(diskCandidate)
  if (fileOwner !== undefined) return { stored: diskCandidate, owner: fileOwner }
  const named = index.byId.get(cleaned)
  if (named === undefined) throw new Error(`unknown ${role} "${rawInput}"`)
  assertLeafEndpoint(named, RELATIONSHIPS_REL)
  return { stored: named.id, owner: named, namedElement: named }
}

export function displaySuperEndpoint(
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
    const rel = toPosixRelative(slice.root, absolute)
    if (rel === '' || rel === '..' || rel.startsWith('../') || path.posix.isAbsolute(rel)) continue
    display = slice.key === 'root' ? rel : `${slice.key}/${rel}`
    longestRoot = slice.root.length
  }
  return display
}

function storedSuperCandidate(
  rawInput: string,
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  canonicalTreeRoot: string,
): string {
  const cleaned = normalizeRepositoryPath(rawInput)
  const fromIndex = index.displayToDiskFile.get(cleaned)
  if (fromIndex !== undefined || index.byId.has(cleaned)) return fromIndex ?? cleaned
  const slash = cleaned.indexOf('/')
  if (slash > 0) {
    const slice = tree.architectureProjects.find(project => project.key === cleaned.slice(0, slash))
    if (slice !== undefined) return toPosixRelative(canonicalTreeRoot, path.join(slice.root, cleaned.slice(slash + 1)))
  }
  return cleaned
}

function findSuperRow(rows: readonly StoredRelationship[], srcStored: string, tgtStored: string): StoredRelationship | undefined {
  return [...rows]
    .sort((a, b) => Number(b.authored) - Number(a.authored))
    .find(item => item.source === srcStored && item.target === tgtStored)
}

function requireSuperRow(
  rows: readonly StoredRelationship[],
  input: { source: string; target: string },
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  canonicalTreeRoot: string,
): StoredRelationship {
  const srcStored = storedSuperCandidate(input.source, tree, index, canonicalTreeRoot)
  const tgtStored = storedSuperCandidate(input.target, tree, index, canonicalTreeRoot)
  const found = findSuperRow(rows, srcStored, tgtStored)
  if (found !== undefined) return found
  canonicalEndpoint(input.source, 'source', index)
  canonicalEndpoint(input.target, 'target', index)
  throw new Error(`${input.source} does not relate to ${input.target}`)
}

function remainingEdgeFlowBlockers(
  remainingRows: readonly StoredRelationship[],
  index: SuperprojectLinkIndex,
  srcOwner: ArchitectureElement | undefined,
  tgtOwner: ArchitectureElement | undefined,
  activeFlows: readonly ArchitectureFlow[],
): string[] {
  if (!srcOwner || !tgtOwner) return []
  const stillConnected = remainingRows.some(row => {
    const rowSrc = index.ownerByDiskFile.get(row.source) ?? index.byId.get(row.source)
    const rowTgt = index.ownerByDiskFile.get(row.target) ?? index.byId.get(row.target)
    return rowSrc?.id === srcOwner.id && rowTgt?.id === tgtOwner.id
  })
  if (stillConnected) return []
  return activeFlows
    .filter(fl => fl.steps.some(st => st.source === srcOwner.id && st.target === tgtOwner.id))
    .map(fl => fl.id)
}

async function readOrInitSuperRows(
  filesystem: GromaFileSystem,
  index: SuperprojectLinkIndex,
): Promise<{ filename: string; baseSource: string; rows: StoredRelationship[] }> {
  const filename = filesystem.sourceFilename(RELATIONSHIPS_REL)
  if (!filesystem.exists(RELATIONSHIPS_REL)) return { filename, baseSource: RELATIONSHIPS_HEADER, rows: [] }
  const baseSource = await filesystem.read(RELATIONSHIPS_REL)
  const doc = await parsedDocument(filename, baseSource)
  return { filename, baseSource, rows: readStoredSuperRows(doc, index) }
}

function hasSuperEditField(input: RelationInput): boolean {
  return [input.description, input.technology, input.newSource, input.newTarget].some(value => value !== undefined)
}

function updatedSuperRow(
  current: StoredRelationship,
  nextSrcStored: string,
  nextTgtStored: string,
  filename: string,
  input: RelationInput,
): StoredRelationship {
  return {
    source: nextSrcStored,
    target: nextTgtStored,
    description: input.description !== undefined ? requireText(input.description, '--description') : current.description,
    technology: input.technology !== undefined ? requireText(input.technology, '--technology') : current.technology,
    status: current.authored ? current.status : 'stable',
    authored: true,
    document: filename,
  }
}

function applyEditedSuperRows(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  index: SuperprojectLinkIndex,
  filename: string,
  input: RelationInput,
  activeFlows: readonly ArchitectureFlow[],
): { next: StoredRelationship[]; ownerId: string } {
  if (!hasSuperEditField(input)) throw new Error('--description, --technology, --new-source or --new-target is required')
  const newSourceInput = input.newSource ?? input.source
  const newTargetInput = input.newTarget ?? input.target
  const nextSrc = canonicalEndpoint(newSourceInput, 'source', index)
  const nextTgt = canonicalEndpoint(newTargetInput, 'target', index)
  if (!allowsNamedElements(nextSrc.namedElement, nextTgt.namedElement)) {
    throw new Error('code relationships require source-file endpoints')
  }
  const changed = nextSrc.stored !== current.source || nextTgt.stored !== current.target
  if (changed && findSuperRow(rows, nextSrc.stored, nextTgt.stored)?.authored) {
    throw new Error(`${newSourceInput} already relates to ${newTargetInput}; use groma edit relation`)
  }
  checkEdit(input.original, current, { description: input.description?.trim(), technology: input.technology?.trim() })
  const next = [...rows.filter(r => r !== current), updatedSuperRow(current, nextSrc.stored, nextTgt.stored, filename, input)]
  const oldSrc = index.ownerByDiskFile.get(current.source) ?? index.byId.get(current.source)
  const oldTgt = index.ownerByDiskFile.get(current.target) ?? index.byId.get(current.target)
  const broken = remainingEdgeFlowBlockers(next, index, oldSrc, oldTgt, activeFlows)
  if (broken.length > 0) throw new Error(`cannot change relationship: used by flows ${broken.join(', ')}`)
  return { next, ownerId: nextSrc.owner.id }
}

function applyRemovedSuperRows(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  canonicalTreeRoot: string,
  index: SuperprojectLinkIndex,
  activeFlows: readonly ArchitectureFlow[],
): { next: StoredRelationship[]; ownerId: string } {
  const srcOwner = index.ownerByDiskFile.get(current.source) ?? index.byId.get(current.source)
  const tgtOwner = index.ownerByDiskFile.get(current.target) ?? index.byId.get(current.target)
  const checkedOut = hasCheckedOutSourceTree(canonicalTreeRoot, index.elements)
  const next = rows.filter(r => r !== current)
  const hasVirtual = (srcOwner !== undefined && isVirtualComponent(srcOwner)) || (tgtOwner !== undefined && isVirtualComponent(tgtOwner))
  const hasStaleEnd = isStaleRelationshipEndpoint(canonicalTreeRoot, checkedOut, index.byId.has(current.source), srcOwner !== undefined, current.source)
    || isStaleRelationshipEndpoint(canonicalTreeRoot, checkedOut, index.byId.has(current.target), tgtOwner !== undefined, current.target)
  const usingFlows = remainingEdgeFlowBlockers(next, index, srcOwner, tgtOwner, activeFlows)
  const blocker = relationshipRemovalBlocker(current, hasVirtual, usingFlows, hasStaleEnd)
  if (blocker !== undefined) throw new Error(blocker)
  return { next, ownerId: srcOwner?.id ?? 'relationships' }
}

function computeNextSuperRows(
  action: 'add' | 'draft' | 'edit' | 'accept' | 'remove',
  rows: readonly StoredRelationship[],
  input: RelationInput,
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  canonicalTreeRoot: string,
  filename: string,
  activeFlows: readonly ArchitectureFlow[],
): { next: StoredRelationship[]; ownerId: string } {
  if (action === 'edit') {
    const current = requireSuperRow(rows, input, tree, index, canonicalTreeRoot)
    return applyEditedSuperRows(rows, current, index, filename, input, activeFlows)
  }
  if (action === 'remove') {
    const current = requireSuperRow(rows, input, tree, index, canonicalTreeRoot)
    return applyRemovedSuperRows(rows, current, canonicalTreeRoot, index, activeFlows)
  }
  const src = canonicalEndpoint(input.source, 'source', index)
  const tgt = canonicalEndpoint(input.target, 'target', index)
  if (!allowsNamedElements(src.namedElement, tgt.namedElement)) {
    throw new Error('code relationships require source-file endpoints')
  }
  const current = findSuperRow(rows, src.stored, tgt.stored)
  if (action === 'accept') {
    if (current === undefined) throw new Error(`${input.source} does not relate to ${input.target}`)
    if (!current.authored || current.status !== 'draft') throw new Error('relationship is not a draft')
    return { next: [...rows.filter(r => r !== current), { ...current, status: 'stable' }], ownerId: src.owner.id }
  }
  const description = requireText(input.description, '--description')
  const technology = requireText(input.technology, '--technology')
  if (current?.authored) throw new Error(`${input.source} already relates to ${input.target}; use groma edit relation`)
  const status: ElementStatus = action === 'draft' ? 'draft' : 'stable'
  const next: StoredRelationship[] = [...rows.filter(r => status === 'stable' ? r !== current : true), {
    source: src.stored, target: tgt.stored, description, technology, status, authored: true, document: filename,
  }]
  return { next, ownerId: src.owner.id }
}

export async function writeSuperprojectRelation(
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  action: 'add' | 'draft' | 'edit' | 'accept' | 'remove',
  input: RelationInput,
  activeFlows: readonly ArchitectureFlow[],
): Promise<string> {
  const canonicalTreeRoot = (await directoryIdentity(tree.root))?.canonicalRoot ?? path.resolve(tree.root)
  const filesystem = GromaFileSystem.open(tree.root)
  const { filename, baseSource, rows } = await readOrInitSuperRows(filesystem, index)
  const { next, ownerId } = computeNextSuperRows(action, rows, input, tree, index, canonicalTreeRoot, filename, activeFlows)
  await filesystem.writeSource(filename, withStoredRelationships(baseSource, filename, next, index.byId))
  return ownerId
}
