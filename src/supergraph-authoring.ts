import { resolveProjectTree, type ProjectTree } from './project-discovery.ts'
import {
  composeSupergraph,
  composeSupergraphRelationships,
  resolveExternalVisibility,
  type LoadedSlice,
} from './supergraph.ts'
import { splitSupergraphId } from './supergraph-id.ts'
import {
  buildSuperprojectLinkIndex,
  superRowStoredBy,
  type LoadedSuperproject,
  type SuperprojectLinkIndex,
  type SuperprojectWriteTarget,
} from './supergraph-links.ts'
import type { ArchitectureFlow } from './types.ts'

/** The stored relationships a write changes: a project's element documents, or a superproject's relationships.md. */
export type EditedRelationships = { project: string } | { superproject: string }

/**
 * The elements of a nested superproject's own map, as its links address them: the slices of its own bundle and of the
 * projects it mounts at any depth, without the external systems that map hides. The opened tree lists a shared
 * checkout under one parent only, so the superproject's own project tree tells which projects it mounts.
 */
async function ownMapOf(superproject: LoadedSuperproject, slices: readonly LoadedSlice[]): Promise<SuperprojectLinkIndex> {
  const ownTree = await resolveProjectTree(superproject.root)
  const mounted = new Set(ownTree.architectureProjects.map(project => project.identity))
  const ownSlices = slices.filter(slice =>
    slice.root === superproject.root || (slice.identity !== undefined && mounted.has(slice.identity)))
  const { suppressed } = await resolveExternalVisibility(ownSlices)
  return buildSuperprojectLinkIndex(superproject.root, ownSlices, suppressed)
}

/**
 * What a write on the combined map of `tree` needs: what exists on the map, the superproject that stores a row with
 * the elements of its own map, and the superproject flows an edit must keep.
 */
export async function loadSuperprojectAuthoringContext(tree: ProjectTree) {
  const { current, slices, openedRoot: loadedRoot, superprojects, superprojectFlows, suppressed } =
    await composeSupergraph(tree, { reviewLinks: true, skipBrokenFlows: true })

  async function writeTarget(superproject: LoadedSuperproject): Promise<SuperprojectWriteTarget> {
    // The opened root's own map is the combined map.
    const ownMap = superproject === loadedRoot ? loadedRoot.linkIndex : await ownMapOf(superproject, slices)
    return { key: superproject.key, root: superproject.root, ownMap, combinedMap: superproject.linkIndex }
  }
  const openedRoot = await writeTarget(loadedRoot)

  /**
   * Where an edit or removal of a row is written: the first superproject that stores an authored copy of
   * the row, as the map shows that copy over a derived one, else the first that stores a derived copy. When none
   * does, the opened root, whose write then reports that the endpoints do not relate.
   */
  async function superprojectStoringRow(row: { source: string; target: string }): Promise<SuperprojectWriteTarget> {
    const copies = superprojects.flatMap(superproject => {
      const stored = superRowStoredBy(tree, superproject, row)
      return stored === undefined ? [] : [{ superproject, authored: stored.authored }]
    })
    const storing = (copies.find(copy => copy.authored) ?? copies[0])?.superproject
    return storing === undefined ? openedRoot : writeTarget(storing)
  }

  /** The superproject flows' steps that an edit of `edited` must preserve: those no other stored relationships supply. */
  function flowsDependingOn(edited: EditedRelationships): ArchitectureFlow[] {
    if (!superprojectFlows.length) return []
    const editedProject = 'project' in edited ? edited.project : undefined
    const editedSuperproject = 'superproject' in edited ? edited.superproject : undefined
    const remainingRows = superprojects
      .filter(superproject => superproject.key !== editedSuperproject)
      .flatMap(superproject => superproject.connections)
    const otherEdges = composeSupergraphRelationships(slices.filter(slice => slice.key !== editedProject), suppressed, remainingRows)
    const remaining = new Set(otherEdges.map(edge => `${edge.source}\0${edge.target}`))
    return superprojectFlows.map(flow => ({
      ...flow,
      steps: flow.steps
        .filter(step => !remaining.has(`${step.source}\0${step.target}`))
        // A project's element documents name its elements by local ID.
        .map(step => editedProject === undefined ? step : {
          ...step, source: splitSupergraphId(step.source).localId, target: splitSupergraphId(step.target).localId,
        }),
    }))
  }
  return { openedRoot, current, flowsDependingOn, superprojectStoringRow }
}
