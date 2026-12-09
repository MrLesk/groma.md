import path from 'node:path'

import { renderFrontmatter } from 'comark/render'

import { inlineLinkTarget, normalizeRepositoryPath } from './architecture-markdown.ts'
import { ArchitectureModelError } from './architecture-model.ts'
import { checkEdit, type EditValues } from './authoring-conflict.ts'
import { elementLink, withElementLinks } from './element-links.ts'
import { stepsSection } from './flow-authoring.ts'
import { resolveFlows, type FlowResolutionModel } from './flow-model.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { parsedDocument, replaceLeadProse, type TagChanges, withDescription, withTags, withTitle } from './markdown-emitter.ts'
import { kebabCase, requireText } from './naming.ts'
import { FLOW_TYPE, requireConceptType } from './okf-profile.ts'
import { isVirtualComponent } from './origin.ts'
import type { ProjectTree } from './project-discovery.ts'
import { allowsNamedElements, storedRelationships, type StoredRelationship } from './relationship-markdown.ts'
import { withStoredRelationships } from './relationship-storage.ts'
import { relationshipRemovalBlocker } from './removable.ts'
import { sliceQualifiedId } from './supergraph-id.ts'
import type {
  AnnotatedRelationship,
  ArchitectureDocument,
  ArchitectureElement,
  ArchitectureFlow,
  ElementStatus,
  FilesystemAccessHandler,
  RelationshipConnection,
} from './types.ts'

const RELATIONSHIPS_REL = 'relationships.md'
const RELATIONSHIPS_HEADER = `---\ntype: Groma Relationships\ntitle: Relationships\n---\n\nCross-repository interactions between mounted projects.\n`
const STEPS_HEADING = '## Steps'

export function hasSuperprojectFlow(repositoryRoot: string, id: string): boolean {
  return GromaFileSystem.find(repositoryRoot)?.exists(`flows/${id}.md`) === true
}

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

async function readParsedFile(
  filesystem: GromaFileSystem,
  relPath: string,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureDocument> {
  onFilesystemAccess?.({ operation: 'read-file', filename: filesystem.absolute(relPath) })
  const source = await filesystem.read(relPath)
  return parsedDocument(filesystem.sourceFilename(relPath), source)
}

function aliasedElements(index: SuperprojectLinkIndex): ArchitectureElement[] {
  return [...index.byDocument.entries()].map(([sourceFilename, element]) => ({ ...element, sourceFilename }))
}

function readStoredSuperRows(document: ArchitectureDocument, index: SuperprojectLinkIndex): StoredRelationship[] {
  const rows = storedRelationships([document], aliasedElements(index), (code, filename, message) => {
    throw new ArchitectureModelError(code, filename, message)
  })
  for (const row of rows) {
    assertLeafEndpoint(index.byId.get(row.source), document.sourceFilename)
    assertLeafEndpoint(index.byId.get(row.target), document.sourceFilename)
  }
  return rows
}

export async function loadSuperprojectRelationships(
  treeRoot: string,
  index: SuperprojectLinkIndex,
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ResolvedSuperprojectConnection[]> {
  const filesystem = GromaFileSystem.find(treeRoot)
  if (filesystem === undefined || !filesystem.exists(RELATIONSHIPS_REL)) return []
  const document = await readParsedFile(filesystem, RELATIONSHIPS_REL, onFilesystemAccess)
  const rows = readStoredSuperRows(document, index)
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

function buildFlowResolutionModel(
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
): FlowResolutionModel {
  return {
    elements: aliasedElements(index),
    relationships: relationships.map(rel => ({ sourceId: rel.source, targetId: rel.target })),
  }
}

function requireFlowConcept(document: ArchitectureDocument): ArchitectureDocument {
  if (requireConceptType(document.frontmatter, document.sourceFilename) !== FLOW_TYPE) {
    throw new ArchitectureModelError('INVALID_FLOW', document.sourceFilename, `flow must have type "${FLOW_TYPE}"`)
  }
  return document
}

export async function loadSuperprojectFlows(
  treeRoot: string,
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
  onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureFlow[]> {
  const filesystem = GromaFileSystem.find(treeRoot)
  if (filesystem === undefined || !filesystem.exists('flows')) return []
  onFilesystemAccess?.({ operation: 'read-directory', filename: filesystem.absolute('flows') })
  const entries = (await filesystem.list('flows'))
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => path.posix.join('flows', entry.name))
    .sort()
  if (entries.length === 0) return []
  const documents = await Promise.all(entries.map(rel => readParsedFile(filesystem, rel, onFilesystemAccess)))
  return resolveFlows(documents.map(requireFlowConcept), buildFlowResolutionModel(index, relationships))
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

function applyAddedSuperRows(
  rows: readonly StoredRelationship[],
  current: StoredRelationship | undefined,
  action: 'add' | 'draft',
  srcStored: string,
  tgtStored: string,
  filename: string,
  input: { source: string; target: string; description?: string; technology?: string },
): StoredRelationship[] {
  const description = requireText(input.description, '--description')
  const technology = requireText(input.technology, '--technology')
  if (current?.authored) throw new Error(`${input.source} already relates to ${input.target}; use groma edit relation`)
  const status: ElementStatus = action === 'draft' ? 'draft' : 'stable'
  return [...rows.filter(r => status === 'stable' ? r !== current : true), {
    source: srcStored, target: tgtStored, description, technology, status, authored: true, document: filename,
  }]
}

function applyEditedSuperRows(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  srcStored: string,
  tgtStored: string,
  filename: string,
  input: { description?: string; technology?: string; original?: EditValues },
): StoredRelationship[] {
  if (input.description === undefined && input.technology === undefined) {
    throw new Error('--description or --technology is required')
  }
  checkEdit(input.original, current, { description: input.description?.trim(), technology: input.technology?.trim() })
  return [...rows.filter(r => r !== current), {
    source: srcStored,
    target: tgtStored,
    description: input.description !== undefined ? requireText(input.description, '--description') : current.description,
    technology: input.technology !== undefined ? requireText(input.technology, '--technology') : current.technology,
    status: current.authored ? current.status : 'stable',
    authored: true,
    document: filename,
  }]
}

function applyRemovedSuperRows(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  srcOwner: ArchitectureElement,
  tgtOwner: ArchitectureElement,
  activeFlows: readonly ArchitectureFlow[],
): StoredRelationship[] {
  const hasVirtual = isVirtualComponent(srcOwner) || isVirtualComponent(tgtOwner)
  const usingFlows = activeFlows
    .filter(fl => fl.steps.some(st => st.source === srcOwner.id && st.target === tgtOwner.id))
    .map(fl => fl.id)
  const blocker = relationshipRemovalBlocker(current, hasVirtual, usingFlows)
  if (blocker !== undefined) throw new Error(blocker)
  return rows.filter(r => r !== current)
}

function nextSuperRowsForAction(
  rows: readonly StoredRelationship[],
  current: StoredRelationship | undefined,
  action: 'add' | 'draft' | 'edit' | 'accept' | 'remove',
  src: { stored: string; owner: ArchitectureElement },
  tgt: { stored: string; owner: ArchitectureElement },
  filename: string,
  input: { source: string; target: string; description?: string; technology?: string; original?: EditValues },
  activeFlows: readonly ArchitectureFlow[],
): StoredRelationship[] {
  if (action === 'add' || action === 'draft') {
    return applyAddedSuperRows(rows, current, action, src.stored, tgt.stored, filename, input)
  }
  if (current === undefined) throw new Error(`${input.source} does not relate to ${input.target}`)
  if (action === 'edit') return applyEditedSuperRows(rows, current, src.stored, tgt.stored, filename, input)
  if (action === 'accept') {
    if (!current.authored || current.status !== 'draft') throw new Error('relationship is not a draft')
    return [...rows.filter(r => r !== current), { ...current, status: 'stable' }]
  }
  return applyRemovedSuperRows(rows, current, src.owner, tgt.owner, activeFlows)
}

export async function writeSuperprojectRelation(
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  action: 'add' | 'draft' | 'edit' | 'accept' | 'remove',
  input: { source: string; target: string; description?: string; technology?: string; original?: EditValues },
  activeFlows: readonly ArchitectureFlow[],
): Promise<string> {
  const filesystem = GromaFileSystem.open(tree.root)
  const src = canonicalEndpoint(input.source, 'source', index)
  const tgt = canonicalEndpoint(input.target, 'target', index)
  if (!allowsNamedElements(src.namedElement, tgt.namedElement)) {
    throw new Error('code relationships require source-file endpoints')
  }
  const { filename, baseSource, rows } = await readOrInitSuperRows(filesystem, index)
  const current = [...rows]
    .sort((a, b) => Number(b.authored) - Number(a.authored))
    .find(item => item.source === src.stored && item.target === tgt.stored)
  const next = nextSuperRowsForAction(rows, current, action, src, tgt, filename, input, activeFlows)
  await filesystem.writeSource(filename, withStoredRelationships(baseSource, filename, next, index.byId))
  return src.owner.id
}

function expandStepElementIds(source: string, flowFilename: string, index: SuperprojectLinkIndex): string {
  const inlinePattern = new RegExp(String.raw`\[(?:\\.|[^[\]\\])*\]${inlineLinkTarget}`, 'g')
  return source.replace(inlinePattern, (full, target: string) => {
    const byId = index.byId.get(target.trim())
    return byId === undefined ? full : elementLink(flowFilename, byId)
  })
}

async function allocateSuperFlowId(filesystem: GromaFileSystem, index: SuperprojectLinkIndex, title: string): Promise<string> {
  const base = kebabCase(title) || 'flow'
  const taken = new Set(index.elements.map(el => el.id))
  if (filesystem.exists('flows')) {
    for (const entry of await filesystem.list('flows')) {
      if (entry.isFile() && entry.name.endsWith('.md')) taken.add(entry.name.slice(0, -3))
    }
  }
  if (!taken.has(base)) return base
  let suffix = 2
  while (taken.has(`${base}-${suffix}`)) suffix++
  return `${base}-${suffix}`
}

async function validateAndSaveSuperFlow(
  filesystem: GromaFileSystem,
  filename: string,
  source: string,
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
): Promise<void> {
  const doc = requireFlowConcept(await parsedDocument(filename, source))
  const existing = filesystem.exists('flows')
    ? await Promise.all((await filesystem.list('flows'))
      .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
      .map(entry => path.posix.join('flows', entry.name))
      .filter(rel => filesystem.sourceFilename(rel) !== filename)
      .map(rel => readParsedFile(filesystem, rel)))
    : []
  resolveFlows([...existing.map(requireFlowConcept), doc], buildFlowResolutionModel(index, relationships))
  await filesystem.writeSource(filename, source)
}

function requireExistingSuperFlow(treeRoot: string, flowId: string): {
  filesystem: GromaFileSystem
  relPath: string
  filename: string
} {
  const filesystem = GromaFileSystem.open(treeRoot)
  const relPath = `flows/${flowId}.md`
  if (!filesystem.exists(relPath)) throw new Error(`unknown id "${flowId}"`)
  return { filesystem, relPath, filename: filesystem.sourceFilename(relPath) }
}

export async function addSuperprojectFlow(
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
  title: string,
  input: { overview?: string; steps?: string; description?: string },
): Promise<string> {
  const filesystem = GromaFileSystem.open(tree.root)
  const id = await allocateSuperFlowId(filesystem, index, title)
  const filename = filesystem.sourceFilename(`flows/${id}.md`)
  const rawSteps = expandStepElementIds(requireText(input.steps, '--steps'), filename, index)
  const rawDoc = `---\n${renderFrontmatter({
    type: FLOW_TYPE, title, ...(input.description === undefined ? {} : { description: input.description }), groma: { id },
  })}\n---\n\n${requireText(input.overview, '--overview')}\n\n${STEPS_HEADING}\n\n${rawSteps}\n`
  const linked = withElementLinks(rawDoc, filename, stepsSection, index.elements)
  await validateAndSaveSuperFlow(filesystem, filename, linked, index, relationships)
  return id
}

export async function editSuperprojectFlow(
  tree: ProjectTree,
  index: SuperprojectLinkIndex,
  relationships: readonly AnnotatedRelationship[],
  flowId: string,
  input: TagChanges & { title?: string; overview?: string; description?: string; steps?: string; original?: EditValues },
): Promise<string> {
  const { filesystem, relPath, filename } = requireExistingSuperFlow(tree.root, flowId)
  let source = await filesystem.read(relPath)
  const currentDoc = requireFlowConcept(await parsedDocument(filename, source))
  const currentFlow = resolveFlows([currentDoc], buildFlowResolutionModel(index, relationships))[0]!
  checkEdit(input.original, currentFlow, input)

  if (input.title !== undefined) source = withTitle(source, requireText(input.title, '--title'))
  if (input.overview !== undefined) source = replaceLeadProse(source, requireText(input.overview, '--overview'))
  source = withDescription(source, input.description)
  source = withTags(source, input)
  if (input.steps !== undefined) {
    const expanded = expandStepElementIds(requireText(input.steps, '--steps'), filename, index)
    source = source.replace(new RegExp(`\\n${STEPS_HEADING}\\s*\\n[\\s\\S]*$`), `\n${STEPS_HEADING}\n\n${expanded}\n`)
    source = withElementLinks(source, filename, stepsSection, index.elements)
  }
  await validateAndSaveSuperFlow(filesystem, filename, source, index, relationships)
  return flowId
}

export async function removeSuperprojectFlow(tree: ProjectTree, flowId: string): Promise<string> {
  const { filesystem, filename } = requireExistingSuperFlow(tree.root, flowId)
  await filesystem.removeSource(filename)
  return flowId
}
