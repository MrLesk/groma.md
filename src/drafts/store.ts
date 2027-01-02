import { buildArchitectureModel } from '../architecture-model.ts'
import { draftRecordPath } from '../architecture-path.ts'
import { loadArchitecture, readDraftRecords } from '../architecture-reader.ts'
import { DraftConflict } from '../authoring-conflict.ts'
import type { StructuralResult } from '../curate.ts'
import { GromaFileSystem } from '../groma-filesystem.ts'
import { writeDocument } from '../markdown-emitter.ts'
import { firstFreeId, isArchitectureId, isReservedId, kebabCase } from '../naming.ts'
import { hasArchitectureBundle } from '../project-state.ts'
import { composeSupergraph, superprojectTreeIfConfigured } from '../supergraph.ts'
import type { ArchitectureDraft } from '../types.ts'
import { withBuiltParts, withStoredIds } from './drawn.ts'
import { isSamePlan, plannedPart } from './edit.ts'
import { sameName, type CurrentParts } from './names.ts'
import { readDraftPage, type DraftPage } from './page.ts'
import { namedPartIds } from './part-ids.ts'
import { resolvePage } from './resolve.ts'
import { draftsIn, idsInUse, problemText, resolvePages, storedDrafts, type StoredDrafts } from './stored-drafts.ts'
import { draftPageText, draftPlanText } from './write-page.ts'

/** The drafts stored in this folder. A superproject's drafts name parts of all its projects. */
export async function openDrafts(repositoryRoot: string, pendingUpgrades?: Array<() => Promise<void>>): Promise<StoredDrafts> {
  const tree = await superprojectTreeIfConfigured(repositoryRoot)
  if (tree !== undefined) return (await composeSupergraph(tree, { skipBrokenFlows: true, pendingUpgrades })).rootDrafts
  const records = await loadArchitecture(repositoryRoot, { pendingUpgrades })
  return storedDrafts(records, buildArchitectureModel(records.documents))
}

async function draftsForWrite(repositoryRoot: string) {
  const pendingUpgrades: Array<() => Promise<void>> = []
  const stored = await openDrafts(repositoryRoot, pendingUpgrades)
  return {
    ...stored,
    async saveUpgrades() {
      for (const save of pendingUpgrades) await save()
    },
  }
}

export function hasDraftPage(repositoryRoot: string, id: string): boolean {
  return isArchitectureId(id) && GromaFileSystem.find(repositoryRoot)?.exists(`drafts/${id}.md`) === true
}

/** Drops a plan. Its page is all there is of it. */
export async function removeDraft(repositoryRoot: string, id: string): Promise<string> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  const sourceFilename = pagePath(repositoryRoot, id)
  const pages = await readDraftRecords(filesystem)
  if (!pages.some(page => page.sourceFilename === sourceFilename)) throw new Error(`unknown draft "${id}"`)
  // The parts that groma 1.0.0 drafted have records of their own. Loading puts them on the page, so they go with it.
  if (hasArchitectureBundle(filesystem)) await loadArchitecture(repositoryRoot)
  await filesystem.removeSource(sourceFilename)
  return id
}

export async function writeDraft(repositoryRoot: string, draft: ArchitectureDraft, current: CurrentParts): Promise<void> {
  await writeDocument(repositoryRoot, draft.sourceFilename, draftPageText(draft, current))
}

/** The stored draft that a page replaces: the one with its id, or with its title when the page gives no id. */
function replacedBy(page: DraftPage, drafts: readonly ArchitectureDraft[]): ArchitectureDraft | undefined {
  return drafts.find(draft => page.id === undefined ? sameName(draft.title, page.title) : draft.id === page.id)
}

/** The id of a new draft. A new part with the title of its draft gets the plain id: it outlives the plan. */
function newDraftId(title: string, partIds: readonly string[], inUse: ReadonlyMap<string, string>): string {
  const names = [title, `${title} draft`].map(kebabCase)
  return firstFreeId(names, id => id !== '' && !inUse.has(id) && !partIds.includes(id) && !isReservedId(id))
}

/**
 * Writes the page of a draft. An approval holds only for the plan that was approved. The two plans are compared as they
 * are stored, so a page that only spaces its lines in another way stays approved.
 */
async function writePage(
  repositoryRoot: string, stored: Awaited<ReturnType<typeof draftsForWrite>>,
  draft: ArchitectureDraft, previous: ArchitectureDraft | undefined,
): Promise<StructuralResult> {
  const { records, current } = stored
  const { id, sourceFilename } = draft
  const planned = draft.parts.flatMap(part => part.state === 'planned' ? part.id : [])
  if (planned.length > 0 && !hasArchitectureBundle(GromaFileSystem.open(repositoryRoot))) {
    throw new Error('This superproject has no architecture of its own. Plan new parts in a draft of one of its projects: groma --in <project> draft')
  }
  const approved = previous?.approved === true && draftPlanText(previous, current) === draftPlanText(draft, current)
  const text = draftPageText({ ...draft, approved }, current)
  const before = records.find(record => record.sourceFilename === sourceFilename)?.markdown
  if (before === undefined) GromaFileSystem.open(repositoryRoot).requireVacant(sourceFilename)
  await stored.saveUpgrades()
  if (text !== before) await writeDocument(repositoryRoot, sourceFilename, text)
  return {
    id, affectedIds: planned, removed: [], replacements: [],
    created: before === undefined ? [sourceFilename] : [], changed: before === undefined || text === before ? [] : [sourceFilename],
  }
}

function pagePath(repositoryRoot: string, id: string): string {
  return draftRecordPath(GromaFileSystem.open(repositoryRoot).sourceFilename(), id)
}

/**
 * Stores a page that an agent or a person wrote. It replaces the draft it names, and nothing is stored while a line
 * cannot be read. Whether the page says it is approved does not count.
 */
export async function storeDraft(repositoryRoot: string, markdown: string): Promise<StructuralResult> {
  const stored = await draftsForWrite(repositoryRoot)
  const { current } = stored
  const drafts = resolvePages(stored).map(resolved => resolved.draft)
  const { page } = readDraftPage(markdown)
  const previous = replacedBy(page, drafts)
  // The page takes over the ids of its stored version.
  const taken = idsInUse(stored, drafts.filter(draft => draft !== previous))
  const partIds = page.parts.flatMap(({ id, name }) => name.form === 'bold' ? id ?? kebabCase(name.text) : [])
  const id = previous?.id ?? page.id ?? newDraftId(page.title, partIds, taken)
  const record = { sourceFilename: pagePath(repositoryRoot, id), markdown }
  const { draft, problems } = resolvePage(record, { current, taken, ...(previous === undefined ? {} : { previous }) })
  if (problems.length > 0) throw new Error(problemText(problems))
  return writePage(repositoryRoot, stored, draft, previous)
}

export interface StoreDrawingInput {
  /** What the person drew. A part that is new since the last Save has the id it got while it was drawn. */
  draft: ArchitectureDraft
  /** The stored draft that was opened for drawing. Without it the drawing is a new draft. */
  opened?: ArchitectureDraft
}

/** The stored version of the draft that was opened for drawing, unless its plan was changed since then. */
function storedVersion(opened: ArchitectureDraft, stored: StoredDrafts): ArchitectureDraft {
  const version = draftsIn(stored).find(draft => draft.id === opened.id)
  if (version === undefined || !isSamePlan(withBuiltParts(opened, version), version)) {
    throw new DraftConflict()
  }
  return version
}

/** The page of a drawing. While a person draws, a part that the drawing needs can leave the map. */
function drawingText(draft: ArchitectureDraft, current: CurrentParts): string {
  const missing = [...namedPartIds(draft)].find(id => !current.byId.has(id) && plannedPart(draft, id) === undefined)
  if (missing !== undefined) throw new Error(`"${missing}" is not on the map any more. Take away what stands on it or connects to it.`)
  return draftPageText(draft, current)
}

/** Stores what a person drew on the map: a new draft, or the next version of the one that was opened for it. */
export async function storeDrawing(repositoryRoot: string, { draft: drawn, opened }: StoreDrawingInput): Promise<StructuralResult> {
  const stored = await draftsForWrite(repositoryRoot)
  const { current } = stored
  const previous = opened === undefined ? undefined : storedVersion(opened, stored)
  const others = resolvePages(stored).map(({ draft }) => draft).filter(draft => draft.id !== previous?.id)
  if (others.some(other => sameName(other.title, drawn.title))) throw new Error(`There is a draft called ${drawn.title} already. Give this one another name.`)

  const taken = idsInUse(stored, others)
  const names = drawn.parts.flatMap(part => part.state === 'planned' ? kebabCase(part.title) : [])
  const id = previous?.id ?? newDraftId(drawn.title, names, taken)
  const sourceFilename = pagePath(repositoryRoot, id)
  const latest = previous === undefined ? drawn : withBuiltParts(drawn, previous)
  const drawing = withStoredIds({ ...latest, id, sourceFilename, otherFields: previous?.otherFields ?? {} }, taken)

  // Reading the page back checks a drawing by the rules for every page. The person who drew it has seen no lines.
  const { draft, problems } = resolvePage({ sourceFilename, markdown: drawingText(drawing, current) }, { current, taken })
  const atFault = problems.filter(problem => !problem.tolerated)
  if (atFault.length > 0) throw new Error(atFault.map(({ message }) => message).join('\n'))
  return writePage(repositoryRoot, stored, draft, previous)
}

export interface ApproveDraftInput {
  id: string
  /** The `plan` of the draft the person read. Without it the approval is for the page as it is stored. */
  plan?: string
}

/** A person's yes to the whole page. */
export async function approveDraft(repositoryRoot: string, { id, plan }: ApproveDraftInput): Promise<StructuralResult & { title: string }> {
  const stored = await draftsForWrite(repositoryRoot)
  const draft = draftsIn(stored).find(candidate => candidate.id === id)
  if (draft === undefined) throw new Error(`unknown draft "${id}"`)
  if (draft.problem !== undefined) throw new Error(`the page of ${id} does not fit the architecture; correct it first\n${draft.problem}`)
  if (plan !== undefined && plan !== draft.plan) throw new Error('This draft changed after you opened it. Cancel, read it again, then approve it.')
  await stored.saveUpgrades()
  await writeDraft(repositoryRoot, { ...draft, approved: true }, stored.current)
  return { id, title: draft.title, created: [], changed: [draft.sourceFilename], removed: [], affectedIds: [], replacements: [] }
}
