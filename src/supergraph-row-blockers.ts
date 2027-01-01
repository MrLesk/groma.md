import { isVirtualComponent } from './origin.ts'
import type { StoredRelationship } from './relationship-markdown.ts'
import { hasCheckedOutSourceTree, isStaleRelationshipEndpoint, relationshipRemovalBlocker } from './removable.ts'
import { shownId } from './supergraph-id.ts'
import type { SuperprojectLinkIndex, SuperprojectWriteTarget } from './supergraph-links.ts'
import type { ArchitectureElement, ArchitectureFlow } from './types.ts'

/*
 * What keeps a row of a superproject's relationships.md: the active flows that step over it, and the rule of
 * `groma remove relation`. The edit and remove writes in supergraph-links.ts ask here before they change the file.
 */

/**
 * The flows of one superproject, checked on the map that superproject shows. `flows` keep only the steps that no other
 * relationship of that map supplies. Element IDs are compared as the map shows them, through `replacedBy`.
 */
export interface SuperprojectFlowCheck {
  flows: readonly ArchitectureFlow[]
  /** Hidden external systems mapped to the shared system that the map shows in their place. */
  replacedBy: ReadonlyMap<string, string>
}

/** The element that a stored endpoint, a path relative to the superproject or an element ID, belongs to. */
export function storedOwner(index: SuperprojectLinkIndex, stored: string): ArchitectureElement | undefined {
  return index.ownerByDiskFile.get(stored) ?? index.byId.get(stored)
}

function connectsOnMap(
  remaining: readonly StoredRelationship[],
  index: SuperprojectLinkIndex,
  check: SuperprojectFlowCheck,
  source: string,
  target: string,
): boolean {
  return remaining.some(row => {
    const from = storedOwner(index, row.source)
    const to = storedOwner(index, row.target)
    if (from === undefined || to === undefined) return false
    return shownId(check.replacedBy, from.id) === source && shownId(check.replacedBy, to.id) === target
  })
}

/** The flows, in their checks, that step between the components `current` links, when no row of `remaining` still links them. */
export function flowsNeedingRow(
  remaining: readonly StoredRelationship[],
  current: StoredRelationship,
  index: SuperprojectLinkIndex,
  checks: readonly SuperprojectFlowCheck[],
): string[] {
  const srcOwner = storedOwner(index, current.source)
  const tgtOwner = storedOwner(index, current.target)
  if (!srcOwner || !tgtOwner) return []
  return checks.flatMap(check => {
    const source = shownId(check.replacedBy, srcOwner.id)
    const target = shownId(check.replacedBy, tgtOwner.id)
    if (connectsOnMap(remaining, index, check, source, target)) return []
    return check.flows
      .filter(flow => flow.steps.some(step => step.source === source && step.target === target))
      .map(flow => flow.id)
  })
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
  const usingFlows = flowsNeedingRow(rows.filter(row => row !== current), current, index, checks)
  return relationshipRemovalBlocker(hasVirtual, usingFlows, hasStaleEnd)
}
