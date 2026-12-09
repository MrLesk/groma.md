import type { AnnotatedElement, ArchitectureElement, ElementStatus, Origin, RelationshipOrigin } from './types.ts'

type GhostCandidate =
  | Pick<ArchitectureElement, 'id' | 'kind' | 'code' | 'parentId' | 'status'>
  | Pick<AnnotatedElement, 'representationId' | 'kind' | 'code' | 'parent' | 'origin'>

function candidateId(element: GhostCandidate): string {
  return 'representationId' in element ? element.representationId : element.id
}

function candidateParent(element: GhostCandidate): string | null {
  return 'parent' in element ? element.parent : element.parentId
}

function isDraftCandidate(element: GhostCandidate): boolean {
  return 'origin' in element ? element.origin === 'draft' : element.status === 'draft'
}

function hasMatchedDescendant(rootId: string, elements: readonly GhostCandidate[]): boolean {
  const frontier = [rootId]
  const seen = new Set(frontier)
  for (const parentId of frontier) {
    for (const candidate of elements) {
      if (candidateParent(candidate) !== parentId) continue
      if (candidate.code.length > 0 || !isDraftCandidate(candidate)) return true
      const id = candidateId(candidate)
      if (!seen.has(id)) {
        seen.add(id)
        frontier.push(id)
      }
    }
  }
  return false
}

/**
 * Whether a ghost element has enough evidence to be accepted as stable architecture:
 * - a draft component must own scanned source files (`code`);
 * - a draft container or system holds no `code` itself, so it is matched once at least one descendant
 *   owns scanned `code` or is already `stable`.
 */
export function isMatchedGhost<Item extends GhostCandidate>(element: Item, elements: readonly Item[]): boolean {
  if (!isDraftCandidate(element)) return false
  if (element.kind === 'component') return element.code.length > 0
  if (element.kind === 'container' || element.kind === 'system') {
    return hasMatchedDescendant(candidateId(element), elements)
  }
  return false
}

/**
 * A virtual component is a stable component that owns no source file. A person adds one to explain what no
 * scan can see, and a component whose files all went away is one too. Nothing stored marks it: every rule
 * that treats a virtual component differently asks here or reads the origin derived below.
 */
export function isVirtualComponent(element: ArchitectureElement): boolean {
  return element.kind === 'component' && element.status === 'stable' && element.code.length === 0
}

/** How the maps present an element: planned, virtual, or observed. */
export function elementOrigin(element: ArchitectureElement): Origin {
  if (element.status === 'draft') return 'draft'
  return isVirtualComponent(element) ? 'virtual' : 'observed'
}

/** A relationship is planned or observed. It is never virtual, also when one of its ends is. */
export function relationshipOrigin(status: ElementStatus): RelationshipOrigin {
  return status === 'draft' ? 'draft' : 'observed'
}
