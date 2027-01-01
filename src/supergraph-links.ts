import path from 'node:path'

import { normalizeRepositoryPath } from './architecture-markdown.ts'
import { ArchitectureModelError } from './architecture-model.ts'
import { checkEdit } from './authoring-conflict.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { parsedDocument } from './markdown-emitter.ts'
import { requireText } from './naming.ts'
import { findRecordProject, type ProjectTree } from './project-discovery.ts'
import { requireAllowedNamedElements, storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { withStoredRelationships } from './relationship-storage.ts'
import type { RelationInput } from './relation.ts'
import { sliceQualifiedFile, sliceQualifiedId } from './supergraph-id.ts'
import { flowsNeedingRow, storedOwner, superRowRemovalBlocker, type SuperprojectFlowCheck } from './supergraph-row-blockers.ts'
import type {
  ArchitectureDocument,
  ArchitectureElement,
  FilesystemAccessHandler,
  LinkedGromaProject,
  RelationshipConnection,
} from './types.ts'

const RELATIONSHIPS_REL = 'relationships.md'
const RELATIONSHIPS_HEADER = `---\ntype: Groma Relationships\ntitle: Relationships\n---\n\nCross-repository interactions between mounted projects.\n`

export interface SupergraphSliceElements {
  key: string
  root: string
  rawElements: readonly ArchitectureElement[]
}

/** What a map does with the external systems its mounted projects declare. */
export interface ExternalVisibility {
  /** External systems the map hides, with every edge that touches them. */
  suppressed: Set<string>
  /** Hidden external systems that a shared reference replaces, mapped to the system the map shows in their place. */
  replacedBy: Map<string, string>
  linked: Map<string, LinkedGromaProject>
}

export interface SuperprojectLinkIndex {
  elements: ArchitectureElement[]
  byId: Map<string, ArchitectureElement>
  byDocument: Map<string, ArchitectureElement>
  ownerByDiskFile: Map<string, ArchitectureElement>
  diskToDisplayFile: Map<string, string>
  displayToDiskFile: Map<string, string>
  /** Elements this map hides, addressed like the others. Only a nested superproject's flows resolve them. */
  hiddenElements: Pick<ArchitectureElement, 'id' | 'sourceFilename'>[]
  replacedBy: ReadonlyMap<string, string>
}

export interface ResolvedSuperprojectConnection {
  sourceId: string
  targetId: string
  connection: RelationshipConnection
}

export function toPosixRelative(fromRoot: string, targetPath: string): string {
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
  const docDiskPath = toPosixRelative(treeRoot, path.join(slice.root, raw.sourceFilename))
  if (suppressedExternals.has(qualifiedId)) {
    acc.hiddenElements.push({ id: qualifiedId, sourceFilename: docDiskPath })
    return
  }

  const existingActor = raw.kind === 'actor' ? acc.byId.get(raw.id) : undefined
  if (existingActor !== undefined) {
    acc.byDocument.set(docDiskPath, existingActor)
    return
  }

  const mappedCode = raw.code.map(ref => {
    const diskFile = toPosixRelative(treeRoot, path.join(slice.root, ref.file))
    const displayFile = sliceQualifiedFile(slice.key, ref.file)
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
  replacedBy: ReadonlyMap<string, string> = new Map(),
): SuperprojectLinkIndex {
  const acc: SuperprojectLinkIndex = {
    elements: [],
    byId: new Map(),
    byDocument: new Map(),
    ownerByDiskFile: new Map(),
    diskToDisplayFile: new Map(),
    displayToDiskFile: new Map(),
    hiddenElements: [],
    replacedBy,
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

export async function readRelationshipsFile(
  root: string, onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureDocument | undefined> {
  const filesystem = GromaFileSystem.find(root)
  if (filesystem === undefined || !filesystem.exists(RELATIONSHIPS_REL)) return undefined
  return readParsedSuperFile(filesystem, RELATIONSHIPS_REL, onFilesystemAccess)
}

export async function readSuperprojectRelationships(
  treeRoot: string,
  index: SuperprojectLinkIndex,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<StoredRelationship[]> {
  const document = await readRelationshipsFile(treeRoot, onFilesystemAccess)
  return document === undefined ? [] : readStoredSuperRows(document, index)
}

function resolveSuperprojectRelationships(
  key: string,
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
        source: shownSuperEndpoint(index, row.source),
        target: shownSuperEndpoint(index, row.target),
        description: row.description,
        technology: row.technology,
        authored: row.authored,
        storedIn: { superproject: key },
      },
    })
  }
  return resolved
}

/**
 * A superproject of the opened tree: the opened root (key `root`) or, at any depth, a mounted project that mounts
 * projects of its own. It stores cross-repository rows in its `relationships.md` and flows in its `flows/`.
 */
export interface LoadedSuperproject {
  key: string
  root: string
  /** The combined map's elements, addressed by paths relative to this superproject's folder, as its links are. */
  linkIndex: SuperprojectLinkIndex
  rows: StoredRelationship[]
  connections: ResolvedSuperprojectConnection[]
}

/**
 * Reads the records of the superproject with `key`. An error in a nested superproject's file names the file with
 * the project key, as the combined map shows it, so nobody looks for it in the opened root's folder.
 */
export async function readingSuperproject<T>(key: string, read: () => Promise<T>): Promise<T> {
  try {
    return await read()
  } catch (error) {
    if (!(error instanceof ArchitectureModelError)) throw error
    throw new ArchitectureModelError(error.code, sliceQualifiedFile(key, error.sourceFilename), error.detail)
  }
}

/**
 * Reads one superproject's stored rows against every slice of the combined map, whatever its depth in the tree.
 * Its flows need the combined relationships, so loadSuperprojectFlows reads them afterwards.
 */
export async function readSuperprojectRows(
  key: string,
  root: string,
  slices: readonly SupergraphSliceElements[],
  visibility: ExternalVisibility,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<LoadedSuperproject> {
  const linkIndex = buildSuperprojectLinkIndex(root, slices, visibility.suppressed, visibility.replacedBy)
  const rows = await readingSuperproject(key, () => readSuperprojectRelationships(root, linkIndex, onFilesystemAccess))
  return { key, root, linkIndex, rows, connections: resolveSuperprojectRelationships(key, rows, linkIndex) }
}

/** An endpoint a person named, as relationships.md stores it, its owner, and the element it names instead of a file. */
type SuperEndpoint = { stored: string; owner: ArchitectureElement; namedElement?: ArchitectureElement }

function findEndpoint(rawInput: string, index: SuperprojectLinkIndex): SuperEndpoint | undefined {
  const cleaned = normalizeRepositoryPath(rawInput)
  const diskCandidate = index.displayToDiskFile.get(cleaned) ?? cleaned
  const fileOwner = index.ownerByDiskFile.get(diskCandidate)
  if (fileOwner !== undefined) return { stored: diskCandidate, owner: fileOwner }
  const named = index.byId.get(cleaned)
  return named === undefined ? undefined : { stored: named.id, owner: named, namedElement: named }
}

function canonicalEndpoint(rawInput: string, role: 'source' | 'target', index: SuperprojectLinkIndex): SuperEndpoint {
  const endpoint = findEndpoint(rawInput, index)
  if (endpoint === undefined) throw new Error(`unknown ${role} "${rawInput}"`)
  assertLeafEndpoint(endpoint.namedElement, RELATIONSHIPS_REL)
  return endpoint
}

/**
 * A superproject whose relationships.md a write changes, with two views of the elements, both addressed as its links
 * address them. Its rows are written with its own map, the map that opening this superproject shows: only the projects
 * it mounts. A row that linked anything else would drop out of that map. loadSuperprojectAuthoringContext builds one.
 */
export interface SuperprojectWriteTarget {
  /** `root` for the opened root, else the nested superproject's project key. */
  key: string
  root: string
  /** The elements its rows may link. */
  ownMap: SuperprojectLinkIndex
  /** The elements of the combined map, on which the person names endpoints. For the opened root, its own map. */
  combinedMap: SuperprojectLinkIndex
}

/**
 * How a superproject's map shows an endpoint its relationships.md stores, which is also how a command run there
 * names it: a file behind its project key, such as storefront-web/src/app.ts, or an element ID.
 */
function shownSuperEndpoint(index: SuperprojectLinkIndex, stored: string): string {
  return index.diskToDisplayFile.get(stored) ?? stored
}

/** How the relationships.md in `root` stores an endpoint a person named: a path relative to `root`, or an element ID. */
function storedSuperCandidate(rawInput: string, tree: ProjectTree, root: string, index: SuperprojectLinkIndex): string {
  const cleaned = normalizeRepositoryPath(rawInput)
  const fromIndex = index.displayToDiskFile.get(cleaned)
  if (fromIndex !== undefined || index.byId.has(cleaned)) return fromIndex ?? cleaned
  const slash = cleaned.indexOf('/')
  const project = slash > 0 ? findRecordProject(tree, cleaned.slice(0, slash)) : undefined
  if (project !== undefined) return toPosixRelative(root, path.join(project.root, cleaned.slice(slash + 1)))
  return cleaned
}

function findSuperRow(rows: readonly StoredRelationship[], srcStored: string, tgtStored: string): StoredRelationship | undefined {
  return [...rows]
    .sort((a, b) => Number(b.authored) - Number(a.authored))
    .find(item => item.source === srcStored && item.target === tgtStored)
}

function storedSuperRow(
  rows: readonly StoredRelationship[],
  input: { source: string; target: string },
  tree: ProjectTree,
  root: string,
  index: SuperprojectLinkIndex,
): StoredRelationship | undefined {
  return findSuperRow(rows, storedSuperCandidate(input.source, tree, root, index), storedSuperCandidate(input.target, tree, root, index))
}

function requireSuperRow(
  rows: readonly StoredRelationship[],
  input: { source: string; target: string },
  tree: ProjectTree,
  target: SuperprojectWriteTarget,
): StoredRelationship {
  const found = storedSuperRow(rows, input, tree, target.root, target.ownMap)
  if (found !== undefined) return found
  const source = canonicalEndpoint(input.source, 'source', target.ownMap)
  const destination = canonicalEndpoint(input.target, 'target', target.ownMap)
  requireAllowedNamedElements(source.namedElement, destination.namedElement, file => shownSuperEndpoint(target.ownMap, file))
  throw new Error(`${input.source} does not relate to ${input.target}`)
}

/** The row between two endpoints that this superproject's relationships.md stores, its authored copy first. */
export function superRowStoredBy(
  tree: ProjectTree,
  superproject: LoadedSuperproject,
  input: { source: string; target: string },
): StoredRelationship | undefined {
  return storedSuperRow(superproject.rows, input, tree, superproject.root, superproject.linkIndex)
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
    authored: true,
    document: filename,
  }
}

/**
 * Refuses an edit that would move an endpoint off the own map of the superproject that stores the row, first for the
 * flows that step over the row, then with the commands that move it. A nested superproject's map shows only the
 * projects it mounts and would drop a row that links anything else, so such a row belongs in a superproject that
 * mounts both ends, such as the opened root. Moving the endpoint would only take the row away. The advice names only
 * commands, each in the form the superproject it runs in takes: removing the old row is possible only where
 * `groma remove relation` allows it. An endpoint that the combined map lacks too is simply unknown, which
 * canonicalEndpoint reports.
 */
function refuseEditOffOwnMap(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  target: SuperprojectWriteTarget,
  filename: string,
  input: RelationInput,
  flowChecks: readonly SuperprojectFlowCheck[],
): void {
  const newSource = input.newSource ?? input.source
  const newTarget = input.newTarget ?? input.target
  const outside = [newSource, newTarget].find(endpoint =>
    findEndpoint(endpoint, target.ownMap) === undefined && findEndpoint(endpoint, target.combinedMap) !== undefined)
  if (outside === undefined) return
  const usingFlows = flowsNeedingRow(rows.filter(row => row !== current), current, target.ownMap, flowChecks)
  if (usingFlows.length > 0) throw new Error(`cannot change relationship: used by flows ${usingFlows.join(', ')}`)
  const stored = `${target.key} stores this relationship in ${sliceQualifiedFile(target.key, filename)}, and its map `
    + `shows only the projects it mounts, not ${outside}.`
  const add = `groma add relation ${newSource} ${newTarget} --description <text> --technology <text>`
  if (superRowRemovalBlocker(rows, current, target, []) === undefined) {
    const remove = `groma remove relation ${shownSuperEndpoint(target.ownMap, current.source)} `
      + shownSuperEndpoint(target.ownMap, current.target)
    throw new Error(`${stored} Remove it here with: ${remove}, then add the new relationship here with: ${add}`)
  }
  throw new Error(`${stored} The new relationship can be added here with: ${add}. The existing row stays in `
    + `${target.key}'s map: Groma has no command that removes a current authored relationship.`)
}

function applyEditedSuperRows(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  target: SuperprojectWriteTarget,
  filename: string,
  input: RelationInput,
  flowChecks: readonly SuperprojectFlowCheck[],
): { next: StoredRelationship[]; ownerId: string } {
  if (!hasSuperEditField(input)) throw new Error('--description, --technology, --new-source or --new-target is required')
  refuseEditOffOwnMap(rows, current, target, filename, input, flowChecks)
  const index = target.ownMap
  const newSourceInput = input.newSource ?? input.source
  const newTargetInput = input.newTarget ?? input.target
  const nextSrc = canonicalEndpoint(newSourceInput, 'source', index)
  const nextTgt = canonicalEndpoint(newTargetInput, 'target', index)
  requireAllowedNamedElements(nextSrc.namedElement, nextTgt.namedElement, file => shownSuperEndpoint(index, file))
  const changed = nextSrc.stored !== current.source || nextTgt.stored !== current.target
  if (changed && findSuperRow(rows, nextSrc.stored, nextTgt.stored)?.authored) {
    throw new Error(`${newSourceInput} already relates to ${newTargetInput}; use groma edit relation`)
  }
  checkEdit(input.original, current, { description: input.description?.trim(), technology: input.technology?.trim() })
  const next = [...rows.filter(r => r !== current), updatedSuperRow(current, nextSrc.stored, nextTgt.stored, filename, input)]
  const broken = flowsNeedingRow(next, current, index, flowChecks)
  if (broken.length > 0) throw new Error(`cannot change relationship: used by flows ${broken.join(', ')}`)
  return { next, ownerId: nextSrc.owner.id }
}

function applyRemovedSuperRows(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  target: SuperprojectWriteTarget,
  flowChecks: readonly SuperprojectFlowCheck[],
): { next: StoredRelationship[]; ownerId: string } {
  const blocker = superRowRemovalBlocker(rows, current, target, flowChecks)
  if (blocker !== undefined) throw new Error(blocker)
  return { next: rows.filter(r => r !== current), ownerId: storedOwner(target.ownMap, current.source)?.id ?? 'relationships' }
}

type SuperRowAction = 'add' | 'edit' | 'remove'

function computeNextSuperRows(
  action: SuperRowAction,
  rows: readonly StoredRelationship[],
  input: RelationInput,
  tree: ProjectTree,
  target: SuperprojectWriteTarget,
  filename: string,
  flowChecks: readonly SuperprojectFlowCheck[],
): { next: StoredRelationship[]; ownerId: string } {
  const index = target.ownMap
  if (action === 'edit') {
    const current = requireSuperRow(rows, input, tree, target)
    return applyEditedSuperRows(rows, current, target, filename, input, flowChecks)
  }
  if (action === 'remove') {
    const current = requireSuperRow(rows, input, tree, target)
    return applyRemovedSuperRows(rows, current, target, flowChecks)
  }
  const src = canonicalEndpoint(input.source, 'source', index)
  const tgt = canonicalEndpoint(input.target, 'target', index)
  requireAllowedNamedElements(src.namedElement, tgt.namedElement, file => shownSuperEndpoint(index, file))
  const current = findSuperRow(rows, src.stored, tgt.stored)
  const description = requireText(input.description, '--description')
  const technology = requireText(input.technology, '--technology')
  if (current?.authored) throw new Error(`${input.source} already relates to ${input.target}; use groma edit relation`)
  const next: StoredRelationship[] = [...rows.filter(r => r !== current), {
    source: src.stored, target: tgt.stored, description, technology, authored: true, document: filename,
  }]
  return { next, ownerId: src.owner.id }
}

/** Writes one row in the relationships.md of `target`, the opened root or a nested superproject, with its own map. */
export async function writeSuperprojectRelation(
  tree: ProjectTree,
  target: SuperprojectWriteTarget,
  action: SuperRowAction,
  input: RelationInput,
  flowChecks: readonly SuperprojectFlowCheck[] = [],
): Promise<string> {
  const filesystem = GromaFileSystem.open(target.root)
  return filesystem.withAccess(async () => {
    const { filename, baseSource, rows } = await readOrInitSuperRows(filesystem, target.ownMap)
    const { next, ownerId } = computeNextSuperRows(action, rows, input, tree, target, filename, flowChecks)
    await filesystem.writeSource(filename, withStoredRelationships(baseSource, filename, next, target.ownMap.byId))
    return ownerId
  })
}
