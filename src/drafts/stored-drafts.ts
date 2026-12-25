import { resolveGroups } from '../group-model.ts'
import { requireGromaMapping } from '../okf-profile.ts'
import type { ArchitectureDraft, ArchitectureGroup, ArchitectureModel, ArchitectureRecords, DraftRecord } from '../types.ts'
import { currentParts, type CurrentParts } from './names.ts'
import type { PageProblem } from './page.ts'
import { draftIdOf, HELD_BY_DRAFT, resolvePage, type ResolvedPage } from './resolve.ts'
import { draftPlanText } from './write-page.ts'

/** The draft pages of a project and what they are read against. */
export interface StoredDrafts {
  /** The pages, in the order of their files. */
  records: readonly DraftRecord[]
  /** The parts that exist, which a draft can name. */
  current: CurrentParts
  /** The ids of the project's records, with what holds each, such as "a flow". A planned part has no record. */
  holders: ReadonlyMap<string, string>
}

export function recordHolders(records: ArchitectureRecords, elements: ArchitectureModel['elements']): Map<string, string> {
  const holders = new Map(elements.map(element => [element.id, 'an element']))
  for (const [holder, documents] of [['a flow', records.flows], ['a group', records.groups]] as const) {
    for (const document of documents) {
      const { id } = requireGromaMapping(document.frontmatter, document.sourceFilename)
      if (typeof id === 'string') holders.set(id, holder)
    }
  }
  for (const { sourceFilename } of records.drafts) {
    const id = draftIdOf(sourceFilename)
    if (!holders.has(id)) holders.set(id, HELD_BY_DRAFT)
  }
  return holders
}

export function storedDrafts(
  records: ArchitectureRecords, model: ArchitectureModel, groups: readonly ArchitectureGroup[] = resolveGroups(records.groups, model),
): StoredDrafts {
  return { records: records.drafts, current: currentParts({ ...model, groups }), holders: recordHolders(records, model.elements) }
}

/** The lines at fault, each with its number and the form that works. */
export function problemText(problems: readonly PageProblem[]): string {
  return problems.map(({ line, message }) => `line ${line}: ${message}`).join('\n')
}

function holdPlannedIds(inUse: Map<string, string>, { id, parts }: ArchitectureDraft): void {
  for (const part of parts) {
    if (part.state === 'planned' && !inUse.has(part.id)) inUse.set(part.id, `a part of the draft "${id}"`)
  }
}

/** Every id in use, with what holds it: the records of the project, and the parts that these drafts plan. */
export function idsInUse({ holders }: StoredDrafts, drafts: readonly ArchitectureDraft[]): Map<string, string> {
  const inUse = new Map(holders)
  for (const draft of drafts) holdPlannedIds(inUse, draft)
  return inUse
}

/**
 * Reads every page in the order of the files. An id belongs to the first page that plans it, so whoever reads the
 * drafts finds the same part under the same id.
 */
export function resolvePages(stored: StoredDrafts): ResolvedPage[] {
  const inUse = idsInUse(stored, [])
  return stored.records.map(record => {
    const page = resolvePage(record, { current: stored.current, taken: inUse })
    holdPlannedIds(inUse, page.draft)
    return page
  })
}

/** The drafts of a project. A page that does not fit keeps its title, says why, and plans nothing until it is corrected. */
export function draftsIn(stored: StoredDrafts): ArchitectureDraft[] {
  return resolvePages(stored).map(({ draft, problems }) => {
    const atFault = problems.filter(problem => !problem.tolerated)
    if (atFault.length > 0) return { ...draft, parts: [], connections: [], flows: [], places: {}, problem: problemText(atFault) }
    return { ...draft, plan: draftPlanText(draft, stored.current) }
  })
}
