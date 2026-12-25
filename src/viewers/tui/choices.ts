import type { AnnotatedElement } from '../../types.ts'
import { unidentifiedContainerOverview } from '../atoms/kind.ts'
import { parentOfElements, type ParentOf } from '../relationship-text.ts'
import type { TerminalViewModel } from './model.ts'

/**
 * A group as something the reader can choose. It is no element of the architecture and no level of C4, but the map draws
 * it like one: inside its container, around its components.
 */
export interface GroupChoice extends Pick<AnnotatedElement, 'title' | 'description' | 'overview' | 'tags' | 'children'> {
  kind: 'group'
  /** The key of its zone on the sheet, which no element has. */
  representationId: string
  /** The element around it: its container, or the system of components whose container is not known. */
  parent: string
  /** The id of its record. The group of components whose container is not known has none. */
  groupId?: string
}

/** What the reader can choose, on the map and in the panes: an element or a group. */
export type Choice = AnnotatedElement | GroupChoice

/** The groups on the map. A group without components has no zone there, so nobody can choose it. */
export function groupChoices({ sheet, groups }: TerminalViewModel): GroupChoice[] {
  return sheet.zones.map(({ key, name, groupId, parent, members }) => {
    const record = groups.find(({ id }) => id === groupId)
    return {
      kind: 'group', representationId: key, groupId, title: name, parent, children: members,
      description: record?.description, overview: record?.overview ?? unidentifiedContainerOverview, tags: record?.tags,
    }
  })
}

/** Everything the reader can choose, by the id that the state keeps. */
export function choicesById(world: TerminalViewModel): Map<string, Choice> {
  return new Map([...world.elements, ...groupChoices(world)].map(choice => [choice.representationId, choice]))
}

/** What stands around each choice on the map: a group around its components, a container around its groups, and so on. */
export function parentsOnMap(world: TerminalViewModel): ParentOf {
  const parentOf = parentOfElements([...world.elements, ...groupChoices(world)])
  const groupOf = new Map(world.sheet.zones.flatMap(({ key, members }) => members.map(id => [id, key] as const)))
  return id => groupOf.get(id) ?? parentOf(id)
}

/**
 * What stands around each element, as the relationships of a choice see it. A chosen group stands between its components
 * and their container, so that its relationships are the ones that leave it. The other groups do not count, because a
 * relationship names the component in them.
 */
export function parentsFor(world: TerminalViewModel, chosen: string): ParentOf {
  const group = groupChoices(world).find(({ representationId }) => representationId === chosen)
  if (group === undefined) return parentOfElements(world.elements)
  const members = new Set(group.children)
  const parentOf = parentOfElements([...world.elements, group])
  return id => members.has(id) ? chosen : parentOf(id)
}
