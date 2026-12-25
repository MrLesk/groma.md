import { isColorName } from '../colors.ts'
import { isIconName } from '../icons.ts'
import { firstFreeId, isArchitectureId, isReservedId, kebabCase } from '../naming.ts'
import type { PartKind, PlannedPart } from '../types.ts'
import { kindName, type NamedPart } from './names.ts'
import type { DraftPage, PartLine } from './page.ts'

/*
 * What a line in bold plans: the kind of the new part, where it can stand, its id and its look.
 */

/** What a line says a new part is. */
const kindWords = new Map<string, Pick<PlannedPart, 'kind' | 'external'>>([
  ['person', { kind: 'actor', external: false }],
  ['actor', { kind: 'actor', external: false }],
  ['external system', { kind: 'system', external: true }],
  ['external', { kind: 'system', external: true }],
  ['system', { kind: 'system', external: false }],
  ['container', { kind: 'container', external: false }],
  ['component', { kind: 'component', external: false }],
  ['group', { kind: 'group', external: false }],
])

export function isKindWord(word: string | undefined): boolean {
  return word !== undefined && kindWords.has(word.toLowerCase())
}

/** The word that a stored page has for a new part. */
export function kindWord({ kind, external }: Pick<PlannedPart, 'kind' | 'external'>): string {
  if (external) return 'external system'
  return kind === 'actor' ? 'person' : kind
}

/** What can stand on a part. The first is what a new line there means without parentheses. */
const holds: Record<PartKind, PartKind[]> = {
  system: ['container'], container: ['component', 'group'], group: ['component'], actor: [], component: [],
}

const surfaceRules: Record<PartKind, string> = {
  actor: 'a person stands at the top level',
  system: 'a system stands at the top level',
  container: 'a container stands on a system, so indent its line below the line of the system',
  component: 'a component stands on a container or in a group, so indent its line below that line',
  group: 'a group stands on a container, so indent its line below the line of the container',
}

function holdsNew(surface: NamedPart): PartKind[] {
  return surface.external ? [] : holds[surface.kind]
}

/** What a new part is: its parentheses start with the word for it. Without any, it is what usually stands on its surface. */
function kindOf(word: string | undefined, surface: NamedPart | undefined): Pick<PlannedPart, 'kind' | 'external'> | undefined {
  if (word !== undefined) return kindWords.get(word.toLowerCase())
  const [usual] = surface === undefined ? [] : holdsNew(surface)
  return usual === undefined ? undefined : { kind: usual, external: false }
}

/** Why the kind of a new part is unknown, and how its line says it. */
function refusedWithoutKind(surface: NamedPart | undefined, title: string): string {
  if (surface === undefined) {
    return `say what ${title} is: (system), (external system) or (person); a container or a component is indented below the line it stands on`
  }
  const kinds = holdsNew(surface)
  if (kinds.length === 0) return `${surface.title} is ${kindName(surface)}, so nothing can stand on it`
  return `the parentheses start with what ${title} is, ${kinds.join(' or ')}, and its technology follows: (${kinds[0]}, TypeScript)`
}

/** Why a new part cannot stand at the top level, or undefined when it can. */
function refusedAtTop(title: string, kind: PartKind): string | undefined {
  return kind === 'actor' || kind === 'system' ? undefined : `${title} is ${kindName({ kind, external: false })}, and ${surfaceRules[kind]}`
}

/** Why a new part cannot stand on this surface, or undefined when it can. */
function refusedOn(surface: NamedPart, title: string, part: { kind: PartKind; external: boolean }, pageFilename: string): string | undefined {
  const { kind } = part
  if (!holdsNew(surface).includes(kind)) return `${title} is ${kindName(part)} and ${surface.title} is ${kindName(surface)}; ${surfaceRules[kind]}`
  if (surface.kind === 'group' && surface.parentId === null) return `the group ${surface.title} has no components yet, so the container of ${title} is unknown`
  // On a combined map the page belongs to one project and names the parts of all of them.
  const isOwn = surface.sourceFilename === undefined || surface.sourceFilename.split('/')[0] === pageFilename.split('/')[0]
  return isOwn ? undefined : `${surface.title} belongs to another project; plan ${title} in a draft of that project`
}

/** The part a line in bold plans on its surface, still without an id, or why it cannot stand there. */
export function plannedOn(
  surface: NamedPart | undefined, line: PartLine, pageFilename: string,
): { part: Omit<PlannedPart, 'id'> } | { refusal: string } {
  const title = line.name.text
  const [kindFact, ...technology] = line.facts
  const said = kindOf(kindFact, surface)
  if (said === undefined) return { refusal: refusedWithoutKind(surface, title) }
  const refusal = surface === undefined ? refusedAtTop(title, said.kind) : refusedOn(surface, title, said, pageFilename)
  if (refusal !== undefined) return { refusal }
  const inGroup = surface?.kind === 'group'
  return {
    part: {
      state: 'planned', ...said, title,
      ...(line.text === '' ? {} : { description: line.text }), overview: line.overview,
      ...(technology.length === 0 ? {} : { technology: technology.join(', ') }),
      parentId: inGroup ? surface.parentId : surface?.id ?? null, ...(inGroup ? { group: surface.id } : {}),
    },
  }
}

/** The id that follows from the name of a part, so its line does not have to give one. A group's starts with its container's. */
export function idFromName({ kind, title, parentId }: Pick<PlannedPart, 'kind' | 'title' | 'parentId'>): string {
  return kebabCase(kind === 'group' ? `${parentId}-${title}` : title)
}

/** The id of a part whose line gives none: the one it had before, the one its name gives, or a longer one. */
export function freePartId(
  part: Pick<PlannedPart, 'kind' | 'title' | 'parentId'>, before: string | undefined, draftId: string, taken: ReadonlyMap<string, string>,
): string {
  const wishes = [...before === undefined ? [] : [before], idFromName(part), kebabCase(`${part.parentId ?? draftId}-${part.title}`)]
  return firstFreeId(wishes, id => !taken.has(id) && !isReservedId(id))
}

/** Why the id that a line gives its new part cannot be used, or undefined when it can. */
export function refusedId(id: string, taken: ReadonlyMap<string, string>): string | undefined {
  if (!isArchitectureId(id) || isReservedId(id)) return `"${id}" cannot be an id; write lowercase words joined by hyphens`
  const holder = taken.get(id)
  return holder === undefined ? undefined : `the id "${id}" is taken: it is ${holder}`
}

/** The icon, color and tags that the frontmatter gives a part, and what is wrong with them. */
export function looksOf(page: DraftPage, id: string): { looks: Pick<PlannedPart, 'icon' | 'color' | 'tags'>; wrong: string[] } {
  const { [id]: icon } = page.icons
  const { [id]: color } = page.colors
  const { [id]: tags } = page.tags
  const wrong: string[] = []
  if (icon !== undefined && !isIconName(icon)) wrong.push(`"${String(icon)}" is no icon; groma edit --help lists them`)
  if (color !== undefined && !isColorName(color)) wrong.push(`"${String(color)}" is no color; groma edit --help lists them`)
  const isTagList = Array.isArray(tags) && tags.every(tag => typeof tag === 'string' && tag.trim() !== '')
  if (tags !== undefined && !isTagList) wrong.push(`the tags of ${id} are a list of words, such as [billing]`)
  return {
    looks: { ...(isIconName(icon) ? { icon } : {}), ...(isColorName(color) ? { color } : {}), ...(isTagList && tags.length > 0 ? { tags } : {}) },
    wrong,
  }
}
