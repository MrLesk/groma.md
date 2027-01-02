import type { AnnotatedArchitectureModel, ArchitectureDraft, ExistingPart, PlannedPart } from '../types.ts'

/** How many of the parts that a draft asks code for are discovered by now. */
export interface DraftProgress {
  discovered: number
  asked: number
}

/** The parts that a draft asks for: its new ones, and those that were built since. */
export function askedParts(parts: ArchitectureDraft['parts']): (PlannedPart | ExistingPart)[] {
  return parts.filter((part): part is PlannedPart | ExistingPart => part.state === 'planned' || part.state === 'built')
}

/**
 * The parts that somebody writes code for: the innermost new ones. What they stand on becomes real with them, and nobody
 * writes code for a person or an external system. `elements` are the ones of the map, which holds planned parts too.
 */
export function partsNeedingCode({ parts }: ArchitectureDraft, elements: AnnotatedArchitectureModel['elements']): (PlannedPart | ExistingPart)[] {
  const byId = new Map(elements.map(element => [element.id, element]))
  const asked = askedParts(parts)
  const surfaces = new Set(asked.map(part => byId.get(part.id)?.parent))
  return asked.filter(({ id }) => {
    const element = byId.get(id)
    return element !== undefined && element.kind !== 'actor' && !element.external && !surfaces.has(id)
  })
}

export function progressOf(parts: readonly (PlannedPart | ExistingPart)[]): DraftProgress {
  return { discovered: parts.filter(part => part.state === 'built').length, asked: parts.length }
}

/** Where a draft stands, as every list of drafts says it. */
export function draftState(draft: ArchitectureDraft, elements: AnnotatedArchitectureModel['elements']): string {
  if (draft.problem !== undefined) return 'does not fit the architecture'
  const { discovered, asked } = progressOf(partsNeedingCode(draft, elements))
  const state = draft.approved ? 'approved' : 'waiting for approval'
  // A draft that waits has discovered parts only when its plan changed after an earlier approval.
  const isCounted = asked > 0 && (draft.approved || discovered > 0)
  return isCounted ? `${state}, ${discovered} of ${asked} linked to code` : state
}
