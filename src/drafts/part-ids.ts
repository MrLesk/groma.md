import type { ArchitectureDraft, DraftPart } from '../types.ts'

/** The same draft with another id for each part it names. */
export function withPartIds(draft: ArchitectureDraft, idOf: (id: string) => string): ArchitectureDraft {
  const part = (named: DraftPart): DraftPart => {
    if (named.state === 'gone') return named
    if (named.state !== 'planned') return { ...named, id: idOf(named.id) }
    const { id, parentId, group } = named
    return { ...named, id: idOf(id), parentId: parentId === null ? null : idOf(parentId), ...(group === undefined ? {} : { group: idOf(group) }) }
  }
  const ends = <Arrow extends { source: string; target: string }>(arrow: Arrow): Arrow =>
    ({ ...arrow, source: idOf(arrow.source), target: idOf(arrow.target) })
  return {
    ...draft,
    parts: draft.parts.map(part),
    connections: draft.connections.map(ends),
    flows: draft.flows.map(flow => ({ ...flow, steps: flow.steps.map(ends) })),
    places: Object.fromEntries(Object.entries(draft.places).map(([id, place]) => [idOf(id), place])),
  }
}

/** The drafts that a removed part belongs to, because they want it to go away. Now it is gone. */
export function draftsAfterRemoval(drafts: readonly ArchitectureDraft[], { id, title }: { id: string; title: string }): ArchitectureDraft[] {
  const isRemoved = (part: DraftPart): boolean => part.state === 'leaving' && part.id === id
  return drafts.filter(draft => draft.parts.some(isRemoved))
    .map(draft => ({ ...draft, parts: draft.parts.map(part => isRemoved(part) ? { state: 'gone', title } : part) }))
}

/** The draft that needs a part, so the part has to stay. One that only wants it to go away does not need it. */
export function draftNeeding(id: string, drafts: readonly ArchitectureDraft[]): ArchitectureDraft | undefined {
  return drafts.find(draft => {
    const parts = draft.parts.filter(part => part.state !== 'leaving' || part.id !== id)
    return namedPartIds({ ...draft, parts }).has(id)
  })
}

/** The ids of every part a draft names, whether it plans the part or the part exists. An island with a place is no part. */
export function namedPartIds(draft: ArchitectureDraft): Set<string> {
  const ids = new Set<string>()
  withPartIds({ ...draft, places: {} }, id => { ids.add(id); return id })
  return ids
}
