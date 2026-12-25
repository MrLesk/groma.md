import { renderFrontmatter } from 'comark/render'

import { checkEdit, type EditValues } from './authoring-conflict.ts'
import type { StructuralResult } from './curate.ts'
import { elementLink } from './element-links.ts'
import { resolveGroups } from './group-model.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import {
  parsedDocument,
  readDocument,
  recordText,
  removeDocument,
  type MeaningChanges,
  withMeaning,
  writeDocument,
} from './markdown-emitter.ts'
import { kebabCase, requireText } from './naming.ts'
import { GROUP_TYPE } from './okf-profile.ts'
import { freeId } from './record-ids.ts'
import type {
  ArchitectureDocument,
  ArchitectureElement,
  ArchitectureGroup,
  ArchitectureModel,
  ArchitectureRecords,
  PlannedPart,
} from './types.ts'

/** What a group write reads: the stored documents, the elements their links name, and the groups they resolve to. */
export interface GroupContext {
  repositoryRoot: string
  records: ArchitectureRecords
  model: ArchitectureModel
  groups: ArchitectureGroup[]
}

/** One group document with the text it will hold. */
export interface GroupWrite {
  sourceFilename: string
  source: string
}

export function groupContext(repositoryRoot: string, records: ArchitectureRecords, model: ArchitectureModel): GroupContext {
  return { repositoryRoot, records, model, groups: resolveGroups(records.groups, model) }
}

/** The heading of the section of a group record that lists its members. */
const MEMBERS = '## Members'

/** The section of a group record whose element links groma keeps. */
export const membersSection: ReadonlySet<string> = new Set([MEMBERS])

const membersHeading = new RegExp(`^${MEMBERS}[ \\t]*$`, 'm')

/**
 * Rewrites the "## Members" section as one link per member; a group without members has no such section.
 * Each link shows its member's title and carries its id (elementLink). The link target alone is membership.
 */
function withMembers(source: string, sourceFilename: string, members: readonly ArchitectureElement[]): string {
  const start = source.search(membersHeading)
  const before = start === -1 ? source : source.slice(0, start)
  const stored = start === -1 ? '' : source.slice(start).replace(membersHeading, '')
  const nextHeading = stored.search(/^## /m)
  const after = nextHeading === -1 ? '' : stored.slice(nextHeading)
  const links = members.map(member => `- ${elementLink(sourceFilename, member)}`)
  const section = links.length === 0 ? '' : `${MEMBERS}\n\n${links.join('\n')}`
  return `${[before, section, after].map(part => part.trim()).filter(part => part !== '').join('\n\n')}\n`
}

function membersOf(context: GroupContext, group: ArchitectureGroup): ArchitectureElement[] {
  return group.memberIds.map(id => context.model.elements.find(element => element.id === id)!)
}

/** The rewritten document of each group that lists one of these components, now without them. */
export async function leavingWrites(context: GroupContext, componentIds: readonly string[]): Promise<GroupWrite[]> {
  const leaving = new Set(componentIds)
  const left = context.groups.filter(group => group.memberIds.some(id => leaving.has(id)))
  return Promise.all(left.map(async group => ({
    sourceFilename: group.sourceFilename,
    source: withMembers(
      await recordText(context.repositoryRoot, context.records.groups.find(record => record.sourceFilename === group.sourceFilename)!),
      group.sourceFilename,
      membersOf(context, group).filter(member => !leaving.has(member.id)),
    ),
  })))
}

/**
 * The documents that change when these components join a group. A component belongs to one group,
 * so each one leaves the group it was in. Components the group already lists change nothing.
 */
async function joiningWrites(
  context: GroupContext,
  group: ArchitectureGroup,
  components: readonly ArchitectureElement[],
): Promise<GroupWrite[]> {
  const joining = components.filter(component => !group.memberIds.includes(component.id))
  if (joining.length === 0) return []
  const source = await readDocument(context.repositoryRoot, group.sourceFilename)
  return [
    ...await leavingWrites(context, joining.map(component => component.id)),
    {
      sourceFilename: group.sourceFilename,
      source: withMembers(source, group.sourceFilename, [...membersOf(context, group), ...joining]),
    },
  ]
}

/** Validate the resulting group documents before applying any change. */
async function applyGroupChanges(
  context: GroupContext,
  writes: readonly GroupWrite[],
  persist: boolean,
): Promise<ArchitectureDocument[]> {
  const written = new Set(writes.map(write => write.sourceFilename))
  const changed = await Promise.all(writes.map(async ({ sourceFilename, source }) => ({
    ...await parsedDocument(sourceFilename, source), markdown: source,
  })))
  const documents = [
    ...context.records.groups.filter(document => !written.has(document.sourceFilename)),
    ...changed,
  ]
  resolveGroups(documents, context.model)
  if (persist) {
    for (const write of writes) await writeDocument(context.repositoryRoot, write.sourceFilename, write.source)
  }
  return documents
}

/** Save validated changes to group meaning and membership. */
export async function writeGroups(context: GroupContext, writes: readonly GroupWrite[]): Promise<void> {
  await applyGroupChanges(context, writes, true)
}

function requireComponent(model: ArchitectureModel, id: string): ArchitectureElement {
  const element = model.elements.find(candidate => candidate.id === id)
  if (element === undefined) throw new Error(`unknown id "${id}"`)
  if (element.kind !== 'component') throw new Error(`"${id}" is a ${element.kind}; only components form a group`)
  return element
}

/** The facts a structural command prints: the record it names, the files it wrote, and the components it touched. */
function writeResult(
  id: string,
  created: readonly GroupWrite[],
  changed: readonly GroupWrite[],
  components: readonly ArchitectureElement[],
): StructuralResult {
  return {
    id,
    created: created.map(write => write.sourceFilename),
    changed: changed.map(write => write.sourceFilename),
    removed: [],
    affectedIds: components.map(component => component.id),
    replacements: [],
  }
}

export interface AddGroupInput {
  name: string
  members: string[]
  description?: string
  overview?: string
}

/** The group of this title that already lists a component of this container. */
function groupTitled(context: GroupContext, title: string, containerId: string | null): ArchitectureGroup | undefined {
  return context.groups.find(group => group.title === title
    && membersOf(context, group).some(member => member.parentId === containerId))
}

/** The record of a new group: its wording and look, and the components it lists. */
function newGroupRecord(
  repositoryRoot: string,
  { id, title, overview = '', ...meaning }: { id: string; title: string } & Pick<GroupMeaning, 'description' | 'overview' | 'addTags' | 'color' | 'icon'>,
  members: readonly ArchitectureElement[],
): GroupWrite {
  const sourceFilename = GromaFileSystem.open(repositoryRoot).sourceFilename(`groups/${id}.md`)
  const prose = overview.trim() === '' ? '' : `\n${overview.trim()}\n`
  const source = withMeaning(`---\n${renderFrontmatter({ type: GROUP_TYPE, title, groma: { id } })}\n---\n${prose}`, meaning)
  return { sourceFilename, source: withMembers(source, sourceFilename, members) }
}

/** Creates the group that a draft planned, when the first of its components is built. Its id was free when the draft planned it. */
export async function createPlannedGroup(
  context: GroupContext, { id, title, description, overview, tags, color, icon }: PlannedPart, member: ArchitectureElement,
): Promise<string> {
  const record = newGroupRecord(context.repositoryRoot, { id, title, description, overview, addTags: tags?.join(','), color, icon }, [member])
  await writeGroups(context, [record])
  return record.sourceFilename
}

/** What grouping components writes: the record it creates, and the records it changes. */
interface Grouping {
  id: string
  created: GroupWrite[]
  changed: GroupWrite[]
  members: ArchitectureElement[]
}

/**
 * The writes that group components of one container under a name, without writing them. When their container
 * already has a group of exactly this title, they join it. Otherwise a record is created; its id is the
 * container's id followed by the kebab-case name, so two containers can each have a group of the same name,
 * unless the caller gives the new record an id it has checked itself.
 */
async function groupingWrites(context: GroupContext, input: AddGroupInput, newId?: string): Promise<Grouping> {
  const title = requireText(input.name, 'name').trim()
  if (kebabCase(title) === '') throw new Error('name must contain a letter or a digit')
  if (input.members.length === 0) throw new Error('a group takes at least one member id')
  const members = input.members.map(id => requireComponent(context.model, id))
  const containerId = members[0]!.parentId
  const existing = groupTitled(context, title, containerId)
  if (existing !== undefined) {
    if (input.description !== undefined || input.overview !== undefined) {
      throw new Error(`group ${existing.id} already has this name; groma edit ${existing.id} changes its description and overview`)
    }
    return { id: existing.id, created: [], changed: await joiningWrites(context, existing, members), members }
  }
  const id = newId ?? freeId(context.records, context.model, `${containerId}-${title}`)
  const created = newGroupRecord(context.repositoryRoot, { id, title, description: input.description, overview: input.overview }, members)
  return { id, created: [created], changed: await leavingWrites(context, members.map(member => member.id)), members }
}

/**
 * The writes of a grouping in the order they are stored: the records its components leave come before the
 * record they join, so an interrupted write never leaves a component in two groups.
 */
function inWriteOrder({ created, changed }: Grouping): GroupWrite[] {
  return [...changed, ...created]
}

/** Groups components of one container under a name, as `groupingWrites` describes. */
export async function addGroup(context: GroupContext, input: AddGroupInput): Promise<StructuralResult> {
  const grouping = await groupingWrites(context, input)
  await writeGroups(context, inWriteOrder(grouping))
  return writeResult(grouping.id, grouping.created, grouping.changed, grouping.members)
}

/** One group of a batch: what addGroup takes, and the free id its record gets if its title is new in its container. */
export interface BatchGroupInput extends AddGroupInput {
  id: string
}

/** Convert independent groups against the same set of existing documents. */
export async function convertGroups(
  context: GroupContext,
  inputs: readonly BatchGroupInput[],
  persist: boolean,
): Promise<ArchitectureDocument[]> {
  const writes: GroupWrite[] = []
  for (const input of inputs) writes.push(...inWriteOrder(await groupingWrites(context, input, input.id)))
  return applyGroupChanges(context, writes, persist)
}

/**
 * What an author can change on a group record: its wording, its tags, and the color and icon of its zone.
 * This list states it once: `editGroup` writes exactly these fields, and `src/edit.ts` refuses every other
 * option for a group.
 */
export const groupFields = ['title', 'description', 'overview', 'addTags', 'removeTags', 'color', 'icon'] as const

export type GroupMeaning = Pick<MeaningChanges, (typeof groupFields)[number]>

/** Updates the group's wording, tags and appearance while preserving its id and members. */
export async function editGroup(
  context: GroupContext, group: ArchitectureGroup, input: GroupMeaning & { original?: EditValues },
): Promise<string> {
  // Only the group's fields reach the document, whatever else the edit carries.
  const changes: GroupMeaning = {}
  for (const field of groupFields) changes[field] = input[field]
  if (Object.values(changes).every(value => value === undefined)) {
    throw new Error('--title, --description, --overview, --add-tags, --remove-tags, --color or --icon is required')
  }
  changes.title = changes.title?.trim()
  checkEdit(input.original, group, input)
  const stored = await readDocument(context.repositoryRoot, group.sourceFilename)
  const source = withMeaning(stored, changes)
  await writeGroups(context, [{ sourceFilename: group.sourceFilename, source }])
  return group.id
}

/** Puts a component in the group with this id, or takes it out of its group when no id is given. */
export async function assignGroup(context: GroupContext, componentId: string, groupId: string | undefined): Promise<StructuralResult> {
  const component = requireComponent(context.model, componentId)
  const group = groupId === undefined ? undefined : context.groups.find(candidate => candidate.id === groupId)
  if (groupId !== undefined && group === undefined) {
    throw new Error(`unknown group "${groupId}"; groma add group <name> <ids...> creates one`)
  }
  const writes = group === undefined
    ? await leavingWrites(context, [component.id])
    : await joiningWrites(context, group, [component])
  await writeGroups(context, writes)
  return writeResult(component.id, [], writes, [component])
}

/** Deletes the group's record. Its members are untouched: nothing on a component names its group. */
export async function removeGroup(context: GroupContext, group: ArchitectureGroup): Promise<string> {
  await removeDocument(context.repositoryRoot, group.sourceFilename)
  return group.id
}
