import { isVirtualComponent } from './origin.ts'
import type { StoredRelationship } from './relationship-markdown.ts'
import { hasCheckedOutSourceTree, isStaleRelationshipEndpoint, relationshipRemovalBlocker } from './removable.ts'
import { sourceRelationships } from './source-relationships.ts'
import type { SuperprojectLinkIndex, SuperprojectWriteTarget } from './supergraph-links.ts'
import type { ArchitectureElement, ArchitectureRelationship } from './types.ts'

/*
 * What keeps a row of a superproject's relationships.md: the active flows that step over it, and the rule of
 * `groma remove relation`. The edit and remove writes in supergraph-links.ts ask here before they change the file.
 */

/** Returns the IDs of flows that lose a step on one map after the proposed edit. */
export type SuperprojectFlowCheck = (remaining: readonly ArchitectureRelationship[]) => string[]

/** The element that a stored endpoint, a path relative to the superproject or an element ID, belongs to. */
export function storedOwner(index: SuperprojectLinkIndex, stored: string): ArchitectureElement | undefined {
  return index.ownerByDiskFile.get(stored) ?? index.byId.get(stored)
}

/** Resolve the proposed rows to their owners once. Each map sees its own set of shared systems. */
export function flowsNeedingRow(
  remaining: readonly StoredRelationship[],
  index: SuperprojectLinkIndex,
  checks: readonly SuperprojectFlowCheck[],
): string[] {
  const relationships = sourceRelationships(index.elements, remaining)
  return checks.flatMap(check => check(relationships))
}

/** Why `groma remove relation` refuses this row of the superproject's relationships.md, or undefined when it may. */
export function superRowRemovalBlocker(
  rows: readonly StoredRelationship[],
  current: StoredRelationship,
  { root, ownMap: index }: SuperprojectWriteTarget,
  checks: readonly SuperprojectFlowCheck[],
): string | undefined {
  const srcOwner = storedOwner(index, current.source)
  const tgtOwner = storedOwner(index, current.target)
  const checkedOut = hasCheckedOutSourceTree(root, index.elements)
  const hasVirtual = (srcOwner !== undefined && isVirtualComponent(srcOwner)) || (tgtOwner !== undefined && isVirtualComponent(tgtOwner))
  const hasStaleEnd = isStaleRelationshipEndpoint(root, checkedOut, index.byId.has(current.source), srcOwner !== undefined, current.source)
    || isStaleRelationshipEndpoint(root, checkedOut, index.byId.has(current.target), tgtOwner !== undefined, current.target)
  const usingFlows = flowsNeedingRow(rows.filter(row => row !== current), index, checks)
  return relationshipRemovalBlocker(hasVirtual, usingFlows, hasStaleEnd)
}
