import { architectureFindingsFor } from './architecture-findings.ts'
import { buildArchitectureModel } from './architecture-model.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { annotateCurrentArchitecture, attachCodeLines } from './annotate.ts'
import { withPlannedParts } from './drafts/graph.ts'
import { plannedForFlows, withOldRowsOnPage } from './drafts/upgrade-superproject.ts'
import { withDirectChildren } from './element-children.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { reviewSuperprojectLinks } from './lint-drift.ts'
import { directoryIdentity, resolveProjectTree, type MountedProject, type ProjectTree } from './project-discovery.ts'
import { sliceDrafts, superprojectDrafts, superprojectRecords, superprojectStoredDrafts, withShownEnds } from './supergraph-drafts.ts'
import { loadSuperprojectFlows, qualifyFlow } from './supergraph-flows.ts'
import {
  readSuperprojectRows,
  type LoadedSuperproject,
  type ResolvedSuperprojectConnection,
} from './supergraph-links.ts'
import type { SystemMappings } from './system-mappings.ts'
import type {
  AnnotatedArchitectureModel,
  AnnotatedElement,
  AnnotatedGroup,
  AnnotatedRelationship,
  ArchitectureElement,
  ArchitectureFlow,
  ArchitectureRecords,
  FilesystemAccessHandler,
  RelationshipConnection,
  UnresolvedFlowStep,
} from './types.ts'

import {
  qualifySupergraphId, sliceEndpoint, sliceQualifiedFile, sliceQualifiedId, splitSupergraphId, SUPERGRAPH_SEPARATOR,
} from './supergraph-id.ts'
export { qualifySupergraphId, sliceQualifiedId, splitSupergraphId, SUPERGRAPH_SEPARATOR }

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
  mappings: SystemMappings,
): AnnotatedElement | undefined {
  const qualifiedId = sliceQualifiedId(slice.key, element.id)
  if (mappings.shown(qualifiedId) !== qualifiedId) return undefined
  return {
    ...element,
    id: qualifiedId,
    representationId: qualifiedId,
    parent: element.parent === null ? null : sliceQualifiedId(slice.key, element.parent),
    children: [],
    ...(element.group === undefined ? {} : { group: sliceQualifiedId(slice.key, element.group) }),
    ...(slice.key === 'root' ? {} : { projectKey: slice.key, projectTitle: slice.title }),
    ...(slice.domainTitle === undefined ? {} : { domainTitle: slice.domainTitle }),
    code: element.code.map(ref => ({ ...ref, file: sliceQualifiedFile(slice.key, ref.file) })),
    movable: false,
  }
}

function composeSupergraphElements(slices: readonly LoadedSlice[], mappings: SystemMappings): AnnotatedElement[] {
  const actors = new Map<string, AnnotatedElement>()
  const elements: AnnotatedElement[] = []

  for (const slice of slices) {
    for (const element of slice.model.elements) {
      if (element.kind === 'actor') {
        mergeActor(actors, element)
        continue
      }
      const qualified = qualifySliceElement(slice, element, mappings)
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
  mappings: SystemMappings,
  superprojects: readonly LoadedSuperproject[],
) {
  const merged = new Map<string, AnnotatedRelationship>()
  const originalLinks: { sourceId: string; targetId: string }[] = []

  function add(sourceId: string, targetId: string, rows: RelationshipConnection[]): void {
    const ends = mappings.connection(sourceId, targetId)
    if (ends) upsertMergedRelationship(merged, ends.source, ends.target, rows)
    originalLinks.push({ sourceId, targetId })
  }

  for (const slice of slices) {
    for (const rel of slice.model.relationships) {
      const rows = (rel.connections ?? []).map(row => qualifyConnection(slice, row))
      add(slice.qualify(rel.source), slice.qualify(rel.target), rows)
    }
  }
  for (const { sourceId, targetId, connection } of distinctConnections(superprojects)) {
    add(sourceId, targetId, [connection])
  }
  return { relationships: [...merged.values()], originalLinks }
}

function composeSliceFlowsAndGroups(
  slices: readonly LoadedSlice[],
  mappings: SystemMappings,
  relationships: readonly AnnotatedRelationship[],
): { flows: ArchitectureFlow[]; groups: AnnotatedGroup[] } {
  const relByEnds = new Map(relationships.map(rel => [`${rel.source}\0${rel.target}`, rel.id]))
  const flows: ArchitectureFlow[] = []
  const groups: AnnotatedGroup[] = []

  for (const slice of slices) {
    for (const group of slice.model.groups) groups.push({ ...group, id: sliceQualifiedId(slice.key, group.id) })
    for (const flow of slice.model.flows) {
      const steps = flow.steps.flatMap(step => {
        const ends = mappings.connection(slice.qualify(step.source), slice.qualify(step.target))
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

  // Each record resolves its links relative to its own folder. The opened root alone chooses what the map shows.
  const superprojects = await Promise.all([
    readSuperprojectRows('root', canonicalTreeRoot, slices, onFilesystemAccess),
    ...tree.recordProjects.filter(project => project.mountsProjects)
      .map(project => readSuperprojectRows(project.key, project.root, slices, onFilesystemAccess)),
  ])
  const openedRoot = superprojects[0]!
  const { mappings } = openedRoot.linkIndex
  const elements = composeSupergraphElements(slices, mappings)
  const { relationships, originalLinks } = composeSupergraphRelationships(slices, mappings, superprojects)
  const { flows: sliceFlows, groups } = composeSliceFlowsAndGroups(slices, mappings, relationships)
  // Review lists the opened root's own rows: its repair writes only the opened root's relationships.md.
  const staleRelationships = reviewLinks ? [
    ...reviewSuperprojectLinks(canonicalTreeRoot, slices, openedRoot.linkIndex, openedRoot.rows)
      .map(row => ({ ...row, storedIn: { superproject: openedRoot.key } })),
    ...slices.flatMap(slice => (slice.model.staleRelationships ?? []).map(row => ({
      ...qualifyConnection(slice, row), projectTitle: slice.title,
    }))),
  ] : []
  const stored = await Promise.all(superprojects.map(async project => {
    const records = await superprojectRecords(project, slices, onFilesystemAccess)
    // A page or flow can name a shared target that only exists on its own map.
    const shared = project.linkIndex.mappings.sharedConnections(originalLinks)
    const links = [...originalLinks, ...shared.map(({ source, target }) => ({ sourceId: source, targetId: target }))]
    const pages = superprojectStoredDrafts(project, records, slices, links)
    const storedDrafts = await withOldRowsOnPage(project, pages, options.pendingUpgrades)
    return { ...project, records, shared, storedDrafts }
  }))
  const drafts = [
    ...stored.flatMap(project => superprojectDrafts(project, slices, project.storedDrafts)),
    ...slices.flatMap(sliceDrafts),
  ].map(draft => withShownEnds(draft, mappings))
  const flowsBySuperproject = await Promise.all(stored.map(project =>
    loadSuperprojectFlows(project, project.records.flows, relationships, {
      mappings,
      onOwnMap: project.key === 'root' ? [] : project.shared,
      planned: plannedForFlows(project, slices, drafts),
      skipBroken: options.skipBrokenFlows, review: reviewLinks,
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
    slices, current, model: withPlannedParts(current), mappings, superprojects: stored,
    rootFlows: flowsBySuperproject[0]!.flows,
    rootDrafts: stored[0]!.storedDrafts,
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
