import { parseMarkdown, parseFrontmatter } from 'comark'
import { renderFrontmatter } from 'comark/render'

import { GromaFileSystem } from './groma-filesystem.ts'
import { buildArchitectureModel, tagsOf } from './architecture-model.ts'
import { requireText } from './naming.ts'
import { parseTags } from './tags.ts'
import { DRAFT_TYPE, c4Type, requireGromaMapping } from './okf-profile.ts'
import type { ArchitectureDocument, C4Kind, CodeReference, ElementStatus } from './types.ts'

/** The document the reader would produce from this text, for validating a write before it reaches the file. */
export async function parsedDocument(sourceFilename: string, source: string): Promise<ArchitectureDocument> {
  const tree = await parseMarkdown(source)
  return { sourceFilename, body: parseFrontmatter(source).content, nodes: tree.nodes, frontmatter: tree.frontmatter } as ArchitectureDocument
}

/** Save must pass the same semantic validation as the next read before changing the file. */
export async function validateElementSource(documents: ArchitectureDocument[], sourceFilename: string, source: string): Promise<void> {
  const document = await parsedDocument(sourceFilename, source)
  buildArchitectureModel([...documents.filter(item => item.sourceFilename !== sourceFilename), document])
}

/** Comma-separated OKF tags to add to or remove from a record's current list. */
export interface TagChanges {
  addTags?: string
  removeTags?: string
}

/** Authored fields one edit applies to the current element document. */
export interface MeaningChanges extends TagChanges {
  title?: string
  overview?: string
  description?: string
  technology?: string
  /** Relative folder path to another Groma project (for an external system); empty text removes it. */
  project?: string
  /** A color name from src/colors.ts; empty text removes it. */
  color?: string
  /** An icon name from src/icons.ts; empty text removes it. */
  icon?: string
  draft?: string
}

/** Normal edits and structural edits apply authored meaning in the same way. */
export function withMeaning(source: string, input: MeaningChanges): string {
  if (input.title !== undefined) source = withTitle(source, requireText(input.title, '--title'))
  if (input.overview !== undefined) source = replaceLeadProse(source, input.overview)
  source = withDescription(source, input.description)
  if (input.technology !== undefined) source = withGromaField(source, 'technology', input.technology || undefined)
  if (input.project !== undefined) source = withGromaField(source, 'project', input.project || undefined)
  source = withTags(source, input)
  if (input.color !== undefined) source = withGromaField(source, 'color', input.color || undefined)
  if (input.icon !== undefined) source = withGromaField(source, 'icon', input.icon || undefined)
  if (input.draft !== undefined) source = withGromaField(source, 'draft', input.draft || undefined)
  return source
}

function normalizeNewlines(source: string): string {
  return source.replaceAll('\r\n', '\n')
}

function sourceWithFrontmatter(
  frontmatter: Record<string, unknown>,
  content: string,
): string {
  return `---\n${renderFrontmatter(frontmatter)}\n---${content}`
}

function documentParts(source: string): {
  content: string
  data: Record<string, unknown>
  frontmatterText: string
} {
  const normalized = normalizeNewlines(source)
  const parts = parseFrontmatter(normalized)
  if (!normalized.startsWith('---\n') || parts.frontmatterText === '') {
    throw new Error('document requires YAML frontmatter')
  }
  return parts
}

function withGromaChange(
  source: string,
  change: (groma: Record<string, unknown>) => void,
): string {
  const { content, data } = documentParts(source)
  const nextGroma = { ...requireGromaMapping(data, 'document') }
  change(nextGroma)
  return sourceWithFrontmatter({ ...data, groma: nextGroma }, content)
}

export function withGromaCode(source: string, code: CodeReference[]): string {
  return withGromaChange(source, groma => {
    if (code.length === 0) delete groma.code
    else groma.code = code
  })
}

export function withGromaField(
  source: string,
  field: 'id' | 'parent' | 'draft' | 'technology' | 'project' | 'color' | 'icon',
  value: string | undefined,
): string {
  return withGromaChange(source, groma => {
    if (value === undefined) delete groma[field]
    else groma[field] = value
  })
}

/** Removes the `group` field groma 0.7 wrote on a component; src/group-upgrade.ts turns it into a group record first. */
export function withoutGroupField(source: string): string {
  return withGromaChange(source, groma => {
    delete groma.group
  })
}

export function withTitle(source: string, title: string): string {
  const { content, data } = documentParts(source)
  return sourceWithFrontmatter({ ...data, title }, content)
}

/** Keep the document's tag order and append new tags in the order the author gave them. */
export function withTags(source: string, { addTags, removeTags }: TagChanges): string {
  if (addTags === undefined && removeTags === undefined) return source
  const added = parseTags(addTags ?? '')
  const removed = new Set(parseTags(removeTags ?? ''))
  const overlap = added.find(tag => removed.has(tag))
  if (overlap !== undefined) throw new Error(`cannot both add and remove tag "${overlap}"`)
  const { content, data } = documentParts(source)
  const carried = tagsOf(data.tags, 'document') ?? []
  const kept = carried.filter(tag => !removed.has(tag))
  const gained = added.filter(tag => !carried.includes(tag))
  const tags = [...kept, ...gained]
  const frontmatter: Record<string, unknown> = {}
  for (const [field, value] of Object.entries(data)) {
    if (field === 'tags') continue
    if (field === 'groma' && tags.length > 0) frontmatter.tags = tags
    frontmatter[field] = value
  }
  return sourceWithFrontmatter(frontmatter, content)
}

export function withStatus(source: string, status: ElementStatus): string {
  const { content, data } = documentParts(source)
  return sourceWithFrontmatter({ ...data, status }, content)
}

export function withDescription(
  source: string,
  description: string | undefined,
): string {
  if (description === undefined) return source
  const { content, data } = documentParts(source)
  const next = { ...data }
  if (description === '') delete next.description
  else next.description = description
  return sourceWithFrontmatter(next, content)
}

const nonProseBlock = '(?: {0,3}(?:#{1,6}[ \\t]|[-+*][ \\t]+'
  + '|\\d+[.)][ \\t]+|>[ \\t]?|```|~~~|\\|[ \\t]|<)| {4}\\S)'

function leadingProseEnd(content: string, start: number): number {
  const body = content.slice(start)
  if (new RegExp(`^${nonProseBlock}`).test(body)) return start
  const boundary = body.search(new RegExp(`\n[ \t]*\n(?=${nonProseBlock})`))
  return boundary === -1 ? content.length : start + boundary
}

export function replaceLeadProse(source: string, prose: string): string {
  const { content, frontmatterText } = documentParts(source)
  const bodyStart = content.search(/\S/)
  const start = bodyStart === -1 ? content.length : bodyStart
  const end = leadingProseEnd(content, start)
  const suffix = content.slice(end).trimStart()
  return `---\n${frontmatterText}\n---\n\n${prose.trim()}`
    + `${suffix === '' ? '\n' : `\n\n${suffix}`}`
}

export function renderArchitectureDocument(input: {
  id: string
  kind: C4Kind
  parent?: string | null
  technology?: string
  project?: string
  draft?: string
  name: string
  description?: string
  overview: string
  status: ElementStatus
  code?: CodeReference[]
}): string {
  const groma: Record<string, unknown> = { id: input.id }
  if (input.kind === 'container' || input.kind === 'component') {
    if (!input.parent) {
      throw new Error(`${input.kind} ${input.id} requires a parent`)
    }
    groma.parent = input.parent
  }
  if (input.technology !== undefined) groma.technology = input.technology
  if (input.project !== undefined) groma.project = input.project
  if (input.draft !== undefined) groma.draft = input.draft
  if ((input.code?.length ?? 0) > 0) groma.code = input.code
  const content = input.overview.trim() === '' ? '\n' : `\n\n${input.overview.trim()}\n`
  return sourceWithFrontmatter({
    type: c4Type(input.kind),
    title: input.name,
    ...(input.description === undefined ? {} : { description: input.description }),
    status: input.status,
    groma,
  }, content)
}

export function renderDraftDocument(input: {
  id: string
  title: string
  outcome: string
}): string {
  return sourceWithFrontmatter({
    type: DRAFT_TYPE,
    title: input.title,
    groma: { id: input.id },
  }, `\n\n${input.outcome.trim()}\n`)
}

export async function upsertCode(
  repositoryRoot: string,
  sourceFilename: string,
  code: CodeReference[],
): Promise<void> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  const source = await filesystem.readSource(sourceFilename)
  await filesystem.writeSource(sourceFilename, withGromaCode(source, code))
}

export async function writeDocument(
  repositoryRoot: string,
  sourceFilename: string,
  source: string,
): Promise<void> {
  await GromaFileSystem.open(repositoryRoot).writeSource(sourceFilename, source)
}

export async function readDocument(
  repositoryRoot: string,
  sourceFilename: string,
): Promise<string> {
  return GromaFileSystem.open(repositoryRoot).readSource(sourceFilename)
}

export async function removeDocument(
  repositoryRoot: string,
  sourceFilename: string,
): Promise<void> {
  await GromaFileSystem.open(repositoryRoot).removeSource(sourceFilename)
}
