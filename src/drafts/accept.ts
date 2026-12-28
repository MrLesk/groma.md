import { buildArchitectureModel } from '../architecture-model.ts'
import { architectureElementPath } from '../architecture-path.ts'
import { loadArchitecture } from '../architecture-reader.ts'
import { applyRewrites, requireLoadableResult, requireUncurated, type StructuralResult } from '../curate.ts'
import { linkWrites, withMovedLinks } from '../curate-rename.ts'
import { relocated, requireElement, type CurationContext, type DocumentWrite } from '../curate-rewrites.ts'
import { GromaFileSystem } from '../groma-filesystem.ts'
import { assignGroup, createPlannedGroup, groupContext, leavingWrites } from '../group.ts'
import { parsedDocument, renderArchitectureDocument, withMeaning } from '../markdown-emitter.ts'
import { relinkElement } from '../relink.ts'
import type { ArchitectureDraft, ArchitectureElement, PlannedElement, PlannedPart } from '../types.ts'
import { kindName } from './names.ts'
import { namedPartIds } from './part-ids.ts'
import { openDrafts, writeDraft } from './store.ts'
import { draftsIn, type StoredDrafts } from './stored-drafts.ts'
import { componentOf, takenCode, type TakenOver } from './take-code.ts'

/*
 * Turns a planned part into a part that exists. The part gets a record with the id, name, text, look and surface of
 * the plan, what the scan found for it moves into that record, and its line on the page says (built).
 */

export interface AcceptInput {
  /** The id of the planned part. */
  id: string
  /** What the scan found for it: source files or the ids of found parts. */
  found?: readonly string[]
}

function plannedPart(stored: StoredDrafts, id: string): { draft: ArchitectureDraft; part: PlannedPart } {
  const drafts = draftsIn(stored)
  for (const draft of drafts) {
    const part = draft.parts.find(candidate => candidate.state === 'planned' && candidate.id === id)
    if (part?.state === 'planned') return { draft, part }
  }
  const atFault = drafts.filter(draft => draft.problem !== undefined).map(draft => draft.id)
  const hint = atFault.length === 0 ? '' : `; the page of ${atFault.join(' and ')} does not fit the architecture, so correct it first`
  throw new Error(`no draft plans "${id}"${hint}`)
}

/** The part with the planned surfaces below it that do not exist yet, the outermost first. */
function withPlannedSurfaces(draft: ArchitectureDraft, part: PlannedElement): PlannedElement[] {
  const surface = draft.parts.find(candidate => candidate.state === 'planned' && candidate.id === part.parentId)
  return surface?.state === 'planned' && surface.kind !== 'group' ? [...withPlannedSurfaces(draft, surface), part] : [part]
}

/** The record of a planned part. Its text was written on the page, so its links are made to lead from the record. */
function plannedRecord(root: string, page: string, part: PlannedElement, parentSourceFilename: string | undefined): DocumentWrite {
  const { id, kind, external, parentId, title, description, technology, overview, tags, color, icon } = part
  const destinationFilename = architectureElementPath({ root, kind, id, external, parentSourceFilename })
  const source = renderArchitectureDocument({ id, kind, parent: parentId, technology, name: title, description, overview })
  return {
    sourceFilename: destinationFilename, destinationFilename,
    source: withMovedLinks(withMeaning(source, { addTags: tags?.join(','), color, icon }), page, new Map(), destinationFilename),
  }
}

/** The architecture as if the new records were stored already, still without any found code. */
async function withNewRecords(repositoryRoot: string, draft: ArchitectureDraft, parts: readonly PlannedElement[]): Promise<{ context: CurationContext; created: DocumentWrite[] }> {
  const filesystem = GromaFileSystem.open(repositoryRoot)
  const stored = await loadArchitecture(repositoryRoot)
  const filenames = new Map(buildArchitectureModel(stored.documents).elements.map(element => [element.id, element.sourceFilename]))
  const created = parts.map(part => {
    const record = plannedRecord(filesystem.sourceFilename(), draft.sourceFilename, part, filenames.get(part.parentId ?? ''))
    filesystem.requireVacant(record.destinationFilename)
    filenames.set(part.id, record.destinationFilename)
    return record
  })
  const documents = await Promise.all(created.map(record => parsedDocument(record.destinationFilename, record.source)))
  // The page still plans these parts. It is written last, so only the other drafts have to fit meanwhile.
  const records = {
    ...stored,
    documents: [...stored.documents, ...documents],
    drafts: stored.drafts.filter(record => record.sourceFilename !== draft.sourceFilename),
  }
  const model = buildArchitectureModel(records.documents)
  const byId = new Map(model.elements.map(element => [element.id, element]))
  return { context: { ...groupContext(repositoryRoot, records, model), filesystem, byId }, created }
}

/** A scan finds code. A system or container has the code of what stands on it. */
function hasCode(elements: readonly ArchitectureElement[], { id, code }: ArchitectureElement): boolean {
  return code.length > 0 || elements.some(element => element.parentId === id && hasCode(elements, element))
}

/** A found system or container gives what stands on it to the planned one. Any other found part moves there itself. */
async function takenParts(context: CurationContext, part: ArchitectureElement, found: readonly string[]): Promise<TakenOver> {
  const named = [...new Set(found.map(name => context.byId.get(name) ?? componentOf(context, name)))]
  const withoutCode = named.find(element => !hasCode(context.model.elements, element))
  if (withoutCode !== undefined) throw new Error(`"${withoutCode.id}" has no code, so it is not what the scan found for ${part.title}`)
  const absorbed = named.filter(element => element.kind === part.kind)
  for (const element of absorbed) await requireUncurated(context, element)
  const moving = named.filter(element => element.kind !== part.kind)
  const standing = context.model.elements.filter(element => absorbed.some(({ id }) => id === element.parentId))
  const relocations = await Promise.all([...moving, ...standing].map(element => relocated(context, element, part.sourceFilename, part.id)))
  // A group lists components of one container, so a component that moves on its own leaves its group.
  const left = await leavingWrites(context, moving.map(element => element.id))
  const leftGroups = left.map(write => ({ ...write, destinationFilename: write.sourceFilename }))
  return { rewrites: [...relocations.flat(), ...leftGroups], absorbed }
}

/** What the scan found for a part, or why these names cannot be it. */
async function takeOver(context: CurationContext, part: ArchitectureElement, record: DocumentWrite, found: readonly string[]): Promise<TakenOver> {
  if (part.kind === 'actor' || part.external) {
    if (found.length > 0) throw new Error(`${part.title} is ${kindName(part)}, which no scan finds; accept it without a file`)
    return { rewrites: [], absorbed: [] }
  }
  if (found.length === 0) {
    const form = part.kind === 'component' ? '<file or component id>...' : `<${part.kind} id>, or the files of what stands on it`
    throw new Error(`name what the scan found for ${part.title}: groma accept ${part.id} ${form}`)
  }
  return part.kind === 'component' ? takenCode(context, part, record, found) : takenParts(context, part, found)
}

/**
 * Writes the records of these planned parts, of which the last one takes over what was found for it. With an empty
 * `found` it asks what that is. Without `found` the part gets a record that the scan which runs now puts code on.
 */
async function build(repositoryRoot: string, draft: ArchitectureDraft, parts: readonly PlannedElement[], found?: readonly string[]): Promise<StructuralResult> {
  const { id, group } = parts.at(-1)!
  const { context, created } = await withNewRecords(repositoryRoot, draft, parts)
  const part = requireElement(context.byId, id)
  const { rewrites, absorbed } = found === undefined ? { rewrites: [], absorbed: [] } : await takeOver(context, part, created.at(-1)!, found)
  const named = namedPartIds(draft)
  const alsoNamed = absorbed.find(element => named.has(element.id))
  if (alsoNamed !== undefined) throw new Error(`the draft ${draft.id} names "${alsoNamed.id}" as a part of its own; take it off the page first`)

  const rewritten = new Set(rewrites.map(rewrite => rewrite.sourceFilename))
  const writes = await linkWrites(
    context,
    [...created.filter(record => !rewritten.has(record.sourceFilename)), ...rewrites],
    new Map(absorbed.map(element => [element.sourceFilename, part.sourceFilename])),
  )
  const removals = absorbed.map(element => element.sourceFilename)
  await requireLoadableResult(context, part, writes, removals)
  const paths = await applyRewrites(repositoryRoot, writes, removals)

  const builtIds = new Set(parts.map(({ id: built }) => built))
  const newFilenames = new Set(created.map(record => record.destinationFilename))
  if (group !== undefined) {
    const joined = await joinPlannedGroup(repositoryRoot, draft, part, group)
    if (joined.created !== undefined) { builtIds.add(group); newFilenames.add(joined.created) }
    paths.changed.push(...joined.changed)
  }
  const { current } = await openDrafts(repositoryRoot)
  await writeDraft(repositoryRoot, {
    ...draft, parts: draft.parts.map(line => line.state === 'planned' && builtIds.has(line.id) ? { state: 'built', id: line.id } : line),
  }, current)
  if (absorbed.length > 0) paths.changed.push(...await relinkElement(repositoryRoot, id))
  return {
    id,
    created: [...newFilenames, ...paths.created],
    changed: [...new Set([...paths.changed, draft.sourceFilename])].filter(filename => !newFilenames.has(filename)),
    removed: paths.removed,
    affectedIds: [...builtIds],
    replacements: absorbed.map(element => ({ oldId: element.id, newId: id })),
  }
}

async function joinPlannedGroup(
  repositoryRoot: string, draft: ArchitectureDraft, part: ArchitectureElement, groupId: string,
): Promise<{ created?: string; changed: string[] }> {
  const records = await loadArchitecture(repositoryRoot)
  const context = groupContext(repositoryRoot, records, buildArchitectureModel(records.documents))
  const planned = draft.parts.find(candidate => candidate.state === 'planned' && candidate.id === groupId)
  if (planned?.state === 'planned') return { created: await createPlannedGroup(context, planned, part), changed: [] }
  return { changed: (await assignGroup(context, part.id, groupId)).changed }
}

/** An agent or a person says which found code is the planned part. */
export async function acceptPart(repositoryRoot: string, { id, found = [] }: AcceptInput): Promise<StructuralResult> {
  const { draft, part } = plannedPart(await openDrafts(repositoryRoot), id)
  if (part.kind === 'group') throw new Error(`${part.title} is a group; it is built with the first of its components that you accept`)
  return build(repositoryRoot, draft, withPlannedSurfaces(draft, part), found)
}

/** The first scan of an empty project puts what it finds on the system that an approved draft plans, when there is exactly one. */
export async function buildPlannedSystem(repositoryRoot: string): Promise<ArchitectureElement | undefined> {
  const planned = draftsIn(await openDrafts(repositoryRoot)).filter(draft => draft.approved).flatMap(draft =>
    draft.parts.flatMap(part => part.state === 'planned' && part.kind === 'system' && !part.external ? [{ draft, part }] : []))
  const [only] = planned
  if (only === undefined || planned.length > 1) return undefined
  await build(repositoryRoot, only.draft, [only.part])
  const { documents } = await loadArchitecture(repositoryRoot)
  return buildArchitectureModel(documents).elements.find(element => element.id === only.part.id)
}
