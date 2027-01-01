import path from 'node:path'

import { architectureFindingsFor } from './architecture-findings.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { touchesHiddenElement } from './flow-model.ts'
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
  type ExternalVisibility,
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
  mapSliceElementId, qualifySupergraphId, shownId, sliceQualifiedFile, sliceQualifiedId, splitSupergraphId, SUPERGRAPH_SEPARATOR,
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
}

function targetSystemExists(targetSlice: LoadedSlice, requestedSystemId?: string): boolean {
  const internalSystems = targetSlice.model.elements.filter(item => item.kind === 'system' && !item.external)
  if (requestedSystemId !== undefined) return internalSystems.some(item => item.id === requestedSystemId)
  return internalSystems.length > 0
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
  }
}

/**
 * The external system that `groma.project: <folder>#<id>` names in a mounted project, when the system is itself
 * external and has no `groma.project` of its own. A reference to a reference stays on the map as it is.
 */
function sharedSystemOf(targetSlice: LoadedSlice, targetSystemId: string | undefined): AnnotatedElement | undefined {
  if (targetSystemId === undefined) return undefined
  return targetSlice.model.elements.find(item =>
    item.id === targetSystemId && item.kind === 'system' && item.external && item.project === undefined)
}

async function inspectExternalElement(
  slice: LoadedSlice,
  element: AnnotatedElement,
  byIdentity: ReadonlyMap<string, LoadedSlice>,
): Promise<{ qualifiedId: string; mounted: boolean; replacedWith?: string; linked?: LinkedGromaProject } | undefined> {
  if (!element.external || element.project === undefined) return undefined
  const qualifiedId = sliceQualifiedId(slice.key, element.id)
  const { folderPath, targetSystemId } = parseExternalProjectTarget(element.project)
  const targetInfo = await directoryIdentity(path.resolve(slice.root, folderPath))
  const mountedTarget = targetInfo === undefined ? undefined : byIdentity.get(targetInfo.identity)
  if (mountedTarget !== undefined && targetSystemExists(mountedTarget, targetSystemId)) {
    return { qualifiedId, mounted: true }
  }
  // A project's own external system is never its replacement: the reference then keeps both boxes.
  if (mountedTarget !== undefined && mountedTarget !== slice) {
    const shared = sharedSystemOf(mountedTarget, targetSystemId)
    if (shared !== undefined) return { qualifiedId, mounted: false, replacedWith: sliceQualifiedId(mountedTarget.key, shared.id) }
  }
  const diskLink = await resolveDiskLinkedProject(slice.root, element.project, qualifiedId)
  return { qualifiedId, mounted: false, ...(diskLink === undefined ? {} : { linked: diskLink }) }
}

/**
 * What the map that `slices` form hides: the external systems of its mounted projects that name a project it mounts,
 * the ones a shared reference replaces by the shown system, and those it links to a project on disk.
 */
export async function resolveExternalVisibility(slices: readonly LoadedSlice[]): Promise<ExternalVisibility> {
  const byIdentity = new Map(slices.flatMap(slice => slice.identity === undefined ? [] : [[slice.identity, slice] as const]))
  const suppressed = new Set<string>()
  const replacedBy = new Map<string, string>()
  const linked = new Map<string, LinkedGromaProject>()
  const checks = await Promise.all(
    slices.flatMap(slice => slice.model.elements.map(element => inspectExternalElement(slice, element, byIdentity))),
  )
  for (const result of checks) {
    if (result?.mounted) suppressed.add(result.qualifiedId)
    else if (result?.replacedWith !== undefined) replacedBy.set(result.qualifiedId, result.replacedWith)
    else if (result?.linked !== undefined) linked.set(result.qualifiedId, result.linked)
  }
  return { suppressed, replacedBy, linked }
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
  byLocal: ReadonlyMap<string, AnnotatedElement>,
  visibility: ExternalVisibility,
): AnnotatedElement | undefined {
  const qualifiedId = sliceQualifiedId(slice.key, element.id)
  if (visibility.suppressed.has(qualifiedId) || visibility.replacedBy.has(qualifiedId)) return undefined
  const linkedProject = visibility.linked.get(qualifiedId)
  return {
    ...element,
    id: qualifiedId,
    representationId: qualifiedId,
    parent: element.parent === null ? null : mapSliceElementId(slice.key, byLocal, element.parent),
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
    const byLocal = new Map(slice.model.elements.map(item => [item.id, item]))
    for (const element of slice.model.elements) {
      if (element.kind === 'actor') {
        mergeActor(actors, element)
        continue
      }
      const qualified = qualifySliceElement(slice, element, byLocal, visibility)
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

function qualifySliceConnectionEndpoint(
  sliceKey: string,
  byLocal: ReadonlyMap<string, AnnotatedElement>,
  endpoint: string,
): string {
  if (byLocal.has(endpoint)) return mapSliceElementId(sliceKey, byLocal, endpoint)
  return sliceQualifiedFile(sliceKey, endpoint)
}

export function composeSupergraphRelationships(
  slices: readonly LoadedSlice[],
  visibility: ExternalVisibility,
  superConnections: readonly ResolvedSuperprojectConnection[],
): AnnotatedRelationship[] {
  const merged = new Map<string, AnnotatedRelationship>()
  for (const slice of slices) {
    const byLocal = new Map(slice.model.elements.map(item => [item.id, item]))
    for (const rel of slice.model.relationships) {
      const source = shownId(visibility.replacedBy, mapSliceElementId(slice.key, byLocal, rel.source))
      const target = shownId(visibility.replacedBy, mapSliceElementId(slice.key, byLocal, rel.target))
      if (source === target || visibility.suppressed.has(source) || visibility.suppressed.has(target)) continue
      const qualifiedConnections = (rel.connections ?? []).map(conn => ({
        ...conn,
        source: qualifySliceConnectionEndpoint(slice.key, byLocal, conn.source),
        target: qualifySliceConnectionEndpoint(slice.key, byLocal, conn.target),
        storedIn: { project: slice.key },
      }))
      upsertMergedRelationship(merged, source, target, qualifiedConnections)
    }
  }
  for (const extra of superConnections) {
    const source = shownId(visibility.replacedBy, extra.sourceId)
    const target = shownId(visibility.replacedBy, extra.targetId)
    if (source !== target) upsertMergedRelationship(merged, source, target, [extra.connection])
  }
  return [...merged.values()]
}

function composeSliceFlowsAndGroups(
  slices: readonly LoadedSlice[],
  visibility: ExternalVisibility,
  relationships: readonly AnnotatedRelationship[],
): { flows: ArchitectureFlow[]; groups: AnnotatedGroup[] } {
  const relByEnds = new Map(relationships.map(rel => [`${rel.source}\0${rel.target}`, rel.id]))
  const suppressed = visibility.suppressed
  const flows: ArchitectureFlow[] = []
  const groups: AnnotatedGroup[] = []

  for (const slice of slices) {
    const byLocal = new Map(slice.model.elements.map(item => [item.id, item]))
    for (const group of slice.model.groups) groups.push({ ...group, id: sliceQualifiedId(slice.key, group.id) })
    for (const flow of slice.model.flows) {
      const mappedSteps = flow.steps.map(step => {
        const source = shownId(visibility.replacedBy, mapSliceElementId(slice.key, byLocal, step.source))
        const target = shownId(visibility.replacedBy, mapSliceElementId(slice.key, byLocal, step.target))
        return { source, target, action: step.action, relationshipId: relByEnds.get(`${source}\0${target}`) }
      })
      if (mappedSteps.some(st => touchesHiddenElement(st, suppressed) || st.relationshipId === undefined)) continue
      flows.push(qualifyFlow(slice.key, {
        ...flow,
        steps: mappedSteps.map(st => ({
          source: st.source,
          target: st.target,
          action: st.action,
          relationshipId: st.relationshipId!,
        })),
      }))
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
  const relationships = composeSupergraphRelationships(slices, visibility, distinctConnections(superprojects))
  const { flows: sliceFlows, groups } = composeSliceFlowsAndGroups(slices, visibility, relationships)
  // Review lists the opened root's own rows: its repair writes only the opened root's relationships.md.
  const staleRelationships = reviewLinks ? [
    ...reviewSuperprojectLinks(canonicalTreeRoot, slices, openedRoot.linkIndex, openedRoot.rows),
    ...slices.flatMap(slice => (slice.model.staleRelationships ?? []).map(row => ({
      ...row, projectKey: slice.key, projectTitle: slice.title,
    }))),
  ] : []
  const records = await Promise.all(superprojects.map(superproject => superprojectRecords(superproject, slices, onFilesystemAccess)))
  const stored = await Promise.all(superprojects.map((superproject, index) =>
    withOldRowsOnPage(superproject, superprojectStoredDrafts(superproject, records[index]!, slices, relationships), options.pendingUpgrades)))
  const drafts = [
    ...superprojects.flatMap((superproject, index) => superprojectDrafts(superproject, slices, stored[index]!)),
    ...slices.flatMap(sliceDrafts),
  ].map(draft => withShownEnds(draft, visibility.replacedBy))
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
