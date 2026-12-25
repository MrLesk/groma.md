import { buildArchitectureModel } from '../architecture-model.ts'
import { draftRecordPath } from '../architecture-path.ts'
import { loadArchitecture } from '../architecture-reader.ts'
import type { StructuralResult } from '../curate.ts'
import { GromaFileSystem } from '../groma-filesystem.ts'
import { writeDocument } from '../markdown-emitter.ts'
import { firstFreeId, isArchitectureId, isReservedId, kebabCase } from '../naming.ts'
import { hasArchitectureBundle } from '../project-state.ts'
import { composeSupergraph, superprojectTreeIfConfigured } from '../supergraph.ts'
import type { ArchitectureDraft } from '../types.ts'
import { sameName, type CurrentParts } from './names.ts'
import { readDraftPage, type DraftPage } from './page.ts'
import { resolvePage } from './resolve.ts'
import { draftsIn, idsInUse, problemText, resolvePages, storedDrafts, type StoredDrafts } from './stored-drafts.ts'
import { draftPageText, draftPlanText } from './write-page.ts'

/** The drafts stored in this folder. A superproject's drafts name parts of all its projects. */
export async function openDrafts(repositoryRoot: string): Promise<StoredDrafts> {
  const tree = await superprojectTreeIfConfigured(repositoryRoot)
  if (tree !== undefined) return (await composeSupergraph(tree, { skipBrokenFlows: true })).rootDrafts
  const records = await loadArchitecture(repositoryRoot)
  return storedDrafts(records, buildArchitectureModel(records.documents))
}

export function hasDraftPage(repositoryRoot: string, id: string): boolean {
  return isArchitectureId(id) && GromaFileSystem.find(repositoryRoot)?.exists(`drafts/${id}.md`) === true
}

/** Drops a plan. Its page is all there is of it. */
export async function removeDraft(repositoryRoot: string, id: string): Promise<string> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  // The parts that groma 1.0.0 drafted have records of their own. Loading puts them on the page, so they go with it.
  if (hasArchitectureBundle(filesystem)) await loadArchitecture(repositoryRoot)
  await filesystem.removeSource(draftRecordPath(filesystem.sourceFilename(), id))
  return id
}

export async function writeDraft(repositoryRoot: string, draft: ArchitectureDraft, current: CurrentParts): Promise<void> {
  await writeDocument(repositoryRoot, draft.sourceFilename, draftPageText(draft, current))
}

/** The stored draft that a page replaces: the one with its id, or with its title when the page gives no id. */
function replacedBy(page: DraftPage, drafts: readonly ArchitectureDraft[]): ArchitectureDraft | undefined {
  return drafts.find(draft => page.id === undefined ? sameName(draft.title, page.title) : draft.id === page.id)
}

/** The id for a page that comes without one. A new part with the title of its draft gets the plain id: it outlives the plan. */
function newDraftId(page: DraftPage, inUse: ReadonlyMap<string, string>): string {
  const taken = new Set(inUse.keys())
  for (const { id, name } of page.parts) if (name.form === 'bold') taken.add(id ?? kebabCase(name.text))
  const names = [page.title, `${page.title} draft`].map(kebabCase)
  return page.id ?? firstFreeId(names, id => id !== '' && !taken.has(id) && !isReservedId(id))
}

/**
 * Stores a page that a person or an agent sends. It replaces the draft it names, and nothing is stored while a line
 * cannot be read. An approval holds only for the plan that was approved, whatever status the sent page has.
 */
export async function storeDraft(repositoryRoot: string, markdown: string): Promise<StructuralResult> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  const stored = await openDrafts(repositoryRoot)
  const { current } = stored
  const drafts = resolvePages(stored).map(resolved => resolved.draft)
  const { page } = readDraftPage(markdown)
  const previous = replacedBy(page, drafts)
  // The page takes over the ids of its stored version.
  const taken = idsInUse(stored, drafts.filter(draft => draft !== previous))
  const id = previous?.id ?? newDraftId(page, taken)
  const sourceFilename = draftRecordPath(filesystem.sourceFilename(), id)
  const { draft, problems } = resolvePage({ sourceFilename, markdown }, { current, taken, ...(previous === undefined ? {} : { previous }) })
  if (problems.length > 0) throw new Error(problemText(problems))
  const planned = draft.parts.flatMap(part => part.state === 'planned' ? part.id : [])
  if (planned.length > 0 && !hasArchitectureBundle(filesystem)) {
    throw new Error('This superproject has no architecture of its own. Plan new parts in a draft of one of its projects: groma --in <project> draft')
  }

  const approved = previous?.approved === true && draftPlanText(previous, current) === draftPlanText(draft, current)
  const text = draftPageText({ ...draft, approved }, current)
  const before = stored.records.find(record => record.sourceFilename === sourceFilename)?.markdown
  if (text !== before) await writeDocument(repositoryRoot, sourceFilename, text)
  return {
    id, affectedIds: planned, removed: [], replacements: [],
    created: before === undefined ? [sourceFilename] : [], changed: before === undefined || text === before ? [] : [sourceFilename],
  }
}

export interface ApproveDraftInput {
  id: string
  /** The `plan` of the draft the person read. Without it the approval is for the page as it is stored. */
  plan?: string
}

/** A person's yes to the whole page. */
export async function approveDraft(repositoryRoot: string, { id, plan }: ApproveDraftInput): Promise<StructuralResult> {
  const stored = await openDrafts(repositoryRoot)
  const draft = draftsIn(stored).find(candidate => candidate.id === id)
  if (draft === undefined) throw new Error(`unknown draft "${id}"`)
  if (draft.problem !== undefined) throw new Error(`the page of ${id} does not fit the architecture; correct it first\n${draft.problem}`)
  if (plan !== undefined && plan !== draft.plan) throw new Error('This draft changed after you opened it. Cancel, read it again, then approve it.')
  await writeDraft(repositoryRoot, { ...draft, approved: true }, stored.current)
  return { id, created: [], changed: [draft.sourceFilename], removed: [], affectedIds: [], replacements: [] }
}
