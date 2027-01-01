import { readDraftRecords } from './architecture-reader.ts'
import { currentParts } from './drafts/names.ts'
import { withPartIds } from './drafts/part-ids.ts'
import { draftsIn, recordHolders, type StoredDrafts } from './drafts/stored-drafts.ts'
import { resolveGroups } from './group-model.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import type { LoadedSlice } from './supergraph.ts'
import { readSuperprojectFlowDocuments } from './supergraph-flows.ts'
import { shownId, sliceQualifiedFile, sliceQualifiedId } from './supergraph-id.ts'
import { aliasedSuperElements, type LoadedSuperproject } from './supergraph-links.ts'
import type { AnnotatedRelationship, ArchitectureDraft, ArchitectureRecords, FilesystemAccessHandler } from './types.ts'

/*
 * Drafts on a combined map. A mounted project's drafts name the parts of that project. A superproject's drafts name
 * parts of every project it mounts, so they are read against the combined map, as its flows are.
 */

type DraftProject = Pick<LoadedSlice, 'key' | 'title' | 'domainTitle'>

/**
 * Connections and flow steps of a draft name the shown system where a shared reference replaces a hidden one. Parts
 * keep their own IDs, so crossing out a replaced system never marks the shared one as going away. An arrow whose
 * stored ends differ but that the replacement joins into one system is left out. A flow that loses a step stays
 * off the map in full.
 */
export function withShownEnds(draft: ArchitectureDraft, replacedBy: ReadonlyMap<string, string>): ArchitectureDraft {
  const shownArrows = <Arrow extends { source: string; target: string }>(arrows: readonly Arrow[]): Arrow[] =>
    arrows.flatMap(arrow => {
      const shown = { ...arrow, source: shownId(replacedBy, arrow.source), target: shownId(replacedBy, arrow.target) }
      return shown.source === shown.target && arrow.source !== arrow.target ? [] : [shown]
    })
  return {
    ...draft,
    connections: shownArrows(draft.connections),
    flows: draft.flows.flatMap(flow => {
      const steps = shownArrows(flow.steps)
      return steps.length === flow.steps.length ? [{ ...flow, steps }] : []
    }),
  }
}

/** Names a draft on the combined map after the project that stores its page. `shown` gives the map's id of each part. */
function qualifyDraft({ key, title, domainTitle }: DraftProject, draft: ArchitectureDraft, shown: (id: string) => string): ArchitectureDraft {
  return {
    ...withPartIds(draft, shown),
    id: sliceQualifiedId(key, draft.id),
    sourceFilename: sliceQualifiedFile(key, draft.sourceFilename),
    ...(key === 'root' ? {} : { project: { projectKey: key, projectTitle: title, ...(domainTitle === undefined ? {} : { domainTitle }) } }),
  }
}

/** The ids of the people a draft plans. The combined map shows a person once, under the same id in every project. */
function plannedPeople(draft: ArchitectureDraft): string[] {
  return draft.parts.flatMap(part => part.state === 'planned' && part.kind === 'actor' ? part.id : [])
}

/** The drafts of a mounted project that mounts none itself, already read against its own architecture. */
export function sliceDrafts(slice: LoadedSlice): ArchitectureDraft[] {
  const people = slice.model.elements.filter(element => element.kind === 'actor').map(element => element.id)
  return slice.model.drafts.map(draft => {
    const shared = new Set([...people, ...plannedPeople(draft)])
    return qualifyDraft(slice, draft, id => shared.has(id) ? id : sliceQualifiedId(slice.key, id))
  })
}

/** What a superproject stores itself. One without an architecture of its own still stores flows and drafts. */
export async function superprojectRecords(
  { key, root }: LoadedSuperproject, slices: readonly LoadedSlice[], onFilesystemAccess?: FilesystemAccessHandler,
): Promise<ArchitectureRecords> {
  const own = slices.find(slice => slice.key === key)
  if (own !== undefined) return own.records
  const filesystem = GromaFileSystem.find(root)
  if (filesystem === undefined) return { documents: [], flows: [], groups: [], drafts: [] }
  return {
    documents: [], groups: [],
    flows: await readSuperprojectFlowDocuments(filesystem, onFilesystemAccess),
    drafts: await readDraftRecords(filesystem, onFilesystemAccess),
  }
}

/** The pages a superproject stores. They are read against the combined map, with links relative to its folder. */
export function superprojectStoredDrafts(
  superproject: LoadedSuperproject,
  records: ArchitectureRecords,
  slices: readonly LoadedSlice[],
  relationships: readonly AnnotatedRelationship[],
): StoredDrafts {
  const own = slices.find(slice => slice.key === superproject.key)
  const ownModel = { elements: own?.rawElements ?? [], relationships: [] }
  const groups = resolveGroups(records.groups, ownModel).map(group => ({
    ...group,
    id: sliceQualifiedId(superproject.key, group.id),
    memberIds: group.memberIds.map(id => sliceQualifiedId(superproject.key, id)),
  }))
  return {
    records: records.drafts,
    holders: recordHolders(records, ownModel.elements),
    current: currentParts({
      elements: aliasedSuperElements(superproject.linkIndex),
      groups,
      relationships: relationships.map(({ source, target }) => ({ sourceId: source, targetId: target })),
    }),
  }
}

/** The drafts of a superproject. The parts that exist have the combined map's ids already; its new parts are its own. */
export function superprojectDrafts({ key }: LoadedSuperproject, slices: readonly LoadedSlice[], stored: StoredDrafts): ArchitectureDraft[] {
  const project: DraftProject = slices.find(slice => slice.key === key) ?? { key, title: key }
  return draftsIn(stored).map(draft => {
    const people = new Set(plannedPeople(draft))
    const planned = new Set(draft.parts.flatMap(part => part.state === 'planned' ? part.id : []))
    return qualifyDraft(project, draft, id => planned.has(id) && !people.has(id) ? sliceQualifiedId(key, id) : id)
  })
}
