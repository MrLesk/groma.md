import { parseFrontmatter } from 'comark/plugins/frontmatter'

import { sectionOfEachLine } from '../architecture-markdown.ts'
import { buildArchitectureModel } from '../architecture-model.ts'
import { draftRecordPath } from '../architecture-path.ts'
import { withMovedLinks } from '../curate-rename.ts'
import { GromaFileSystem } from '../groma-filesystem.ts'
import { groupContext, leavingWrites, type GroupContext } from '../group.ts'
import { parsedDocument, recordText, removeDocument, withoutDraftMarks, writeDocument } from '../markdown-emitter.ts'
import { withoutRelationshipSections, withStoredRelationships } from '../relationship-storage.ts'
import { sourceIndex } from '../source-index.ts'
import type {
  ArchitectureDocument, ArchitectureDraft, ArchitectureElement, ArchitectureFlow, ArchitectureGroup, ArchitectureRecords, DraftPart,
  DraftRecord, PlannedPart, RelationshipConnection,
} from '../types.ts'
import { currentParts, sameName, type CurrentParts } from './names.ts'
import { DRAFT_ROWS, isOldForm, oldArrows, oldDraftOf, onlyPlanned, type OldArrows } from './old-records.ts'
import { resolvePage } from './resolve.ts'
import { recordHolders, type StoredDrafts } from './stored-drafts.ts'
import { draftPageText } from './write-page.ts'

/** The page for planned parts and connections of which the old records name no draft. */
export const UNNAMED_DRAFT = { id: 'drafted-parts', title: 'Drafted parts' }

export function withoutDraftRows(source: string): string {
  const lines = source.replaceAll('\r\n', '\n').split('\n')
  const sections = sectionOfEachLine(lines)
  return `${lines.filter((_, index) => sections[index] !== `## ${DRAFT_ROWS}`).join('\n').trimEnd()}\n`
}

/** The old records as they lead to pages. */
class OldDrafts {
  readonly context: GroupContext
  readonly documents: ReadonlyMap<string, ArchitectureDocument>
  /** The parts that become lines of a page. Their documents go. */
  readonly planned: ReadonlySet<string>
  readonly arrows: OldArrows
  /** The page of each planned part, and of each part that exists and names a draft. */
  readonly pageOf = new Map<string, string>()

  constructor(repositoryRoot: string, records: ArchitectureRecords) {
    const model = buildArchitectureModel(records.documents)
    const byFilename = new Map(records.documents.map(document => [document.sourceFilename, document]))
    this.context = groupContext(repositoryRoot, records, model)
    this.documents = new Map(model.elements.map(({ id, sourceFilename }) => [id, byFilename.get(sourceFilename)!]))
    this.planned = onlyPlanned(model, this.documents)
    this.arrows = oldArrows(records, model, this.planned)
    for (const element of model.elements) {
      const page = this.pageFor(element)
      if (page !== undefined) this.pageOf.set(element.id, page)
    }
  }

  private pageFor({ id, parentId }: ArchitectureElement): string | undefined {
    if (!this.planned.has(id)) return oldDraftOf(this.documents.get(id)!)
    // A page indents a new part below its surface, so a planned surface keeps everything on it on one page.
    const surface = this.planned.has(parentId ?? '') ? this.context.model.elements.find(element => element.id === parentId) : undefined
    return surface === undefined ? oldDraftOf(this.documents.get(id)!) ?? UNNAMED_DRAFT.id : this.pageFor(surface)
  }

  /** The page that can name all these parts, or the first of several pages when none can. */
  pageNaming(ids: readonly string[]): { id: string; namesAll: boolean } {
    const planning = new Set(ids.filter(id => this.planned.has(id)).map(id => this.pageOf.get(id)!))
    const [first] = [...planning, ...ids.flatMap(id => this.pageOf.get(id) ?? []), UNNAMED_DRAFT.id]
    return { id: first!, namesAll: planning.size < 2 }
  }

  /** A group with none but planned members is planned with them. */
  isPlannedGroup({ memberIds }: ArchitectureGroup): boolean {
    return memberIds.length > 0 && memberIds.every(id => this.planned.has(id))
  }

  /** What exists, as the pages name it. */
  current(): CurrentParts {
    const { model, groups } = this.context
    const exists = (id: string): boolean => !this.planned.has(id)
    return currentParts({
      elements: model.elements.filter(element => exists(element.id)),
      groups: groups.filter(group => !this.isPlannedGroup(group)).map(group => ({ ...group, memberIds: group.memberIds.filter(exists) })),
      relationships: model.relationships,
    })
  }
}

/** The page that old records move to: the one stored in this file, or a new one. */
export function pageForOldRecords(id: string, repositoryRoot: string, { records, current, holders }: StoredDrafts): ArchitectureDraft {
  const sourceFilename = draftRecordPath(GromaFileSystem.open(repositoryRoot).sourceFilename(), id)
  const stored = records.find(record => record.sourceFilename === sourceFilename)
  const markdown = stored === undefined ? `---\ntitle: ${id === UNNAMED_DRAFT.id ? UNNAMED_DRAFT.title : id}\n---\n` : withoutPageHeadings(stored)
  return resolvePage({ sourceFilename, markdown }, { current, taken: holders }).draft
}

/** Puts a planned connection on a page. Where the page cannot name an end, the connection stays as text. */
export function addOldRow(
  page: ArchitectureDraft, { source, target, description, technology }: RelationshipConnection,
  from: ArchitectureElement | undefined, to: ArchitectureElement | undefined, namesBoth = true,
): void {
  if (from === undefined || to === undefined || from === to || !namesBoth) {
    addText(page, `A planned connection without a place here: ${from?.title ?? source} → ${to?.title ?? target} (${technology}): ${description}`)
    return
  }
  const same = page.connections.find(connection => connection.source === from.id && connection.target === to.id)
  if (same === undefined) page.connections.push({ source: from.id, target: to.id, description, technology })
  else {
    same.description = joined(same.description, description, '; ')
    same.technology = joined(same.technology, technology, ', ')
  }
}

/** Puts what the old records say on the pages. What a page says already stays, so a conversion that was stopped goes on. */
class PageBuilder {
  readonly pages = new Map<string, ArchitectureDraft>()
  readonly old: OldDrafts
  readonly current: CurrentParts

  constructor(old: OldDrafts) {
    this.old = old
    this.current = old.current()
    const { groups, model } = old.context
    for (const group of groups) if (old.isPlannedGroup(group)) this.addPlannedGroup(group)
    for (const element of model.elements) this.addElement(element)
    for (const row of old.arrows.rows) this.addRow(row)
    for (const flow of old.arrows.flows) this.addFlow(flow)
  }

  /** The stored page with this id, or a new one. */
  private page(id: string): ArchitectureDraft {
    const open = this.pages.get(id)
    if (open !== undefined) return open
    const { context: { repositoryRoot, records, model }, planned } = this.old
    const holders = recordHolders(records, model.elements.filter(element => !planned.has(element.id)))
    const page = pageForOldRecords(id, repositoryRoot, { records: records.drafts, current: this.current, holders })
    this.pages.set(id, page)
    return page
  }

  private addPart(page: ArchitectureDraft, part: Exclude<DraftPart, { state: 'gone' }>): void {
    if (!page.parts.some(other => other.state !== 'gone' && other.id === part.id)) page.parts.push(part)
  }

  private addElement(element: ArchitectureElement): void {
    const { pageOf, planned, documents } = this.old
    const pageId = pageOf.get(element.id)
    if (pageId === undefined) return
    const page = this.page(pageId)
    if (planned.has(element.id)) {
      this.addPart(page, this.plannedElement(element, page))
      return
    }
    const wasDrafted = documents.get(element.id)!.frontmatter.status === 'draft'
    this.addPart(page, { state: wasDrafted ? 'built' : 'current', id: element.id })
  }

  private plannedElement(element: ArchitectureElement, page: ArchitectureDraft): PlannedPart {
    const { id, kind, external, title, parentId, technology, tags, color, icon, sourceFilename } = element
    const body = withoutRelationshipSections(withoutDraftRows(this.old.documents.get(id)!.body))
    const overview = withMovedLinks(body, sourceFilename, new Map(), page.sourceFilename).trim()
    // The old form asked for an overview and not for a description, so most have their one sentence there.
    const description = element.description ?? (overview === '' || overview.includes('\n') ? undefined : overview)
    const group = this.old.context.groups.find(({ memberIds }) => memberIds.includes(id))
    const onPage = group !== undefined && (this.current.byId.has(group.id) || page.parts.some(part => part.state === 'planned' && part.id === group.id))
    return {
      state: 'planned', id, kind, external, title, parentId, overview: description === overview ? '' : overview,
      ...(description === undefined ? {} : { description }), ...(technology === undefined ? {} : { technology }),
      ...(onPage ? { group: group.id } : {}), ...(tags === undefined ? {} : { tags }),
      ...(color === undefined ? {} : { color }), ...(icon === undefined ? {} : { icon }),
    }
  }

  private addPlannedGroup({ memberIds, sourceFilename: _, ...group }: ArchitectureGroup): void {
    const first = this.old.context.model.elements.find(element => element.id === memberIds[0])!
    this.addPart(this.page(this.old.pageOf.get(first.id)!), { ...group, state: 'planned', kind: 'group', external: false, parentId: first.parentId })
  }

  private addRow(row: OldArrows['rows'][number]): void {
    const index = sourceIndex(this.old.context.model.elements)
    const [from, to] = [index.resolve(row.source), index.resolve(row.target)]
    const { id, namesAll } = this.old.pageNaming([from, to].flatMap(end => end?.id ?? []))
    addOldRow(this.page(id), row, from, to, namesAll)
  }

  private addFlow({ title, description, tags = [], overview, steps }: ArchitectureFlow): void {
    const { id, namesAll } = this.old.pageNaming(steps.flatMap(({ source, target }) => [source, target]))
    const page = this.page(id)
    const text = [description, overview, tags.length === 0 ? undefined : `Tags: ${tags.join(', ')}`].filter(part => part !== undefined).join('\n\n')
    if (page.flows.some(flow => sameName(flow.title, title))) return
    if (namesAll) {
      page.flows.push({ title, overview: text, steps: steps.map(({ source, target, action }) => ({ source, target, action })) })
      return
    }
    const titleOf = (part: string): string => this.old.context.model.elements.find(element => element.id === part)!.title
    const lines = steps.map(({ source, target, action }, index) => `${index + 1}. ${titleOf(source)} → ${titleOf(target)}: ${action}`)
    addText(page, [`### ${title}`, text, lines.join('\n')].join('\n\n'))
  }
}

/** An old record is all text. A heading in it that a page would read as a list of parts becomes a lower one. */
function withoutPageHeadings({ markdown }: DraftRecord): string {
  const isPage = parseFrontmatter(markdown).data.status !== undefined
  return isPage ? markdown : markdown.replace(/^## +(?=(?:parts|connections)\s*$|flow:)/gim, '### ')
}

function addText(page: ArchitectureDraft, text: string): void {
  if (!page.outcome.includes(text)) page.outcome = `${page.outcome}\n\n${text}`.trim()
}

function joined(text: string, more: string, separator: string): string {
  return text.includes(more) ? text : `${text}${separator}${more}`
}

function isComplete({ parts, connections }: ArchitectureDraft): boolean {
  return connections.length === 0 && parts.every(part => part.state !== 'planned')
}

function convertedPages(old: OldDrafts): DraftRecord[] {
  const { pages, current } = new PageBuilder(old)
  return [...pages.values()].map(page => ({
    sourceFilename: page.sourceFilename, markdown: draftPageText({ ...page, approved: page.approved || isComplete(page) }, current),
  }))
}

/** The documents of the parts that exist, without what the old form kept in them. */
async function remainingDocuments({ context, documents, planned, arrows }: OldDrafts): Promise<ArchitectureDocument[]> {
  const byId = new Map(context.model.elements.map(element => [element.id, element]))
  const remaining = context.model.elements.filter(element => !planned.has(element.id))
  return Promise.all(remaining.map(async ({ id, sourceFilename }) => {
    const document = documents.get(id)!
    if (!isOldForm(document) && !arrows.rows.some(row => row.document === sourceFilename)) return document
    const source = withoutDraftMarks(withoutDraftRows(await recordText(context.repositoryRoot, document)))
    const markdown = withStoredRelationships(source, sourceFilename, arrows.staying.filter(row => row.document === sourceFilename), byId)
    return { ...await parsedDocument(sourceFilename, markdown), markdown }
  }))
}

/** The groups with a member that exists, without their planned members. */
async function remainingGroups({ context, planned }: OldDrafts, emptied: ReadonlySet<string>): Promise<ArchitectureDocument[]> {
  const left = new Map((await leavingWrites(context, [...planned])).map(({ sourceFilename, source }) => [sourceFilename, source]))
  return Promise.all(context.records.groups.filter(group => !emptied.has(group.sourceFilename)).map(async group => {
    const markdown = left.get(group.sourceFilename)
    return markdown === undefined ? group : { ...await parsedDocument(group.sourceFilename, markdown), markdown }
  }))
}

/** Reads the old form as draft pages. An architecture write also saves them. */
export async function upgradeDraftFiles(repositoryRoot: string, records: ArchitectureRecords, persist: boolean): Promise<ArchitectureRecords> {
  if (!records.documents.some(isOldForm)) return records
  const old = new OldDrafts(repositoryRoot, records)
  const { context, planned, arrows } = old
  const movedFlows = new Set(arrows.flows.map(flow => flow.sourceFilename))
  const emptiedGroups = new Set(context.groups.filter(group => old.isPlannedGroup(group)).map(group => group.sourceFilename))
  const pages = convertedPages(old)
  const documents = await remainingDocuments(old)
  const groups = await remainingGroups(old, emptiedGroups)

  if (persist) {
    const filesystem = GromaFileSystem.open(repositoryRoot)
    for (const page of pages) {
      const exists = records.drafts.some(record => record.sourceFilename === page.sourceFilename)
      if (!exists) filesystem.requireVacant(page.sourceFilename)
    }
    const write = async (written: readonly { sourceFilename: string; markdown?: string }[]): Promise<void> => {
      for (const { sourceFilename, markdown } of written) {
        if (markdown !== undefined) await writeDocument(repositoryRoot, sourceFilename, markdown)
      }
    }
    const remove = async (filenames: Iterable<string>): Promise<void> => {
      for (const filename of filenames) await removeDocument(repositoryRoot, filename)
    }
    const plannedDocuments = context.model.elements.filter(element => planned.has(element.id)).map(element => element.sourceFilename)
    // Every step leaves records that load, so the next write can finish a conversion that was stopped. The pages come
    // first, a flow goes before the relationships it leads over, and a part goes before its surface.
    await write(pages)
    await remove(movedFlows)
    await write([...documents, ...groups])
    await remove(emptiedGroups)
    await remove(plannedDocuments.sort((one, other) => other.split('/').length - one.split('/').length))
  }
  const converted = new Set(pages.map(page => page.sourceFilename))
  return {
    documents, groups, flows: records.flows.filter(flow => !movedFlows.has(flow.sourceFilename)),
    drafts: [...records.drafts.filter(record => !converted.has(record.sourceFilename)), ...pages]
      .sort((one, other) => one.sourceFilename.localeCompare(other.sourceFilename)),
  }
}
