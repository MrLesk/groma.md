import type { ArchitectureDraft, DraftConnection, DraftPart, PartKind, PlannedPart } from '../types.ts'

/*
 * The steps of drawing a draft. Each takes a draft and answers with the next one, so undo only has to keep the drafts
 * before. Nothing here decides where a part stands on the map: src/sheet/drafts/ does.
 */

const DRAWN = 'new:'

/** The id of a part while it is being drawn. Saving gives it the one that its name asks for. No stored id has a colon. */
export function drawnId(number: number): string {
  return `${DRAWN}${number}`
}

export function isDrawnId(id: string): boolean {
  return id.startsWith(DRAWN)
}

/** A new draft with nothing on it yet. */
export function emptyDraft(id: string): ArchitectureDraft {
  return { id, title: '', outcome: '', approved: false, parts: [], connections: [], flows: [], places: {}, otherFields: {}, sourceFilename: '' }
}

/** What a part stands on. A component in a group stands on the container of the group too. */
export type Surface = Pick<PlannedPart, 'parentId' | 'group'>

/** The two parts that a connection leads from and to. A draft has one connection for each such pair. */
export type Ends = Pick<DraftConnection, 'source' | 'target'>

export function newPart(id: string, { kind, external, title }: { kind: PartKind; external: boolean; title: string }, parentId: string | null): PlannedPart {
  return { state: 'planned', id, kind, external, title, overview: '', parentId }
}

export function plannedPart(draft: ArchitectureDraft, id: string | undefined): PlannedPart | undefined {
  return draft.parts.find((part): part is PlannedPart => part.state === 'planned' && part.id === id)
}

/** The planned parts that stand on a part, on whatever stands on it, and the part itself. */
export function partWithContents(draft: ArchitectureDraft, id: string): PlannedPart[] {
  const reaches = (part: PlannedPart | undefined): boolean =>
    part !== undefined && (part.id === id || reaches(plannedPart(draft, part.group ?? part.parentId ?? undefined)))
  return draft.parts.filter((part): part is PlannedPart => part.state === 'planned' && reaches(part))
}

function withPlanned(draft: ArchitectureDraft, change: (part: PlannedPart) => PlannedPart): ArchitectureDraft {
  return { ...draft, parts: draft.parts.map((part): DraftPart => part.state === 'planned' ? change(part) : part) }
}

/** Changes what the draft says about a part. An empty text takes the fact away. */
export function withFacts(draft: ArchitectureDraft, id: string, facts: Partial<Pick<PlannedPart, 'title' | 'description' | 'technology'>>): ArchitectureDraft {
  return withPlanned(draft, part => {
    if (part.id !== id) return part
    const next = { ...part, ...facts }
    if (next.description === '') delete next.description
    if (next.technology === '') delete next.technology
    return next
  })
}

/** Puts a part on another surface, with everything on it. */
export function withSurface(draft: ArchitectureDraft, id: string, { parentId, group }: Surface): ArchitectureDraft {
  const left = plannedPart(draft, id)?.group
  const moved = withPlanned(draft, part => {
    // The components of a group stand on its container too.
    if (part.group === id) return { ...part, parentId }
    if (part.id !== id) return part
    const next = { ...part, parentId, group }
    if (group === undefined) delete next.group
    return next
  })
  return withoutEmptyGroup(moved, left)
}

/** Leaves it to Groma where a part stands. */
export function withoutPlace(draft: ArchitectureDraft, id: string): ArchitectureDraft {
  const { [id]: _, ...places } = draft.places
  return { ...draft, places }
}

/** A new group is there for its parts, so it goes with the last of them. */
function withoutEmptyGroup(draft: ArchitectureDraft, id: string | undefined): ArchitectureDraft {
  const group = plannedPart(draft, id)
  return group === undefined || partWithContents(draft, group.id).length > 1 ? draft : withoutPart(draft, group.id)
}

/**
 * Takes a part away with everything on it and every connection to it. A flow that leads through it goes too, because
 * without one of its steps it would tell another story.
 */
export function withoutPart(draft: ArchitectureDraft, id: string): ArchitectureDraft {
  const gone = new Set(partWithContents(draft, id).map(part => part.id))
  const stays = ({ source, target }: Ends): boolean => !gone.has(source) && !gone.has(target)
  return withoutEmptyGroup({
    ...draft,
    parts: draft.parts.filter(part => part.state !== 'planned' || !gone.has(part.id)),
    connections: draft.connections.filter(stays),
    flows: draft.flows.filter(flow => flow.steps.every(stays)),
    places: Object.fromEntries(Object.entries(draft.places).filter(([key]) => !gone.has(key))),
  }, plannedPart(draft, id)?.group)
}

/** Finds what leads from the one part to the other: a connection, or a step of a flow. */
export function isBetween({ source, target }: Ends): (other: Ends) => boolean {
  return other => other.source === source && other.target === target
}

export function connectionBetween(draft: ArchitectureDraft, ends: Ends): DraftConnection | undefined {
  return draft.connections.find(isBetween(ends))
}

export function withConnection(draft: ArchitectureDraft, ends: Ends, facts: Partial<Omit<DraftConnection, keyof Ends>>): ArchitectureDraft {
  const known = connectionBetween(draft, ends)
  if (known === undefined) {
    return { ...draft, connections: [...draft.connections, { ...ends, description: '', technology: '', ...facts }] }
  }
  return { ...draft, connections: draft.connections.map(other => other === known ? { ...known, ...facts } : other) }
}

/** Takes a connection away, with the flows that step along it. */
export function withoutConnection(draft: ArchitectureDraft, ends: Ends): ArchitectureDraft {
  const isIt = isBetween(ends)
  return {
    ...draft,
    connections: draft.connections.filter(other => !isIt(other)),
    flows: draft.flows.filter(flow => !flow.steps.some(isIt)),
  }
}

/** The facts of a part in one fixed order, whatever the order of the steps that gave it those facts. */
function inOrder(_key: string, value: unknown): unknown {
  const isRecord = typeof value === 'object' && value !== null && !Array.isArray(value)
  return isRecord ? Object.fromEntries(Object.entries(value).sort()) : value
}

/** True when two versions of a draft ask for the same. Where the parts stand is no part of the plan. */
export function isSamePlan(one: ArchitectureDraft, other: ArchitectureDraft): boolean {
  const planOf = ({ title, outcome, parts, connections, flows }: ArchitectureDraft): string =>
    JSON.stringify([title, outcome, parts, connections, flows], inOrder)
  return planOf(one) === planOf(other)
}
