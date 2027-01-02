import path from 'node:path'

import { architectureFindingsFor } from './architecture-findings.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { annotateCurrentArchitecture, attachCodeLines } from './annotate.ts'
import { withPlannedParts } from './drafts/graph.ts'
import { plannedForFlows, withOldRowsOnPage } from './drafts/upgrade-superproject.ts'
import { withDirectChildren } from './element-children.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { reviewSuperprojectLinks } from './lint-drift.ts'
import { gromaInitialization } from './project-state.ts'
import { directoryIdentity, resolveProjectTree, type MountedProject, type ProjectTree } from './project-discovery.ts'
import { loadProjectProfile } from './project-profile.ts'
import { sliceDrafts, superprojectDrafts, superprojectRecords, superprojectStoredDrafts, withShownEnds } from './supergraph-drafts.ts'
import { loadSuperprojectFlows, qualifyFlow } from './supergraph-flows.ts'
import {
  readSuperprojectRows,
  type LoadedSuperproject,
  type ResolvedSuperprojectConnection,
} from './supergraph-links.ts'
import type {
  AnnotatedArchitectureModel,
  AnnotatedElement,
  AnnotatedGroup,
  AnnotatedRelationship,
  ArchitectureElement,
  ArchitectureFlow,
  ArchitectureRecords,
  FilesystemAccessHandler,
  LinkedGromaProject,
  RelationshipConnection,
  UnresolvedFlowStep,
} from './types.ts'

import {
  ExternalVisibility, qualifySupergraphId, sliceEndpoint, sliceQualifiedFile, sliceQualifiedId, splitSupergraphId, SUPERGRAPH_SEPARATOR,
} from './supergraph-id.ts'
export { qualifySupergraphId, sliceQualifiedId, splitSupergraphId, SUPERGRAPH_SEPARATOR }

export function parseExternalProjectTarget(value: string): { folderPath: string; targetSystemId?: string } {
  const [folderPath = '', targetSystemId] = value.trim().split('#')
  return {
    folderPath,
    ...(targetSystemId === undefined || targetSystemId === '' ? {} : { targetSystemId }),
  }
}

async function resolveDiskLinkedProject(
  ownerRoot: string,
  projectRef: string,
  hrefId: string,
): Promise<LinkedGromaProject | undefined> {
  const { folderPath } = parseExternalProjectTarget(projectRef)
  const resolved = path.resolve(ownerRoot, folderPath)
  const dirInfo = await directoryIdentity(resolved)
  if (dirInfo === undefined || !gromaInitialization(dirInfo.canonicalRoot).initialized) return undefined
  const profile = await loadProjectProfile(dirInfo.canonicalRoot).catch(() => undefined)
  return {
    path: projectRef,
    title: profile?.title ?? path.basename(dirInfo.canonicalRoot),
    href: `linked/${encodeURIComponent(hrefId)}/`,
  }
}

/** Attaches `linkedProject` metadata to external systems whose `groma.project` exists on this computer. */
export async function attachStandaloneLinkedProjects(
  repositoryRoot: string,
  elements: AnnotatedElement[],
): Promise<void> {
  await Promise.all(elements.map(async element => {
    if (!element.external || element.project === undefined) return
    const linked = await resolveDiskLinkedProject(repositoryRoot, element.project, element.id)
    if (linked !== undefined) element.linkedProject = linked
  }))
}

/** One mounted project's records, loaded for the combined map under its project key. */
export interface LoadedSlice {
  key: string
  title: string
  domainTitle?: string
  root: string
  identity?: string
  /** The project's own records and elements, as it stores them. */
  records: ArchitectureRecords
  rawElements: ArchitectureElement[]
  /** What exists in the project. The combined map adds what the drafts plan. */
  model: AnnotatedArchitectureModel
  /** Addresses an original element or file on the combined map, before sharing. */
  qualify(endpoint: string): string
}

function mergeTags(first?: string[], second?: string[]): string[] | undefined {
  const combined = [...new Set([...first ?? [], ...second ?? []])]
  return combined.length === 0 ? undefined : combined
}

async function loadSlice(
  node: Pick<MountedProject, 'key' | 'title' | 'domainTitle' | 'root' | 'identity' | 'mountsProjects'>,
  options: MapLoadOptions,
): Promise<LoadedSlice> {
  const records = await loadArchitecture(node.root, options)
  const raw = buildArchitectureModel(records.documents)
  // A superproject's flows and drafts reach across its mounted projects, so they are read against the combined map.
  const model = annotateCurrentArchitecture(node.mountsProjects ? { ...records, flows: [], drafts: [] } : records, {
    model: raw,
    reviewRoot: options.reviewLinks ? node.root : undefined,
  })
  await attachCodeLines(node.root, model.elements)
  return {
    key: node.key,
    title: node.title,
    ...(node.domainTitle === undefined ? {} : { domainTitle: node.domainTitle }),
    root: node.root,
    ...(node.identity === undefined ? {} : { identity: node.identity }),
    records,
    rawElements: raw.elements,
    model,
    qualify: sliceEndpoint(node.key, model.elements),
  }
}

/** A folder names an internal system. Sharing an external system requires its explicit ID. */
async function inspectExternalElement(
  slice: LoadedSlice,
  element: AnnotatedElement,
  byIdentity: ReadonlyMap<string, LoadedSlice>,
  visibility: ExternalVisibility,
): Promise<void> {
  if (!element.external || element.project === undefined) return
  const id = sliceQualifiedId(slice.key, element.id)
  const { folderPath, targetSystemId } = parseExternalProjectTarget(element.project)
  const folder = await directoryIdentity(path.resolve(slice.root, folderPath))
  const mounted = folder === undefined ? undefined : byIdentity.get(folder.identity)
  const system = mounted?.model.elements.find(item =>
    item.kind === 'system' && (targetSystemId === undefined ? !item.external : item.id === targetSystemId))
  if (system && !system.external) {
    visibility.suppressed.add(id)
  } else if (system && mounted && mounted !== slice && system.project === undefined) {
    visibility.shared.set(id, sliceQualifiedId(mounted.key, system.id))
  } else {
    const linked = await resolveDiskLinkedProject(slice.root, element.project, id)
    if (linked) visibility.linked.set(id, linked)
  }
}

export async function resolveExternalVisibility(slices: readonly LoadedSlice[]): Promise<ExternalVisibility> {
  const byIdentity = new Map(slices.flatMap(slice => slice.identity === undefined ? [] : [[slice.identity, slice] as const]))
  const visibility = new ExternalVisibility()
  await Promise.all(slices.flatMap(slice => slice.model.elements.map(element =>
    inspectExternalElement(slice, element, byIdentity, visibility))))
  return visibility
}

function mergeActor(actors: Map<string, AnnotatedElement>, element: AnnotatedElement): void {
  const existing = actors.get(element.id)
  if (existing === undefined) {
    actors.set(element.id, { ...element, children: [] })
    return
  }
  const merged = mergeTags(existing.tags, element.tags)
  if (merged !== undefined) existing.tags = merged
}

function qualifySliceElement(
  slice: LoadedSlice,
  element: AnnotatedElement,
  visibility: ExternalVisibility,
): AnnotatedElement | undefined {
  const qualifiedId = sliceQualifiedId(slice.key, element.id)
  if (visibility.suppressed.has(qualifiedId) || visibility.shared.has(qualifiedId)) return undefined
  const linkedProject = visibility.linked.get(qualifiedId)
  return {
    ...element,
    id: qualifiedId,
    representationId: qualifiedId,
    parent: element.parent === null ? null : sliceQualifiedId(slice.key, element.parent),
    children: [],
    ...(element.group === undefined ? {} : { group: sliceQualifiedId(slice.key, element.group) }),
    ...(linkedProject === undefined ? {} : { linkedProject }),
    ...(slice.key === 'root' ? {} : { projectKey: slice.key, projectTitle: slice.title }),
    ...(slice.domainTitle === undefined ? {} : { domainTitle: slice.domainTitle }),
    code: element.code.map(ref => ({ ...ref, file: sliceQualifiedFile(slice.key, ref.file) })),
    movable: false,
  }
}

function composeSupergraphElements(slices: readonly LoadedSlice[], visibility: ExternalVisibility): AnnotatedElement[] {
  const actors = new Map<string, AnnotatedElement>()
  const elements: AnnotatedElement[] = []

  for (const slice of slices) {
    for (const element of slice.model.elements) {
      if (element.kind === 'actor') {
        mergeActor(actors, element)
        continue
      }
      const qualified = qualifySliceElement(slice, element, visibility)
      if (qualified !== undefined) elements.push(qualified)
    }
  }
  return withDirectChildren([...actors.values(), ...elements])
}

function summarizeConnections(connections: readonly RelationshipConnection[]): Pick<AnnotatedRelationship, 'description' | 'technology'> {
  const { description, technology } = connections.find(connection => connection.authored) ?? connections[0]!
  return { description, technology }
}

function upsertMergedRelationship(
  merged: Map<string, AnnotatedRelationship>,
  source: string,
  target: string,
  connections: readonly RelationshipConnection[],
): void {
  const pairKey = `${source}\0${target}`
  const existing = merged.get(pairKey)
  const combined = [...(existing?.connections ?? []), ...connections]
  const summary = summarizeConnections(combined)
  if (existing !== undefined) {
    existing.connections = combined
    existing.description = summary.description
    existing.technology = summary.technology
    return
  }
  merged.set(pairKey, {
    id: `relationship:${merged.size}`,
    source,
    target,
    ...summary,
    connections: combined,
    origin: 'observed',
  })
}

/** The same address identifies a stored row in the details pane and in Broken links. */
function qualifyConnection<Row extends RelationshipConnection>(slice: LoadedSlice, row: Row) {
  return { ...row, source: slice.qualify(row.source), target: slice.qualify(row.target), storedIn: { project: slice.key } }
}

export function composeSupergraphRelationships(
  slices: readonly LoadedSlice[],
  visibility: ExternalVisibility,
  superConnections: readonly ResolvedSuperprojectConnection[],
) {
  const merged = new Map<string, AnnotatedRelationship>()
  const hiddenLinks: { sourceId: string; targetId: string }[] = []

  function add(sourceId: string, targetId: string, rows: RelationshipConnection[]): void {
    const ends = visibility.connection(sourceId, targetId)
    if (ends) upsertMergedRelationship(merged, ends.source, ends.target, rows)
    else hiddenLinks.push({ sourceId, targetId })
  }

  for (const slice of slices) {
    for (const rel of slice.model.relationships) {
      const rows = (rel.connections ?? []).map(row => qualifyConnection(slice, row))
      add(slice.qualify(rel.source), slice.qualify(rel.target), rows)
    }
  }
  for (const { sourceId, targetId, connection } of superConnections) add(sourceId, targetId, [connection])
  return { relationships: [...merged.values()], hiddenLinks }
}

function composeSliceFlowsAndGroups(
  slices: readonly LoadedSlice[],
  visibility: ExternalVisibility,
  relationships: readonly AnnotatedRelationship[],
): { flows: ArchitectureFlow[]; groups: AnnotatedGroup[] } {
  const relByEnds = new Map(relationships.map(rel => [`${rel.source}\0${rel.target}`, rel.id]))
  const flows: ArchitectureFlow[] = []
  const groups: AnnotatedGroup[] = []

  for (const slice of slices) {
    for (const group of slice.model.groups) groups.push({ ...group, id: sliceQualifiedId(slice.key, group.id) })
    for (const flow of slice.model.flows) {
      const steps = flow.steps.flatMap(step => {
        const ends = visibility.connection(slice.qualify(step.source), slice.qualify(step.target))
        if (ends === undefined) return []
        const relationshipId = relByEnds.get(`${ends.source}\0${ends.target}`)
        return relationshipId === undefined ? [] : [{ ...step, ...ends, relationshipId }]
      })
      if (steps.length === flow.steps.length) flows.push(qualifyFlow(slice.key, { ...flow, steps }))
    }
  }
  return { flows, groups }
}

interface MapLoadOptions {
  pendingUpgrades?: Array<() => Promise<void>>
  onFilesystemAccess?: FilesystemAccessHandler
  reviewLinks?: boolean
}

/**
 * The opened root and a nested superproject can store the same row. It is one interaction, listed once: the copy
 * of the first superproject wins, and the opened root comes first because its writes edit its own copy. As in
 * relationships.md, a row is its two endpoints and whether it is authored or derived.
 */
function distinctConnections(superprojects: readonly LoadedSuperproject[]): ResolvedSuperprojectConnection[] {
  const pairs = new Set<string>()
  return superprojects.flatMap(superproject => superproject.connections).filter(({ connection }) => {
    const pair = `${connection.authored}\0${connection.source}\0${connection.target}`
    if (pairs.has(pair)) return false
    pairs.add(pair)
    return true
  })
}

export async function composeSupergraph(
  tree: ProjectTree,
  options: MapLoadOptions & { skipBrokenFlows?: boolean } = {},
) {
  const { onFilesystemAccess, reviewLinks } = options
  const rootIdentity = await directoryIdentity(tree.root)
  const canonicalTreeRoot = rootIdentity?.canonicalRoot ?? tree.root
  const slices: LoadedSlice[] = []
  if (tree.hasBundle) {
    slices.push(await loadSlice({
      key: 'root',
      title: tree.title,
      root: canonicalTreeRoot,
      identity: rootIdentity?.identity,
      mountsProjects: true,
    }, options))
  }
  slices.push(...await Promise.all(tree.architectureProjects.map(project => loadSlice(project, options))))

  const visibility = await resolveExternalVisibility(slices)
  const openedRoot = await readSuperprojectRows('root', canonicalTreeRoot, slices, visibility, onFilesystemAccess)
  // The opened root comes first: where it stores the same row too, its copy is the one shown and written.
  const superprojects = [openedRoot, ...await Promise.all(tree.recordProjects
    .filter(project => project.mountsProjects)
    .map(project => readSuperprojectRows(project.key, project.root, slices, visibility, onFilesystemAccess)))]
  const elements = composeSupergraphElements(slices, visibility)
  const { relationships, hiddenLinks } = composeSupergraphRelationships(slices, visibility, distinctConnections(superprojects))
  const { flows: sliceFlows, groups } = composeSliceFlowsAndGroups(slices, visibility, relationships)
  // Review lists the opened root's own rows: its repair writes only the opened root's relationships.md.
  const staleRelationships = reviewLinks ? [
    ...reviewSuperprojectLinks(canonicalTreeRoot, slices, openedRoot.linkIndex, openedRoot.rows)
      .map(row => ({ ...row, storedIn: { superproject: openedRoot.key } })),
    ...slices.flatMap(slice => (slice.model.staleRelationships ?? []).map(row => ({
      ...qualifyConnection(slice, row), projectTitle: slice.title,
    }))),
  ] : []
  const records = await Promise.all(superprojects.map(superproject => superprojectRecords(superproject, slices, onFilesystemAccess)))
  // A saved draft can still name a link between two systems that now appear as one.
  const links = [...hiddenLinks, ...relationships.map(({ source, target }) => ({ sourceId: source, targetId: target }))]
  const stored = await Promise.all(superprojects.map((superproject, index) =>
    withOldRowsOnPage(superproject, superprojectStoredDrafts(superproject, records[index]!, slices, links), options.pendingUpgrades)))
  const drafts = [
    ...superprojects.flatMap((superproject, index) => superprojectDrafts(superproject, slices, stored[index]!)),
    ...slices.flatMap(sliceDrafts),
  ].map(draft => withShownEnds(draft, visibility))
  const flowsBySuperproject = await Promise.all(superprojects.map((superproject, index) =>
    loadSuperprojectFlows(superproject, records[index]!.flows, relationships, {
      planned: plannedForFlows(superproject, slices, drafts), skipBroken: options.skipBrokenFlows, review: reviewLinks,
    })))
  const superprojectFlows = flowsBySuperproject.flatMap(loaded => loaded.flows)
  const unresolvedFlowSteps: UnresolvedFlowStep[] = [
    ...slices.flatMap(({ key, model }) =>
      (model.unresolvedFlowSteps ?? []).map(step => ({ ...step, flow: sliceQualifiedId(key, step.flow) }))),
    ...flowsBySuperproject.flatMap(loaded => loaded.unresolved),
  ]
  /** What exists. The map also shows what the drafts plan, which no write can build on. */
  const current: AnnotatedArchitectureModel = {
    elements, relationships, flows: [...superprojectFlows, ...sliceFlows], groups, drafts,
    ...(staleRelationships.length && { staleRelationships }),
    ...(unresolvedFlowSteps.length && { unresolvedFlowSteps }),
  }
  return {
    slices, current, model: withPlannedParts(current), visibility, openedRoot, superprojects,
    rootFlows: flowsBySuperproject[0]!.flows, records,
    rootDrafts: stored[0]!,
  }
}

/** Composes a superproject and all mounted descendant projects into one unified C4 architecture graph. */
export async function loadSupergraphFromTree(
  tree: ProjectTree,
  options: MapLoadOptions = {},
): Promise<AnnotatedArchitectureModel> {
  const { slices, model } = await composeSupergraph(tree, options)
  const findings = slices.flatMap(slice =>
    architectureFindingsFor(slice.root).map(finding => ({
      ...finding,
      id: sliceQualifiedId(slice.key, finding.id),
      instances: finding.instances.map(instance => ({
        ...instance,
        file: sliceQualifiedFile(slice.key, instance.file),
        ...(instance.owner === undefined ? {} : { owner: sliceQualifiedId(slice.key, instance.owner) }),
      })),
    })),
  )
  return findings.length === 0 ? model : { ...model, findings }
}

/** Returns the resolved project tree when `repositoryRoot` lists child projects in config.json, else undefined. */
export async function superprojectTreeIfConfigured(repositoryRoot: string): Promise<ProjectTree | undefined> {
  const filesystem = GromaFileSystem.find(repositoryRoot)
  if (filesystem === undefined || !filesystem.exists('config.json')) return undefined
  try {
    const raw = JSON.parse(await filesystem.read('config.json')) as Record<string, unknown> | null
    if (raw === null || typeof raw !== 'object' || !('projects' in raw)) return undefined
  } catch {
    return undefined
  }
  const tree = await resolveProjectTree(repositoryRoot)
  return tree.children.length > 0 ? tree : undefined
}
