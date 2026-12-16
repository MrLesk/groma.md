import { isVirtualComponent } from './origin.ts'
import type { StoredRelationship } from './relationship-markdown.ts'
import { hasCheckedOutSourceTree, isStaleRelationshipEndpoint, relationshipRemovalBlocker } from './removable.ts'
import type { SuperprojectLinkIndex, SuperprojectWriteTarget } from './supergraph-links.ts'
import type { ArchitectureElement, ArchitectureFlow } from './types.ts'

/*
 * What keeps a row of a superproject's relationships.md: the active flows that step over it, and the rule of
 * `groma remove relation`. The edit and remove writes in supergraph-links.ts ask here before they change the file.
 */

/** The element that a stored endpoint, a path relative to the superproject or an element ID, belongs to. */
export function storedOwner(index: SuperprojectLinkIndex, stored: string): ArchitectureElement | undefined {
  return index.ownerByDiskFile.get(stored) ?? index.byId.get(stored)
}

/** The active flows that step between the components `current` links, when no row of `remaining` still links them. */
export function flowsNeedingRow(
  remaining: readonly StoredRelationship[],
  current: StoredRelationship,
  index: SuperprojectLinkIndex,
  activeFlows: readonly ArchitectureFlow[],
): string[] {
  const srcOwner = storedOwner(index, current.source)
  const tgtOwner = storedOwner(index, current.target)
  if (!srcOwner || !tgtOwner) return []
  const stillConnected = remaining.some(row =>
    storedOwner(index, row.source)?.id === srcOwner.id && storedOwner(index, row.target)?.id === tgtOwner.id)
  if (stillConnected) return []
  return activeFlows
    .filter(flow => flow.steps.some(step => step.source === srcOwner.id && step.target === tgtOwner.id))
    .map(flow => flow.id)
}

/** Why `groma remove relation` refuses this row of the superproject's relationships.md, or undefined when it may. */
export function superRowRemovalBlocker(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  { root, ownMap: index }: SuperprojectWriteTarget,
  activeFlows: readonly ArchitectureFlow[],
): string | undefined {
  const srcOwner = storedOwner(index, current.source)
  const tgtOwner = storedOwner(index, current.target)
  const checkedOut = hasCheckedOutSourceTree(root, index.elements)
  const hasVirtual = (srcOwner !== undefined && isVirtualComponent(srcOwner)) || (tgtOwner !== undefined && isVirtualComponent(tgtOwner))
  const hasStaleEnd = isStaleRelationshipEndpoint(root, checkedOut, index.byId.has(current.source), srcOwner !== undefined, current.source)
    || isStaleRelationshipEndpoint(root, checkedOut, index.byId.has(current.target), tgtOwner !== undefined, current.target)
  const usingFlows = flowsNeedingRow(rows.filter(row => row !== current), current, index, activeFlows)
  return relationshipRemovalBlocker(current, hasVirtual, usingFlows, hasStaleEnd)
}
