import { relationshipTargetFilename } from '../architecture-markdown.ts'
import { kebabCase } from '../naming.ts'
import type { ArchitectureElement, ArchitectureGroup, ArchitectureRelationship, DraftPart, PartKind } from '../types.ts'
import type { PartName } from './page.ts'

/** A part that a line can name: one that exists, or one its page plans. */
export interface NamedPart {
  id: string
  title: string
  kind: PartKind
  external: boolean
  /** The system or container it stands on. */
  parentId: string | null
  group?: string
  /** The record of a part that exists. A planned part has none. */
  sourceFilename?: string
}

/** The parts and connections that exist. */
export interface CurrentArchitecture {
  elements: readonly Pick<ArchitectureElement, 'id' | 'kind' | 'title' | 'external' | 'parentId' | 'sourceFilename'>[]
  groups: readonly Pick<ArchitectureGroup, 'id' | 'title' | 'memberIds' | 'sourceFilename'>[]
  relationships: readonly Pick<ArchitectureRelationship, 'sourceId' | 'targetId'>[]
}

/** The same, ready to look up. */
export interface CurrentParts {
  byId: ReadonlyMap<string, NamedPart>
  byFilename: ReadonlyMap<string, NamedPart>
  connects(source: string, target: string): boolean
}

/** What the names on one page can mean. */
export interface PageNames {
  /** The file of the page. Its links are relative to it. */
  sourceFilename: string
  current: CurrentParts
  /** The parts this page asks for: its new ones, and those built since. */
  asked: Map<string, NamedPart>
  /** Every id in use, with what holds it, such as "a flow". */
  taken: Map<string, string>
}

const kindNames: Record<PartKind, string> = {
  actor: 'a person', system: 'a system', container: 'a container', component: 'a component', group: 'a group',
}

export function kindName({ kind, external }: Pick<NamedPart, 'kind' | 'external'>): string {
  return external ? 'an external system' : kindNames[kind]
}

export function pairOf(source: string, target: string): string {
  return `${source}\0${target}`
}

export function sameName(left: string, right: string): boolean {
  return kebabCase(left) === kebabCase(right)
}

export function currentParts({ elements, groups, relationships }: CurrentArchitecture): CurrentParts {
  const groupOf = new Map(groups.flatMap(group => group.memberIds.map(member => [member, group.id] as const)))
  const containerOf = new Map(elements.map(element => [element.id, element.parentId]))
  const parts: (NamedPart & { sourceFilename: string })[] = [
    ...elements.map(({ id, title, kind, external, parentId, sourceFilename }) => {
      const group = groupOf.get(id)
      return { id, title, kind, external, parentId, ...(group === undefined ? {} : { group }), sourceFilename }
    }),
    ...groups.map(({ id, title, memberIds, sourceFilename }) => (
      { id, title, kind: 'group' as const, external: false, parentId: containerOf.get(memberIds[0] ?? '') ?? null, sourceFilename }
    )),
  ]
  const connected = new Set(relationships.map(({ sourceId, targetId }) => pairOf(sourceId, targetId)))
  // On a combined map a person can have a record in several projects. The first one is the one links lead to.
  const byId = new Map<string, NamedPart>()
  for (const part of parts) if (!byId.has(part.id)) byId.set(part.id, part)
  return {
    byId,
    byFilename: new Map(parts.map(part => [part.sourceFilename, part])),
    connects: (source, target) => connected.has(pairOf(source, target)),
  }
}

/** The id or file a link leads to, as a person reads it. */
function linkTarget(href: string): string {
  try { return decodeURIComponent(href) } catch { return href }
}

/** The part a link leads to, by its id or by the file of its record. */
function linkedPart({ sourceFilename, current, asked }: PageNames, href: string): NamedPart | undefined {
  const target = linkTarget(href)
  return asked.get(target) ?? current.byId.get(target) ?? current.byFilename.get(relationshipTargetFilename(sourceFilename, href) ?? '')
}

function existingNamed({ current, asked }: PageNames, title: string): NamedPart[] {
  return [...current.byId.values()].filter(part => !asked.has(part.id) && sameName(part.title, title))
}

/** Every part a name can mean. Bold names a part the page asks for, and a plain name any part with that title. */
export function partsNamed(names: PageNames, { form, text, href }: PartName): NamedPart[] {
  const asked = [...names.asked.values()].filter(part => sameName(part.title, text))
  if (form === 'bold') return asked
  const one = form === 'link' ? linkedPart(names, href!) : names.asked.get(text) ?? names.current.byId.get(text)
  if (one !== undefined) return [one]
  return form === 'plain' ? [...asked, ...existingNamed(names, text)] : []
}

/** How a page names a part that exists. */
export function linkForm(part: Pick<NamedPart, 'id' | 'title'>): string {
  return `[${part.title}](${part.id})`
}

/** Why no part answers to a name, with the form that works where there is one. */
export function unknownPart(names: PageNames, name: PartName): string {
  const existing = existingNamed(names, name.text)
  if (name.form === 'bold' && existing.length > 0) {
    return `this page plans no part called ${name.text}; to name the one that exists, write ${existing.map(linkForm).join(' or ')}`
  }
  const target = name.form === 'link' ? linkTarget(name.href!) : name.text
  const holder = names.taken.get(target)
  if (holder !== undefined) return `"${target}" is ${holder}; a draft names its own parts and parts that exist`
  return name.form === 'link' ? `[${name.text}](${target}) leads to no part` : `no part is called "${target}"`
}

/** A component, a person and an external system connect to others. A surface does so only through what stands on it. */
export function canConnect({ kind, external }: Pick<NamedPart, 'kind' | 'external'>): boolean {
  return kind === 'component' || kind === 'actor' || external
}

/** A line that names a part that exists and says nothing about it: what matters is what stands on the part. */
export function isOnlySurface(part: DraftPart): boolean {
  return part.state === 'current' && part.change === undefined
}

/** Whether a part that exists stands on this surface, directly or on a part between them. */
export function reaches(part: NamedPart, surfaceId: string, current: CurrentParts): boolean {
  if (part.group === surfaceId || part.parentId === surfaceId) return true
  const parent = part.parentId === null ? undefined : current.byId.get(part.parentId)
  return parent !== undefined && reaches(parent, surfaceId, current)
}
