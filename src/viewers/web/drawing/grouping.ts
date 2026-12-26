import { newPart, withoutPlace, withSurface } from '../../../drafts/edit.ts'
import { kebabCase } from '../../../naming.ts'
import type { PlannedPart } from '../../../types.ts'
import { partsOnMap } from '../draft/parts-tree.ts'
import { difference, mapOfAlone, rectOf } from './pieces.ts'
import type { Step, Version } from './session.ts'
import { NEW_PARTS } from './tools.ts'

/** The groups that a component can join where it stands: those of today and of this draft in its container. */
export function groupsBeside({ parentId }: PlannedPart, { draft, world }: Version): { id: string; title: string }[] {
  const others = new Set(world.groups.flatMap(group => group.draft === undefined || group.draft === draft.id ? [] : group.id))
  return partsOnMap(world, draft).filter(({ id, kind, parent }) => kind === 'group' && parent === parentId && !others.has(id))
}

/**
 * Puts a component into the group with this name. A name that no group beside it has makes a new group around it, and it
 * stays where it is. Without a name it leaves its group.
 */
export function intoGroup(part: PlannedPart, name: string, version: Version, nextId: () => string): Step {
  const { parentId } = part
  if (name === '') return draft => withoutPlace(withSurface(draft, part.id, { parentId }), part.id)
  const known = groupsBeside(part, version).find(({ title }) => kebabCase(title) === kebabCase(name))
  if (known !== undefined) return draft => withoutPlace(withSurface(draft, part.id, { parentId, group: known.id }), part.id)

  const system = newPart('system', NEW_PARTS.system, null)
  const container = newPart('container', NEW_PARTS.container, system.id)
  const group = newPart(nextId(), { kind: 'group', external: false, title: name }, container.id)
  const alone = mapOfAlone(version, part, [system, container, group], { parentId: container.id, group: group.id })
  const inside = difference(rectOf(alone, part.id), rectOf(alone, group.id))
  const { sheet } = version
  const corner = difference(difference(rectOf(sheet, part.id), inside), rectOf(sheet, parentId!))
  return draft => {
    const next = withSurface({ ...draft, parts: [...draft.parts, { ...group, parentId }] }, part.id, { parentId, group: group.id })
    const places = { [group.id]: [corner.gx, corner.gy], [part.id]: [inside.gx, inside.gy] } satisfies Record<string, [number, number]>
    return { ...next, places: { ...next.places, ...places } }
  }
}
