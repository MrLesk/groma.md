import path from 'node:path'

import { resolveProjectTree, type ProjectTree } from './project-discovery.ts'
import {
  composeSupergraph,
  composeSupergraphRelationships,
  resolveExternalVisibility,
  type LoadedSlice,
} from './supergraph.ts'
import { loadSuperprojectFlows } from './supergraph-flows.ts'
import {
  readSuperprojectRows,
  superRowStoredBy,
  type ExternalVisibility,
  type LoadedSuperproject,
  type SuperprojectWriteTarget,
} from './supergraph-links.ts'
import type { SuperprojectFlowCheck } from './supergraph-row-blockers.ts'
import type { ArchitectureDocument, ArchitectureFlow } from './types.ts'

/** The stored relationships a write changes: a project's element documents, or a superproject's relationships.md. */
export type EditedRelationships = { project: string } | { superproject: string }

/** A map as one superproject opens it: its slices, its visibility, and the superprojects it shows, read on that map. */
interface SuperprojectMap {
  slices: LoadedSlice[]
  visibility: ExternalVisibility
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
  const visibility = await resolveExternalVisibility(ownSlices)
  const mountedRoots = new Set([path.resolve(superproject.root), ...ownTree.allProjects.map(project => path.resolve(project.root))])
  const self = await readSuperprojectRows(superproject.key, superproject.root, ownSlices, visibility)
  const mountedSuperprojects = await Promise.all(allSuperprojects
    .filter(candidate => candidate !== superproject && mountedRoots.has(path.resolve(candidate.root)))
    .map(candidate => readSuperprojectRows(candidate.key, candidate.root, ownSlices, visibility)))
  return { slices: ownSlices, visibility, self, superprojects: [self, ...mountedSuperprojects] }
}

/** The flows that a nested superproject stores, resolved on its own map. */
async function flowsOnMap(map: SuperprojectMap, documents: readonly ArchitectureDocument[]): Promise<ArchitectureFlow[]> {
  const connections = map.superprojects.flatMap(superproject => superproject.connections)
  const relationships = composeSupergraphRelationships(map.slices, map.visibility, connections)
  const { flows } = await loadSuperprojectFlows(map.self, documents, relationships, { skipBroken: true })
  return flows
}

/**
 * One superproject's flows, checked on the map it shows. A step that another relationship of that map still supplies
 * does not need the edited row, so only the remaining steps are kept. Steps and the edited row's ends are both shown
 * IDs: a replaced system is shown as its shared replacement.
 */
function checkOnMap(map: SuperprojectMap, flows: readonly ArchitectureFlow[], edited: EditedRelationships): SuperprojectFlowCheck {
  const editedProject = 'project' in edited ? edited.project : undefined
  const editedSuperproject = 'superproject' in edited ? edited.superproject : undefined
  const otherConnections = map.superprojects
    .filter(superproject => superproject.key !== editedSuperproject)
    .flatMap(superproject => superproject.connections)
  const others = composeSupergraphRelationships(
    map.slices.filter(slice => slice.key !== editedProject),
    map.visibility,
    otherConnections,
  )
  const supplied = new Set(others.map(edge => `${edge.source}\0${edge.target}`))
  return {
    replacedBy: map.visibility.replacedBy,
    flows: flows.map(flow => ({ ...flow, steps: flow.steps.filter(step => !supplied.has(`${step.source}\0${step.target}`)) })),
  }
}

/**
 * What a write on the combined map of `tree` needs: what exists on the map, the superproject that stores a row with
 * the elements of its own map, and the flow checks an edit must pass.
 */
export async function loadSuperprojectAuthoringContext(tree: ProjectTree) {
  const { current, slices, visibility, openedRoot: loadedRoot, superprojects, rootFlows, records } =
    await composeSupergraph(tree, { reviewLinks: true, skipBrokenFlows: true })
  const combined: SuperprojectMap = { slices, visibility, self: loadedRoot, superprojects }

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

  /**
   * The superproject that stores the row: the first that stores an authored copy, as the map shows that copy over a
   * derived one, else the first that stores a derived copy. Undefined when no superproject stores the row.
   */
  async function storingSuperproject(row: { source: string; target: string }): Promise<SuperprojectWriteTarget | undefined> {
    const copies = superprojects.flatMap(superproject => {
      const stored = superRowStoredBy(tree, superproject, row)
      return stored === undefined ? [] : [{ superproject, authored: stored.authored }]
    })
    const storing = (copies.find(copy => copy.authored) ?? copies[0])?.superproject
    return storing === undefined ? undefined : writeTarget(storing)
  }

  /** The superproject with `key` as the combined map shows it, or undefined when no such superproject is shown. */
  async function superprojectNamed(key: string): Promise<SuperprojectWriteTarget | undefined> {
    const superproject = superprojects.find(candidate => candidate.key === key)
    return superproject === undefined ? undefined : writeTarget(superproject)
  }

  /**
   * Where an edit or removal of a row is written: the storing superproject, else the opened root, whose write then
   * reports that the endpoints do not relate.
   */
  async function superprojectStoringRow(row: { source: string; target: string }): Promise<SuperprojectWriteTarget> {
    return (await storingSuperproject(row)) ?? openedRoot
  }

  /**
   * The flows that an edit of `edited` must keep working, each superproject's on the map that superproject shows. The
   * opened root's flows are checked on the combined map; a nested superproject's flows on its own map.
   */
  async function flowsDependingOn(edited: EditedRelationships): Promise<SuperprojectFlowCheck[]> {
    const checks: SuperprojectFlowCheck[] = []
    for (const [index, superproject] of superprojects.entries()) {
      const storedFlows = records[index]!.flows
      if (storedFlows.length === 0) continue
      const map = await mapOf(superproject)
      const flows = superproject === loadedRoot ? rootFlows : await flowsOnMap(map, storedFlows)
      checks.push(checkOnMap(map, flows, edited))
    }
    return checks
  }

  return { openedRoot, current, flowsDependingOn, storingSuperproject, superprojectNamed, superprojectStoringRow }
}
