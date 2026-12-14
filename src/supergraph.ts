import path from 'node:path'

import { architectureFindingsFor } from './architecture-findings.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { annotateArchitecture, attachCodeLines, withDirectChildren } from './annotate.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { reviewSuperprojectLinks } from './lint-drift.ts'
import { gromaInitialization } from './project-state.ts'
import { directoryIdentity, resolveProjectTree, type MountedProject, type ProjectTree } from './project-discovery.ts'
import { loadProjectProfile } from './project-profile.ts'
import { loadSuperprojectFlows } from './supergraph-flows.ts'
import {
  buildSuperprojectLinkIndex,
  readSuperprojectRelationships,
  resolveSuperprojectRelationships,
  type ResolvedSuperprojectConnection,
} from './supergraph-links.ts'
import type {
  AnnotatedArchitectureModel,
  AnnotatedElement,
  AnnotatedGroup,
  AnnotatedRelationship,
  ArchitectureElement,
  ArchitectureFlow,
  FilesystemAccessHandler,
  LinkedGromaProject,
  RelationshipConnection,
  UnresolvedFlowStep,
} from './types.ts'

import { qualifySupergraphId, sliceQualifiedId, splitSupergraphId, SUPERGRAPH_SEPARATOR } from './supergraph-id.ts'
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

interface LoadedSlice {
  key: string
  title: string
  domainTitle?: string
  root: string
  identity?: string
  rawElements: ArchitectureElement[]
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
  node: Pick<MountedProject, 'key' | 'title' | 'domainTitle' | 'root' | 'identity'>,
  options: MapLoadOptions,
): Promise<LoadedSlice> {
  const records = await loadArchitecture(node.root, options)
  const raw = buildArchitectureModel(records.documents)
  const model = annotateArchitecture(node.key === 'root' ? { ...records, flows: [] } : records, {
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
    rawElements: raw.elements,
    model,
  }
}

async function inspectExternalElement(
  slice: LoadedSlice,
  element: AnnotatedElement,
  byIdentity: ReadonlyMap<string, LoadedSlice>,
): Promise<{ qualifiedId: string; mounted: boolean; linked?: LinkedGromaProject } | undefined> {
  if (!element.external || element.project === undefined) return undefined
  const qualifiedId = sliceQualifiedId(slice.key, element.id)
  const { folderPath, targetSystemId } = parseExternalProjectTarget(element.project)
  const targetInfo = await directoryIdentity(path.resolve(slice.root, folderPath))
  const mountedTarget = targetInfo === undefined ? undefined : byIdentity.get(targetInfo.identity)
  if (mountedTarget !== undefined && targetSystemExists(mountedTarget, targetSystemId)) {
    return { qualifiedId, mounted: true }
  }
  const diskLink = await resolveDiskLinkedProject(slice.root, element.project, qualifiedId)
  return { qualifiedId, mounted: false, ...(diskLink === undefined ? {} : { linked: diskLink }) }
}

async function resolveExternalVisibility(
  slices: readonly LoadedSlice[],
  byIdentity: ReadonlyMap<string, LoadedSlice>,
): Promise<{ suppressed: Set<string>; linked: Map<string, LinkedGromaProject> }> {
  const suppressed = new Set<string>()
  const linked = new Map<string, LinkedGromaProject>()
  const checks = await Promise.all(
    slices.flatMap(slice => slice.model.elements.map(element => inspectExternalElement(slice, element, byIdentity))),
  )
  for (const result of checks) {
    if (result?.mounted) suppressed.add(result.qualifiedId)
    else if (result?.linked !== undefined) linked.set(result.qualifiedId, result.linked)
  }
  return { suppressed, linked }
}

function mapSliceElementId(
  sliceKey: string,
  elementByLocalId: ReadonlyMap<string, AnnotatedElement>,
  localId: string,
): string {
  const element = elementByLocalId.get(localId)
  if (element?.kind === 'actor') return element.id
  return sliceQualifiedId(sliceKey, localId)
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
  suppressed: ReadonlySet<string>,
  linked: ReadonlyMap<string, LinkedGromaProject>,
): AnnotatedElement | undefined {
  const qualifiedId = sliceQualifiedId(slice.key, element.id)
  if (suppressed.has(qualifiedId)) return undefined
  const linkedProject = linked.get(qualifiedId)
  return {
    ...element,
    id: qualifiedId,
    representationId: qualifiedId,
    parent: element.parent === null ? null : mapSliceElementId(slice.key, byLocal, element.parent),
    children: [],
    ...(element.group === undefined ? {} : { group: sliceQualifiedId(slice.key, element.group) }),
    ...(element.draft === undefined ? {} : { draft: sliceQualifiedId(slice.key, element.draft) }),
    ...(linkedProject === undefined ? {} : { linkedProject }),
    ...(slice.key === 'root' ? {} : { projectKey: slice.key, projectTitle: slice.title }),
    ...(slice.domainTitle === undefined ? {} : { domainTitle: slice.domainTitle }),
    code: slice.key === 'root' ? element.code : element.code.map(ref => ({ ...ref, file: `${slice.key}/${ref.file}` })),
    movable: false,
  }
}

function composeSupergraphElements(
  slices: readonly LoadedSlice[],
  suppressed: ReadonlySet<string>,
  linked: ReadonlyMap<string, LinkedGromaProject>,
): AnnotatedElement[] {
  const actors = new Map<string, AnnotatedElement>()
  const elements: AnnotatedElement[] = []

  for (const slice of slices) {
    const byLocal = new Map(slice.model.elements.map(item => [item.id, item]))
    for (const element of slice.model.elements) {
      if (element.kind === 'actor') {
        mergeActor(actors, element)
        continue
      }
      const qualified = qualifySliceElement(slice, element, byLocal, suppressed, linked)
      if (qualified !== undefined) elements.push(qualified)
    }
  }
  return withDirectChildren([...actors.values(), ...elements])
}

function summarizeConnections(connections: readonly RelationshipConnection[]): Pick<AnnotatedRelationship, 'description' | 'technology' | 'origin'> {
  const active = connections.some(c => c.status === 'stable')
    ? connections.filter(c => c.status === 'stable')
    : connections
  const primary = active.find(c => c.authored) ?? active[0]!
  return {
    description: primary.description,
    technology: primary.technology,
    origin: connections.some(c => c.status === 'stable') ? 'observed' : 'draft',
  }
}

function upsertMergedRelationship(
  merged: Map<string, AnnotatedRelationship>,
  source: string,
  target: string,
  connections: readonly RelationshipConnection[],
  draft?: string,
): void {
  const pairKey = `${source}\0${target}`
  const existing = merged.get(pairKey)
  const combined = [...(existing?.connections ?? []), ...connections]
  const summary = summarizeConnections(combined)
  if (existing !== undefined) {
    existing.connections = combined
    existing.description = summary.description
    existing.technology = summary.technology
    existing.origin = summary.origin
    return
  }
  merged.set(pairKey, {
    id: `relationship:${merged.size}`,
    source,
    target,
    ...summary,
    connections: combined,
    ...(draft === undefined ? {} : { draft }),
  })
}

function qualifySliceConnectionEndpoint(
  sliceKey: string,
  byLocal: ReadonlyMap<string, AnnotatedElement>,
  endpoint: string,
): string {
  if (byLocal.has(endpoint)) return mapSliceElementId(sliceKey, byLocal, endpoint)
  return sliceKey === 'root' ? endpoint : `${sliceKey}/${endpoint}`
}

function composeSupergraphRelationships(
  slices: readonly LoadedSlice[],
  suppressed: ReadonlySet<string>,
  superConnections: readonly ResolvedSuperprojectConnection[],
): AnnotatedRelationship[] {
  const merged = new Map<string, AnnotatedRelationship>()
  for (const slice of slices) {
    const byLocal = new Map(slice.model.elements.map(item => [item.id, item]))
    for (const rel of slice.model.relationships) {
      const source = mapSliceElementId(slice.key, byLocal, rel.source)
      const target = mapSliceElementId(slice.key, byLocal, rel.target)
      if (source === target || suppressed.has(source) || suppressed.has(target)) continue
      const qualifiedConnections = (rel.connections ?? []).map(conn => ({
        ...conn,
        source: qualifySliceConnectionEndpoint(slice.key, byLocal, conn.source),
        target: qualifySliceConnectionEndpoint(slice.key, byLocal, conn.target),
      }))
      const draft = rel.draft === undefined ? undefined : sliceQualifiedId(slice.key, rel.draft)
      upsertMergedRelationship(merged, source, target, qualifiedConnections, draft)
    }
  }
  for (const extra of superConnections) {
    upsertMergedRelationship(merged, extra.sourceId, extra.targetId, [extra.connection])
  }
  return [...merged.values()]
}

function composeSliceFlowsAndGroups(
  slices: readonly LoadedSlice[],
  suppressed: ReadonlySet<string>,
  relationships: readonly AnnotatedRelationship[],
): { flows: ArchitectureFlow[]; groups: AnnotatedGroup[]; drafts: string[] } {
  const relByEnds = new Map(relationships.map(rel => [`${rel.source}\0${rel.target}`, rel.id]))
  const flows: ArchitectureFlow[] = []
  const groups: AnnotatedGroup[] = []
  const drafts: string[] = []

  for (const slice of slices) {
    const byLocal = new Map(slice.model.elements.map(item => [item.id, item]))
    for (const group of slice.model.groups) groups.push({ ...group, id: sliceQualifiedId(slice.key, group.id) })
    for (const draft of slice.model.drafts) drafts.push(sliceQualifiedId(slice.key, draft))
    for (const flow of slice.model.flows) {
      const mappedSteps = flow.steps.map(step => {
        const source = mapSliceElementId(slice.key, byLocal, step.source)
        const target = mapSliceElementId(slice.key, byLocal, step.target)
        return { source, target, action: step.action, relationshipId: relByEnds.get(`${source}\0${target}`) }
      })
      if (mappedSteps.some(st => suppressed.has(st.source) || suppressed.has(st.target) || st.relationshipId === undefined)) {
        continue
      }
      flows.push({
        ...flow,
        id: sliceQualifiedId(slice.key, flow.id),
        sourceFilename: slice.key === 'root' ? flow.sourceFilename : `${slice.key}/${flow.sourceFilename}`,
        steps: mappedSteps.map(st => ({
          source: st.source,
          target: st.target,
          action: st.action,
          relationshipId: st.relationshipId!,
        })),
      })
    }
  }
  return { flows, groups, drafts: drafts.sort() }
}

interface MapLoadOptions {
  onFilesystemAccess?: FilesystemAccessHandler
  reviewLinks?: boolean
}

async function composeSupergraph(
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
    }, options))
  }
  slices.push(...await Promise.all(tree.architectureProjects.map(project => loadSlice(project, options))))

  const byIdentity = new Map<string, LoadedSlice>()
  for (const slice of slices) {
    if (slice.identity !== undefined) byIdentity.set(slice.identity, slice)
  }

  const { suppressed, linked } = await resolveExternalVisibility(slices, byIdentity)
  const linkIndex = buildSuperprojectLinkIndex(canonicalTreeRoot, slices, suppressed)
  const rows = await readSuperprojectRelationships(tree.root, linkIndex, onFilesystemAccess)
  const superConnections = resolveSuperprojectRelationships(rows, linkIndex)
  const elements = composeSupergraphElements(slices, suppressed, linked)
  const relationships = composeSupergraphRelationships(slices, suppressed, superConnections)
  const { flows: sliceFlows, groups, drafts } = composeSliceFlowsAndGroups(slices, suppressed, relationships)
  const staleRelationships = reviewLinks ? [
    ...reviewSuperprojectLinks(canonicalTreeRoot, slices, linkIndex, rows),
    ...slices.flatMap(slice => (slice.model.staleRelationships ?? []).map(row => ({
      ...row, projectKey: slice.key, projectTitle: slice.title,
    }))),
  ] : []
  const unresolvedFlowSteps: UnresolvedFlowStep[] = slices.flatMap(({ key, model }) =>
    (model.unresolvedFlowSteps ?? []).map(step => ({ ...step, flow: sliceQualifiedId(key, step.flow) })))
  const superFlows = await loadSuperprojectFlows(tree.root, linkIndex, relationships, onFilesystemAccess, {
    skipBroken: options.skipBrokenFlows,
    unresolved: reviewLinks ? unresolvedFlowSteps : undefined,
  })
  const model: AnnotatedArchitectureModel = {
    elements, relationships, flows: [...superFlows, ...sliceFlows], groups, drafts,
    ...(staleRelationships.length && { staleRelationships }),
    ...(unresolvedFlowSteps.length && { unresolvedFlowSteps }),
  }
  return { slices, linkIndex, model, suppressed, superConnections, superFlows }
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
        file: slice.key === 'root' ? instance.file : `${slice.key}/${instance.file}`,
        ...(instance.owner === undefined ? {} : { owner: sliceQualifiedId(slice.key, instance.owner) }),
      })),
    })),
  )
  return findings.length === 0 ? model : { ...model, findings }
}

export async function loadSuperprojectAuthoringContext(tree: ProjectTree) {
  const { linkIndex, model, slices, superConnections, superFlows, suppressed } =
    await composeSupergraph(tree, { reviewLinks: true, skipBrokenFlows: true })

  /** The owner only has to preserve steps that no other project or shared row can supply. */
  function flowsDependingOn(projectKey?: string): ArchitectureFlow[] {
    if (!superFlows.length) return []
    const otherEdges = composeSupergraphRelationships(
      slices.filter(slice => slice.key !== projectKey), suppressed, projectKey === undefined ? [] : superConnections,
    )
    const remaining = new Set(otherEdges.map(edge => `${edge.source}\0${edge.target}`))
    return superFlows.map(flow => ({
      ...flow,
      steps: flow.steps
        .filter(step => !remaining.has(`${step.source}\0${step.target}`))
        .map(step => projectKey === undefined ? step : {
          ...step, source: splitSupergraphId(step.source).localId, target: splitSupergraphId(step.target).localId,
        }),
    }))
  }
  return { linkIndex, model, flowsDependingOn }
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
