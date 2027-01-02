import { flowsMissingConnection } from './flow-model.ts'
import { resolveProjectTree, type ProjectTree } from './project-discovery.ts'
import {
  composeSupergraph,
  composeSupergraphRelationships,
  type LoadedSlice,
} from './supergraph.ts'
import { loadSuperprojectFlows } from './supergraph-flows.ts'
import {
  readSuperprojectRows,
  superRowStoredBy,
  writeSystemMappings,
  type LoadedSuperproject,
  type SuperprojectWriteTarget,
} from './supergraph-links.ts'
import type { SuperprojectFlowCheck } from './supergraph-row-blockers.ts'
import type { SystemMappings } from './system-mappings.ts'
import type { ArchitectureDocument, ArchitectureFlow, RelationshipOwner } from './types.ts'

/** A map as one superproject opens it: its slices, its mappings, and the superprojects it shows, read on that map. */
interface SuperprojectMap {
  slices: LoadedSlice[]
  mappings: SystemMappings
  /** The superproject whose map this is. */
  self: LoadedSuperproject
  /** `self` and the superprojects it mounts at any depth. */
  superprojects: LoadedSuperproject[]
}

/**
 * The map of a nested superproject, built from the slices of the combined map so that project keys keep their
 * combined names. Only the projects that it mounts take part, so a row it stores stays on its own map.
 */
async function mapOfSuperproject(
  superproject: LoadedSuperproject,
  slices: readonly LoadedSlice[],
  allSuperprojects: readonly LoadedSuperproject[],
): Promise<SuperprojectMap> {
  const ownTree = await resolveProjectTree(superproject.root)
  const mounted = new Set(ownTree.architectureProjects.map(project => project.identity))
  const ownSlices = slices.filter(slice =>
    slice.root === superproject.root || (slice.identity !== undefined && mounted.has(slice.identity)))
  const mountedRoots = new Set(ownTree.recordProjects.map(project => project.root))
  const self = await readSuperprojectRows(superproject.key, superproject.root, ownSlices)
  const { mappings } = self.linkIndex
  const mountedSuperprojects = await Promise.all(allSuperprojects
    .filter(candidate => mountedRoots.has(candidate.root))
    .map(candidate => readSuperprojectRows(candidate.key, candidate.root, ownSlices)))
  return { slices: ownSlices, mappings, self, superprojects: [self, ...mountedSuperprojects] }
}

/** The flows that a nested superproject stores, resolved on its own map. */
async function flowsOnMap(map: SuperprojectMap, documents: readonly ArchitectureDocument[]): Promise<ArchitectureFlow[]> {
  const { relationships } = composeSupergraphRelationships(map.slices, map.mappings, map.superprojects)
  const { flows } = await loadSuperprojectFlows(map.self, documents, relationships, { skipBroken: true })
  return flows
}

/** Replace only the edited owner's rows. Another owner on this map can still supply the same step. */
function checkOnMap(map: SuperprojectMap, flows: readonly ArchitectureFlow[], edited: RelationshipOwner): SuperprojectFlowCheck {
  const project = 'project' in edited ? edited.project : undefined
  const superproject = 'superproject' in edited ? edited.superproject : undefined
  const { relationships: others } = composeSupergraphRelationships(
    map.slices.filter(slice => slice.key !== project),
    map.mappings,
    map.superprojects.filter(item => item.key !== superproject),
  )
  // Element documents name their own parts locally. A superproject's rows already use qualified IDs.
  const owner = map.slices.find(slice => slice.key === project)
  const qualify = owner?.qualify ?? ((id: string) => id)
  return remaining => {
    const changed = remaining.flatMap(({ sourceId, targetId }) =>
      map.mappings.connection(qualify(sourceId), qualify(targetId)) ?? [])
    return flowsMissingConnection(flows, [...others, ...changed])
  }
}

/**
 * What a write on the combined map of `tree` needs: what exists on the map, the superproject that stores a row with
 * the elements of its own map, and the flow checks an edit must pass.
 */
export async function loadSuperprojectAuthoringContext(tree: ProjectTree) {
  const { current, slices, mappings, superprojects, rootFlows } =
    await composeSupergraph(tree, { reviewLinks: true, skipBrokenFlows: true })
  const loadedRoot = superprojects[0]!
  const combined: SuperprojectMap = { slices, mappings, self: loadedRoot, superprojects }

  // Built at most once per write, and only when the write needs a nested superproject's map.
  const mapsBySuperproject = new Map<LoadedSuperproject, Promise<SuperprojectMap>>([[loadedRoot, Promise.resolve(combined)]])
  function mapOf(superproject: LoadedSuperproject): Promise<SuperprojectMap> {
    let map = mapsBySuperproject.get(superproject)
    if (map === undefined) {
      map = mapOfSuperproject(superproject, slices, superprojects)
      mapsBySuperproject.set(superproject, map)
    }
    return map
  }

  async function writeTarget(superproject: LoadedSuperproject): Promise<SuperprojectWriteTarget> {
    const ownMap = (await mapOf(superproject)).self.linkIndex
    return { key: superproject.key, root: superproject.root, ownMap, combinedMap: superproject.linkIndex }
  }
  const openedRoot = await writeTarget(loadedRoot)

  /** A pane names the exact owner. For a CLI edit choose the first authored row, then the first derived row. */
  async function superprojectStoringRow(row: { source: string; target: string }, key?: string): Promise<SuperprojectWriteTarget> {
    if (key !== undefined) {
      const owner = superprojects.find(project => project.key === key)
      if (!owner) throw new Error(`Unknown relationship superproject: ${key}`)
      return writeTarget(owner)
    }
    const copies = superprojects.flatMap(superproject => {
      const stored = superRowStoredBy(tree, superproject, row)
      return stored === undefined ? [] : [{ superproject, authored: stored.authored }]
    })
    const storing = (copies.find(copy => copy.authored) ?? copies[0])?.superproject
    return storing === undefined ? openedRoot : writeTarget(storing)
  }

  /**
   * The flows that an edit of `edited` must keep working, each superproject's on the map that superproject shows. The
   * opened root's flows are checked on the combined map; a nested superproject's flows on its own map.
   */
  async function flowChecksFor(edited: RelationshipOwner): Promise<SuperprojectFlowCheck[]> {
    const checks: SuperprojectFlowCheck[] = []
    for (const superproject of superprojects) {
      const storedFlows = superproject.records.flows
      if (storedFlows.length === 0) continue
      const map = await mapOf(superproject)
      const flows = superproject === loadedRoot ? rootFlows : await flowsOnMap(map, storedFlows)
      checks.push(checkOnMap(map, flows, edited))
    }
    return checks
  }

  /** A flow can name a shared target directly. Removing its last supporting mapping would break that step. */
  async function setMapping(externalId: string, targetId: string | null): Promise<void> {
    const next = mappings.withTarget(externalId, targetId)
    if (rootFlows.length) {
      const { relationships } = composeSupergraphRelationships(slices, next, superprojects)
      const { unresolved } = await loadSuperprojectFlows(loadedRoot, loadedRoot.records.flows, relationships, {
        mappings: next, review: true,
      })
      const broken = rootFlows.filter(flow => unresolved.some(step => step.flow === flow.id))
      if (broken.length) throw new Error(`cannot change system mapping: used by flows ${broken.map(flow => flow.id).join(', ')}`)
    }
    await writeSystemMappings(tree.root, next)
  }

  return { openedRoot, current, flowChecksFor, superprojectStoringRow, setMapping }
}
