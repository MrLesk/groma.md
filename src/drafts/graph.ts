import { withDirectChildren } from '../element-children.ts'
import { firstFreeId, kebabCase } from '../naming.ts'
import { sliceQualifiedId, splitSupergraphId } from '../supergraph-id.ts'
import type {
  AnnotatedArchitectureModel,
  AnnotatedElement,
  AnnotatedGroup,
  AnnotatedRelationship,
  ArchitectureDraft,
  ArchitectureFlow,
  PlannedElement,
  PlannedGroup,
  PlannedPart,
} from '../types.ts'
import { pairOf } from './names.ts'

/*
 * Puts what the drafts plan on the map of what exists. A planned part, group, connection or flow has the origin
 * `draft` or names its draft, and it has no record of its own. What exists by now is left as it is.
 */

function plannedElement({ state, parentId, ...part }: PlannedElement, { id, approved, project }: ArchitectureDraft): AnnotatedElement {
  return {
    ...part, ...project, representationId: part.id, parent: parentId,
    children: [], code: [], movable: false, origin: 'draft', draft: id, approved,
  }
}

function plannedGroup({ id, title, description, overview, color, icon, tags }: PlannedGroup, draft: ArchitectureDraft): AnnotatedGroup {
  return {
    id, title, ...(description === undefined ? {} : { description }), overview,
    ...(color === undefined ? {} : { color }), ...(icon === undefined ? {} : { icon }), ...(tags === undefined ? {} : { tags }),
    draft: draft.id, approved: draft.approved,
  }
}

/**
 * The id that a flow of a draft gets on the map. groma add flow gives a flow of this title the same id, so once that
 * flow is stored it takes the place of the planned one.
 */
export function plannedFlowId({ id }: ArchitectureDraft, title: string): string {
  const { projectKey = 'root' } = splitSupergraphId(id)
  return sliceQualifiedId(projectKey, kebabCase(title))
}

/** The map while the drafts are added to it, one after another. */
class PlannedMap {
  readonly elements: AnnotatedElement[]
  readonly groups: AnnotatedGroup[]
  readonly relationships: AnnotatedRelationship[]
  readonly flows: ArchitectureFlow[]
  private readonly elementIds: Set<string>
  /** The relationship that runs from one part to another, by both ids. The map draws one for each pair. */
  private readonly relationshipIds: Map<string, string>

  constructor(current: AnnotatedArchitectureModel) {
    this.elements = [...current.elements]
    this.groups = [...current.groups]
    this.relationships = [...current.relationships]
    this.flows = [...current.flows]
    this.elementIds = new Set(current.elements.map(element => element.id))
    this.relationshipIds = new Map(current.relationships.map(({ id, source, target }) => [pairOf(source, target), id]))
  }

  add(draft: ArchitectureDraft): void {
    for (const part of draft.parts) if (part.state === 'planned') this.addPart(part, draft)
    for (const connection of draft.connections) this.addConnection(connection, draft.id)
  }

  private addPart(part: PlannedPart, draft: ArchitectureDraft): void {
    if (part.kind === 'group') { this.groups.push(plannedGroup(part, draft)); return }
    // On a combined map a person is one part, whichever projects name them.
    if (this.elementIds.has(part.id)) return
    this.elementIds.add(part.id)
    this.elements.push(plannedElement(part, draft))
  }

  /** A connection that exists by now, or that has an end this map hides, is not planned here. */
  private addConnection({ source, target, description, technology }: ArchitectureDraft['connections'][number], draft: string): void {
    const pair = pairOf(source, target)
    if (this.relationshipIds.has(pair) || !this.elementIds.has(source) || !this.elementIds.has(target)) return
    const id = `relationship:${this.relationships.length}`
    this.relationshipIds.set(pair, id)
    this.relationships.push({ id, source, target, description, technology, connections: [], origin: 'draft', draft })
  }

  /** The flows come last, because a step can use a connection that another draft plans. */
  addFlows(draft: ArchitectureDraft, stored: ReadonlySet<string>): void {
    const taken = new Set([...this.elementIds, ...[...this.groups, ...this.flows].map(({ id }) => id)])
    for (const { title, overview, steps } of draft.flows) {
      const wish = plannedFlowId(draft, title)
      if (stored.has(wish)) continue
      const resolved = steps.flatMap(step => {
        const relationshipId = this.relationshipIds.get(pairOf(step.source, step.target))
        return relationshipId === undefined ? [] : [{ ...step, relationshipId }]
      })
      // Without one of its steps the flow would tell another story.
      if (resolved.length !== steps.length) continue
      const id = firstFreeId([wish, `${draft.id}-${kebabCase(title)}`], candidate => !taken.has(candidate))
      taken.add(id)
      this.flows.push({ id, title, overview, sourceFilename: draft.sourceFilename, steps: resolved, draft: draft.id })
    }
  }
}

/** The map of what exists together with what its drafts plan. */
export function withPlannedParts(current: AnnotatedArchitectureModel): AnnotatedArchitectureModel {
  if (current.drafts.length === 0) return current
  const map = new PlannedMap(current)
  const stored = new Set(current.flows.map(flow => flow.id))
  for (const draft of current.drafts) map.add(draft)
  for (const draft of current.drafts) map.addFlows(draft, stored)
  const { elements, groups, relationships, flows } = map
  return { ...current, elements: withDirectChildren(elements), groups, relationships, flows }
}

/** The map with this version of a draft in place of the one it has. A draft that the map does not know comes last. */
export function withDraft(map: AnnotatedArchitectureModel, draft: ArchitectureDraft): AnnotatedArchitectureModel {
  const exists = (item: { draft?: string }): boolean => item.draft === undefined
  const isKnown = map.drafts.some(({ id }) => id === draft.id)
  return withPlannedParts({
    ...map,
    elements: map.elements.filter(exists), groups: map.groups.filter(exists),
    relationships: map.relationships.filter(exists), flows: map.flows.filter(exists),
    drafts: isKnown ? map.drafts.map(other => other.id === draft.id ? draft : other) : [...map.drafts, draft],
  })
}
