import type { ArchitectureElement, Origin } from './types.ts'

/**
 * A virtual component is a component that owns no source file. A person adds one to explain what no
 * scan can see, and a component whose files all went away is one too. Nothing stored marks it: every rule
 * that treats a virtual component differently asks here or reads the origin derived below.
 */
export function isVirtualComponent(element: Pick<ArchitectureElement, 'kind' | 'code'>): boolean {
  return element.kind === 'component' && element.code.length === 0
}

/** How the maps present an element that has a record. A part that only a draft plans has none; src/drafts/graph.ts adds it. */
export function elementOrigin(element: ArchitectureElement): Exclude<Origin, 'draft'> {
  return isVirtualComponent(element) ? 'virtual' : 'observed'
}
