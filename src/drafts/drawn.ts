import type { ArchitectureDraft, PartKind } from '../types.ts'
import { isDrawnId } from './edit.ts'
import { freePartId } from './new-parts.ts'
import { withPartIds } from './part-ids.ts'

/*
 * What Saving does to a drawing before it becomes a page: the map had its own ids for new parts, and code may have been
 * found for others while the person drew.
 */

/** Surfaces come first, because the id of a group starts with the id of its container. */
const ORDER: readonly PartKind[] = ['actor', 'system', 'container', 'group', 'component']

/** Gives every part that is new since the last Save the id that its name gives it, or a longer one that is free. */
export function withStoredIds(draft: ArchitectureDraft, taken: ReadonlyMap<string, string>): ArchitectureDraft {
  const planned = draft.parts.filter(part => part.state === 'planned')
  const holder = `a part of the draft "${draft.id}"`
  const inUse = new Map([...taken, [draft.id, 'a draft'], ...planned.filter(part => !isDrawnId(part.id)).map(part => [part.id, holder] as const)])
  const ids = new Map<string, string>()
  const idOf = (id: string): string => ids.get(id) ?? id
  const drawn = planned.filter(({ id }) => isDrawnId(id))
  drawn.sort((one, other) => ORDER.indexOf(one.kind) - ORDER.indexOf(other.kind))
  for (const part of drawn) {
    const parentId = part.parentId === null ? null : idOf(part.parentId)
    const id = freePartId({ ...part, parentId }, undefined, draft.id, inUse)
    ids.set(part.id, id)
    inUse.set(id, holder)
  }
  return withPartIds(draft, idOf)
}

/** What was built while a person drew is built in the drawing too. */
export function withBuiltParts(draft: ArchitectureDraft, stored: ArchitectureDraft): ArchitectureDraft {
  const built = new Set(stored.parts.flatMap(part => part.state === 'built' ? part.id : []))
  return { ...draft, parts: draft.parts.map(part => part.state === 'planned' && built.has(part.id) ? { state: 'built', id: part.id } : part) }
}
