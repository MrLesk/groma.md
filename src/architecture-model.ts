import path from 'node:path'
import { elementOverview } from './architecture-markdown.ts'
import { isExternalPath } from './architecture-path.ts'
import { codeReferencesOf } from './code-reference.ts'
import { COLOR_NAMES, isColorName } from './colors.ts'
import { isIconName } from './icons.ts'
import { isArchitectureId, isReservedId, kebabCase } from './naming.ts'
import { DRAFT_TYPE, c4Kind, requireGromaMapping } from './okf-profile.ts'
import { storedConnections } from './relationship-markdown.ts'
import { sourceRelationships } from './source-relationships.ts'
import type {
  ArchitectureDocument,
  ArchitectureElement,
  ArchitectureModel,
  ArchitectureRecords,
  C4Kind,
  ElementStatus,
} from './types.ts'

export const expectedParentKinds = new Map<C4Kind, C4Kind>([
  ['container', 'system'],
  ['component', 'container'],
])
const rootKinds = new Set<C4Kind>(['actor', 'system'])
const statuses = new Set<string>(['draft', 'stable'])

export class ArchitectureModelError extends Error {
  readonly code: string
  readonly sourceFilename: string
  /** The problem, without the file name that `message` starts with. */
  readonly detail: string

  constructor(code: string, sourceFilename: string, detail: string) {
    super(`${sourceFilename}: ${detail}`)
    this.name = 'ArchitectureModelError'
    this.code = code
    this.sourceFilename = sourceFilename
    this.detail = detail
  }
}
function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) {
    return value
  }

  Object.freeze(value)
  for (const child of Object.values(value as Record<string, unknown>)) {
    deepFreeze(child)
  }

  return value
}

function compareStrings(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

function invalidElement(sourceFilename: string, message: string): never {
  throw new ArchitectureModelError('INVALID_ELEMENT', sourceFilename, message)
}

function validateGromaFields(groma: Record<string, unknown>, sourceFilename: string): void {
  const unknownFields = Object.keys(groma).filter(field => {
    return !['id', 'parent', 'technology', 'project', 'color', 'icon', 'code', 'draft'].includes(field)
  })
  if (unknownFields.length > 0) {
    invalidElement(sourceFilename, `unsupported groma field(s): ${unknownFields.join(', ')}`)
  }
}

function optionalText(
  value: unknown,
  field: 'description' | 'parent' | 'technology' | 'draft',
  sourceFilename: string,
): string | undefined {
  if (value === undefined) return undefined
  const permitsEmpty = field === 'description'
  if (typeof value !== 'string' || (!permitsEmpty && value.trim().length === 0)) {
    invalidElement(
      sourceFilename,
      permitsEmpty
        ? `${field} must be a string when present`
        : `${field} must be a non-empty string when present`,
    )
  }
  return value as string
}

/** OKF reads a field without a value the same as a field that is not there. */
function isAbsent(value: unknown): boolean {
  return value === undefined || value === null || value === ''
}

/** OKF `tags` is a top-level list of short strings. Text in its place is one tag, commas included, and an empty list means no tags. */
export function tagsOf(value: unknown, sourceFilename: string): string[] | undefined {
  if (isAbsent(value)) return undefined
  const tags = typeof value === 'string' ? [value] : value
  if (!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string' || tag.trim() === '')) {
    invalidElement(sourceFilename, 'tags must be a list of non-empty strings')
  }
  return tags.length === 0 ? undefined : [...tags]
}

/** Reads the optional map color and icon of an element or a group. `invalid` refuses an unknown name in the words of the calling reader. */
export function appearanceOf(
  groma: Record<string, unknown>, invalid: (message: string) => never,
): Pick<ArchitectureElement, 'color' | 'icon'> {
  const { color, icon } = groma
  if (color !== undefined && !isColorName(color)) invalid(`color must be one of ${COLOR_NAMES.join(', ')}`)
  if (icon !== undefined && !isIconName(icon)) invalid('icon must be one of the names groma edit --help lists')
  return {
    ...(color === undefined ? {} : { color }),
    ...(icon === undefined ? {} : { icon }),
  }
}

function requireId(value: unknown, sourceFilename: string, label: string): string {
  if (typeof value !== 'string' || !isArchitectureId(value)) {
    invalidElement(sourceFilename, `${label} requires a lowercase kebab-case stable id`)
  }
  return value as string
}

function requireTitle(value: unknown, sourceFilename: string, id: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    invalidElement(sourceFilename, `"${id}" requires a non-empty title`)
  }
  return value as string
}

/** The status of an element's document. OKF reads a missing status as stable. */
export function statusOf(frontmatter: Record<string, unknown>, sourceFilename: string): ElementStatus {
  const status = frontmatter.status
  if (isAbsent(status)) return 'stable'
  if (typeof status !== 'string' || !statuses.has(status)) {
    invalidElement(sourceFilename, 'status must be draft or stable')
  }
  return status as ElementStatus
}

function identityOf(
  document: ArchitectureDocument,
  groma: Record<string, unknown>,
): { id: string; kind: C4Kind; title: string; description?: string } {
  const { sourceFilename } = document
  const id = requireId(groma.id, sourceFilename, 'element')
  const kind = c4Kind(document.frontmatter.type)
  if (kind === undefined) {
    invalidElement(sourceFilename, `element "${id}" has unsupported type "${document.frontmatter.type}"`)
  }
  const title = requireTitle(document.frontmatter.title, sourceFilename, id)
  const description = optionalText(document.frontmatter.description, 'description', sourceFilename)
  return { id, kind, title, ...(description === undefined ? {} : { description }) }
}

function draftOf(groma: Record<string, unknown>, sourceFilename: string): string | undefined {
  const draft = optionalText(groma.draft, 'draft', sourceFilename)
  if (draft !== undefined && !isArchitectureId(draft)) {
    invalidElement(sourceFilename, 'draft must name a draft record by its kebab-case id')
  }
  return draft
}

function externalProjectOf(
  groma: Record<string, unknown>,
  external: boolean,
  sourceFilename: string,
): string | undefined {
  if (groma.project === undefined) return undefined
  if (!external) invalidElement(sourceFilename, 'groma.project is only valid on an external system')
  if (typeof groma.project !== 'string' || groma.project.trim() === '') {
    invalidElement(sourceFilename, 'project must be a non-empty relative path when present')
  }
  const [folder = '', targetId, extra] = groma.project.trim().split('#')
  if (folder === '' || path.isAbsolute(folder) || extra !== undefined || (targetId !== undefined && !isArchitectureId(targetId))) {
    invalidElement(sourceFilename, 'project must be a relative folder path, optionally followed by #<system-id>')
  }
  return groma.project.trim()
}

function documentToElement(document: ArchitectureDocument): ArchitectureElement {
  const { sourceFilename } = document
  const groma = requireGromaMapping(document.frontmatter, sourceFilename)
  validateGromaFields(groma, sourceFilename)
  const { id, kind, title, description } = identityOf(document, groma)
  const external = isExternalPath(sourceFilename)
  if (external && kind !== 'system') {
    invalidElement(sourceFilename, `only a system can live under externals/, but "${id}" is a ${kind}`)
  }
  const parent = optionalText(groma.parent, 'parent', sourceFilename)
  const technology = optionalText(groma.technology, 'technology', sourceFilename)
  const project = externalProjectOf(groma, external, sourceFilename)
  const tags = tagsOf(document.frontmatter.tags, sourceFilename)
  const appearance = appearanceOf(groma, message => invalidElement(sourceFilename, message))
  const draft = draftOf(groma, sourceFilename)

  return {
    id,
    kind,
    title,
    ...(description === undefined ? {} : { description }),
    overview: elementOverview(document, (code, filename, message) => {
      throw new ArchitectureModelError(code, filename, message)
    }),
    parentId: parent ?? null,
    external,
    ...(project === undefined ? {} : { project }),
    ...(technology === undefined ? {} : { technology }),
    ...(tags === undefined ? {} : { tags }),
    ...appearance,
    code: codeReferencesOf(groma.code, kind, message => {
      throw new ArchitectureModelError('INVALID_ELEMENT', sourceFilename, message)
    }),
    status: statusOf(document.frontmatter, sourceFilename),
    ...(draft === undefined ? {} : { draft }),
    sourceFilename,
  }
}

/** A person places new software under its expected parent. Only scanning may leave a component directly under a system. */
export function resolveParent(
  elements: readonly ArchitectureElement[],
  kind: C4Kind,
  parentId: string | undefined,
): ArchitectureElement | undefined {
  const expectedParentKind = expectedParentKinds.get(kind)
  if (expectedParentKind === undefined) {
    if (parentId !== undefined) throw new Error('--parent is forbidden for a system')
    return undefined
  }
  if (parentId === undefined) throw new Error(`--parent is required for a ${kind}`)
  const parent = elements.find(element => element.id === parentId)
  if (parent === undefined) throw new Error(`unknown parent "${parentId}"`)
  if (parent.kind !== expectedParentKind) {
    throw new Error(
      `${kind} requires a ${expectedParentKind} parent, but "${parentId}" is a ${parent.kind}`,
    )
  }
  if (parent.external) throw new Error(`"${parentId}" is external and has no containers`)
  return parent
}

function acceptsParent(element: ArchitectureElement, parent: ArchitectureElement): boolean {
  // A system parent records known system ownership while the component's container is unidentified.
  return parent.kind === expectedParentKinds.get(element.kind)
    || (element.kind === 'component' && parent.kind === 'system')
}

function validateContainment(
  elements: ArchitectureElement[],
  elementsById: Map<string, ArchitectureElement>,
): void {
  for (const element of elements) {
    if (rootKinds.has(element.kind)) {
      if (element.parentId !== null) {
        throw new ArchitectureModelError(
          'INVALID_PARENT',
          element.sourceFilename,
          `${element.kind} "${element.id}" cannot declare a parent`,
        )
      }
      continue
    }

    const expectedParentKind = expectedParentKinds.get(element.kind)
    if (element.parentId === null) {
      throw new ArchitectureModelError(
        'INVALID_PARENT',
        element.sourceFilename,
        `${element.kind} "${element.id}" requires a ${expectedParentKind} parent id`,
      )
    }

    const parent = elementsById.get(element.parentId)
    if (!parent) {
      throw new ArchitectureModelError(
        'UNKNOWN_PARENT_ID',
        element.sourceFilename,
        `unknown parent id "${element.parentId}"`,
      )
    }
    if (!acceptsParent(element, parent)) {
      throw new ArchitectureModelError(
        'INVALID_PARENT',
        element.sourceFilename,
        `${element.kind} "${element.id}" requires a ${expectedParentKind} parent, `
        + `but "${element.parentId}" has kind "${parent.kind}"`,
      )
    }
    if (parent.external) {
      throw new ArchitectureModelError(
        'INVALID_PARENT',
        element.sourceFilename,
        `${element.kind} "${element.id}" cannot live inside external system "${parent.id}"`,
      )
    }
  }
}

/** The path below the Groma directory, whichever of groma/ or .groma/ holds it. */
function relativeToGromaRoot(sourceFilename: string): string {
  return sourceFilename.split('/').slice(1).join('/')
}

function validateElementLocation(element: ArchitectureElement): void {
  const relative = relativeToGromaRoot(element.sourceFilename)
  const patterns: Record<C4Kind, RegExp> = {
    actor: /^actors\/[^/]+\.md$/,
    system: element.external ? /^externals\/[^/]+\.md$/ : /^systems\/[^/]+\/system\.md$/,
    container: /^systems\/[^/]+\/containers\/[^/]+\/container\.md$/,
    component: /^systems\/[^/]+\/(?:containers\/[^/]+\/)?components\/[^/]+\.md$/,
  }
  if (!patterns[element.kind].test(relative)) {
    throw new ArchitectureModelError(
      'INVALID_ELEMENT_LOCATION',
      element.sourceFilename,
      `${element.kind} "${element.id}" is not stored at its canonical C4 path`,
    )
  }
}

export function buildArchitectureModel(
  sourceDocuments: readonly ArchitectureDocument[],
): ArchitectureModel {
  const documents = [...sourceDocuments]
    .sort((left, right) => compareStrings(left.sourceFilename, right.sourceFilename))
  const elements: ArchitectureElement[] = []
  const elementsById = new Map<string, ArchitectureElement>()

  for (const document of documents) {
    const element = documentToElement(document)
    validateElementLocation(element)
    const first = elementsById.get(element.id)

    if (first) {
      throw new ArchitectureModelError(
        'DUPLICATE_ID',
        element.sourceFilename,
        `duplicate id "${element.id}" (already declared by ${first.sourceFilename})`,
      )
    }

    elements.push(element)
    elementsById.set(element.id, element)
  }

  validateContainment(elements, elementsById)
  elements.sort((left, right) => compareStrings(left.id, right.id))

  return deepFreeze({
    elements,
    relationships: sourceRelationships(elements, storedConnections(
      documents,
      elements,
      (code, filename, message) => {
        throw new ArchitectureModelError(code, filename, message)
      },
    )),
  })
}

/** A draft record: the outcome people are drafting toward, named by the tag on its elements. */
export interface DraftRecord {
  id: string
  title: string
  outcome: string
  sourceFilename: string
}

export function draftRecordOf(document: ArchitectureDocument): DraftRecord {
  const { sourceFilename } = document
  const invalid = (message: string): never => {
    throw new ArchitectureModelError('INVALID_DRAFT', sourceFilename, message)
  }
  if (document.frontmatter.type !== DRAFT_TYPE) invalid(`draft record requires type "${DRAFT_TYPE}"`)
  const groma = requireGromaMapping(document.frontmatter, sourceFilename)
  const id = requireId(groma.id, sourceFilename, 'draft record')
  if (relativeToGromaRoot(sourceFilename) !== `drafts/${id}.md`) {
    invalid(`draft record "${id}" must be stored at drafts/${id}.md`)
  }
  return {
    id,
    title: requireTitle(document.frontmatter.title, sourceFilename, id),
    outcome: elementOverview(document, (_code, _filename, message) => invalid(message)),
    sourceFilename,
  }
}

/** The draft a writer may point at: one whose record exists. */
export function requireDraftRecord(records: ArchitectureRecords, draft: string): string {
  if (!records.drafts.some(document => draftRecordOf(document).id === draft)) {
    throw new Error(`unknown draft "${draft}"`)
  }
  return draft
}

/** Flows, groups and draft records share the id space of elements: each of their ids, with the kind of record that holds it. */
export function otherRecordIds(records: ArchitectureRecords): Map<string, 'flow' | 'group' | 'draft'> {
  const holders = new Map<string, 'flow' | 'group' | 'draft'>()
  const kinds = [['flow', records.flows], ['group', records.groups], ['draft', records.drafts]] as const
  for (const [kind, documents] of kinds) {
    for (const document of documents) {
      const id = requireGromaMapping(document.frontmatter, document.sourceFilename).id
      if (typeof id === 'string') holders.set(id, kind)
    }
  }
  return holders
}

/** Why a new record cannot take this id: an element, flow, group or draft record holds it, or it is reserved. */
export function idConflict(records: ArchitectureRecords, model: ArchitectureModel, id: string): string | undefined {
  if (model.elements.some(element => element.id === id)) return `id "${id}" already exists`
  const holder = otherRecordIds(records).get(id)
  if (holder !== undefined) return `id "${id}" already names a ${holder}`
  if (isReservedId(id)) return `"${id}" is reserved for a Groma document or command`
  return undefined
}

/** The kebab id a new name gets, provided nothing else has it (see idConflict). */
export function freeId(records: ArchitectureRecords, model: ArchitectureModel, name: string): string {
  const id = kebabCase(name)
  if (id === '') throw new Error('name must contain a letter or a digit')
  const conflict = idConflict(records, model, id)
  if (conflict !== undefined) throw new Error(conflict)
  return id
}
