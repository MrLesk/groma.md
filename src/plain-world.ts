import { normalizeRepositoryPath } from './architecture-markdown.ts'
import { sourceIndex } from './source-index.ts'
import { annotateArchitecture } from './core.ts'
import { loadArchitecture } from './architecture-reader.ts'
import { draftState, partsNeedingCode } from './drafts/progress.ts'
import { draftIdOf } from './drafts/resolve.ts'
import { openDrafts } from './drafts/store.ts'
import { GromaFileSystem } from './groma-filesystem.ts'
import { emptyWorldLines, isEmptyWorld } from './empty-world.ts'
import { findRecordProject, type ProjectTree } from './project-discovery.ts'
import { draftToken, hierarchyPage, overviewHeading, pagedAnswer, plainBlock, short, type PlainSection } from './plain-overview.ts'
import { loadEffectiveProjectProfile, type ProjectProfile } from './project-profile.ts'
import { loadSupergraphFromTree, splitSupergraphId, superprojectTreeIfConfigured } from './supergraph.ts'
import { readDocument, recordText } from './markdown-emitter.ts'
import { missingOwnerReason, missingOwnerReasons } from './source-coverage.ts'
import { readComponentChanges } from './history/snapshots.ts'
import { listPage, listWindowFooter, type ListWindow } from './list-window.ts'
import { requireGromaMapping } from './okf-profile.ts'
import { formatTags } from './tags.ts'
import { ancestorIds, parentOfElements, showsRelationshipText } from './viewers/relationship-text.ts'
import type {
  AnnotatedArchitectureModel,
  AnnotatedElement,
  AnnotatedRelationship,
  ArchitectureDraft,
  ArchitectureFlow,
  ArchitectureGraph,
  DraftRecord,
} from './types.ts'

/** What one relationship line names. */
export type PlainRelationship = Pick<AnnotatedRelationship, 'source' | 'target' | 'description' | 'technology' | 'draft'>

function compareIds(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

function byId(left: { id: string }, right: { id: string }): number {
  return compareIds(left.id, right.id)
}

function oneLine(text: string): string {
  return text.replace(/\s*\n\s*/g, ' ')
}

function relationshipLine(relationship: PlainRelationship): string {
  // A planned connection can still be without a description or a technology.
  const fields = [`${relationship.source} -> ${relationship.target}`, relationship.description, relationship.technology].filter(field => field !== '')
  return `${fields.join(' | ')}${draftToken(relationship.draft)}`
}

/** One item per distinct printed relationship. Sorting the text orders by source and then target, because each line starts with `source -> ` and ids contain no spaces. */
function plainRelationshipSection(title: string, relationships: readonly PlainRelationship[]): PlainSection {
  return { title, items: [...new Set(relationships.map(relationshipLine))].sort(), empty: 'none recorded' }
}

/** Every relationship with both ends lifted to their root elements; a relationship inside one root disappears. */
export function rootRelationships(world: ArchitectureGraph): PlainRelationship[] {
  const parentOf = parentOfElements(world.elements)
  const rootOf = (id: string) => ancestorIds(id, parentOf).at(-1)!
  return world.relationships
    .map(relationship => ({ ...relationship, source: rootOf(relationship.source), target: rootOf(relationship.target) }))
    .filter(relationship => relationship.source !== relationship.target)
}

/** The relationships that cross the element's boundary, named by the elements at their ends. */
export function boundaryRelationships(
  world: ArchitectureGraph,
  elementId: string,
): { incoming: AnnotatedRelationship[]; outgoing: AnnotatedRelationship[] } {
  const parentOf = parentOfElements(world.elements)
  const crossing = world.relationships.filter(relationship => showsRelationshipText(relationship, elementId, parentOf))
  const leaves = (relationship: AnnotatedRelationship) => ancestorIds(relationship.source, parentOf).includes(elementId)
  return {
    incoming: crossing.filter(relationship => !leaves(relationship)),
    outgoing: crossing.filter(leaves),
  }
}

function headerTokens(element: AnnotatedElement): string[] {
  const tokens = [element.id, element.kind, element.title]
  if (element.external) tokens.push('external')
  if (element.origin === 'virtual') tokens.push('virtual')
  if (element.group !== undefined) tokens.push(`group:${element.group}`)
  if (element.draft !== undefined) tokens.push(`draft:${element.draft}`)
  const file = element.code[0]?.file
  if (file !== undefined) tokens.push(file)
  return tokens
}

/** One listed element: its header tokens and, when it has one, its overview. A drafted part often has only a description. */
function listedElement(element: AnnotatedElement): string {
  const lines = [headerTokens(element).join('  ')]
  const text = element.overview || element.description || ''
  if (text !== '') lines.push(`  ${oneLine(text)}`)
  return lines.join('\n')
}

function elementDetails(element: AnnotatedElement): string[] {
  const lines = [headerTokens(element).join('  ')]
  if (element.parent !== null) lines.push(`parent: ${element.parent}`)
  if (element.technology !== undefined) lines.push(`technology: ${element.technology}`)
  if (element.tags !== undefined) lines.push(`tags: ${formatTags(element.tags)}`)
  if (element.color !== undefined) lines.push(`color: ${element.color}`)
  if (element.icon !== undefined) lines.push(`icon: ${element.icon}`)
  if (element.description !== undefined) lines.push(`description: ${element.description}`)
  if (element.overview !== '') lines.push(element.overview)
  return lines
}

/** One listed draft: what it is called and where it stands. When its page does not fit, the lines at fault follow. */
function listedDraft(draft: ArchitectureDraft, world: AnnotatedArchitectureModel): string {
  const problems = draft.problem === undefined ? [] : draft.problem.split('\n').map(line => `  ${line}`)
  return [`${draft.id}  ${short(draft.title)}  ${draftState(draft, world.elements)}`, ...problems].join('\n')
}

/** Show the largest complete hierarchy that fits beside the project, connections and indexes. */
function formatPlainWorld(
  root: string,
  profile: ProjectProfile,
  combined: boolean,
  world: AnnotatedArchitectureModel,
  window: ListWindow,
): string {
  const heading = overviewHeading(root, world, profile, combined)
  const drafts = world.drafts.length
    ? [{ title: 'Drafts', items: [...world.drafts].sort(byId).map(draft => listedDraft(draft, world)) }]
    : []
  const needsCode = world.drafts.some(draft =>
    draft.approved && partsNeedingCode(draft, world.elements).some(part => part.state === 'planned'),
  )
  const guidance = needsCode ? [
    'Compare Draft and Observed parts with groma find <name> --plain.\n'
      + 'After checking the file, link it with groma accept <part-id> <file> using the draft part ID.',
  ] : []
  if (heading.notice) {
    const { head, sections, tail } = heading.notice
    return pagedAnswer({ head: [...head ?? [], ...guidance], sections: [...drafts, ...sections], tail }, window, 50)
  }
  const roots = world.elements.filter(element => element.parent === null).sort(byId)
  const rootSection = (title: string, keep: (element: AnnotatedElement) => boolean): PlainSection => {
    return { title, items: roots.filter(keep).map(listedElement) }
  }
  const sections = [
    rootSection('Actors', element => element.kind === 'actor'),
    rootSection('External systems', element => element.external),
    plainRelationshipSection('Relationships', rootRelationships(world)),
    { title: 'Flows', items: [...world.flows].sort(byId).map(flow => `${flow.id}  ${flow.title}${draftToken(flow.draft)}`) },
  ]
  return hierarchyPage(world, undefined, [...heading.head, ...guidance], [...sections, ...drafts], window)
}

function formatPlainElement(world: ArchitectureGraph, element: AnnotatedElement, window: ListWindow): string {
  const { incoming, outgoing } = boundaryRelationships(world, element.id)
  const sections = [
    plainRelationshipSection('Incoming relationships', incoming),
    plainRelationshipSection('Outgoing relationships', outgoing),
  ]
  if (element.code.length) sections.unshift({ title: 'Files', items: element.code.map(ref => ref.file) })
  const head = [plainBlock('Element', elementDetails(element).map(line => short(line, 600)))]
  return hierarchyPage(world, element.id, head, sections, window)
}

function flowDetails(flow: ArchitectureFlow): string[] {
  const lines = [`${flow.id}  flow  ${flow.title}${draftToken(flow.draft)}`]
  if (flow.description !== undefined) lines.push(`description: ${flow.description}`)
  if (flow.overview !== '') lines.push(...flow.overview.split(/\n\s*\n/))
  return lines
}

/**
 * A flow as the map walks it: its title, description and overview, then its resolved steps in order as
 * `n. source -> target | action`. Each step keeps its number in the whole flow, so a later page continues the numbering.
 */
function formatPlainFlow(flow: ArchitectureFlow, window: ListWindow): string {
  const steps = flow.steps.map((step, index) => `${index + 1}. ${step.source} -> ${step.target} | ${step.action}`)
  return pagedAnswer({
    head: [plainBlock('Flow', flowDetails(flow))],
    sections: [{ title: 'Steps', items: steps }],
  }, window)
}

/** The plain answer for an element or a flow of the loaded model, or undefined when the target names neither. */
function plainModelAnswer(model: ArchitectureGraph, target: string, window: ListWindow): string | undefined {
  const element = model.elements.find(item => item.id === target)
  if (element !== undefined) return formatPlainElement(model, element, window)
  const group = model.groups.find(item => item.id === target)
  if (group !== undefined) {
    const members = new Set(model.elements.filter(item => item.group === group.id).map(item => item.id))
    const parents = parentOfElements(model.elements)
    const inGroup = (id: string) => ancestorIds(id, parents).some(ancestor => members.has(ancestor))
    const links = model.relationships.filter(link => inGroup(link.source) || inGroup(link.target))
    const details = [`${group.id}${draftToken(group.draft)}`, group.title, group.description ?? '', group.overview].filter(Boolean)
    const head = [plainBlock('Group', details.map(line => short(line, 600)))]
    const sections = [plainRelationshipSection('Relationships', links)]
    return hierarchyPage(model, group.id, head, sections, window)
  }
  const flow = model.flows.find(item => item.id === target)
  if (flow !== undefined) return formatPlainFlow(flow, window)
  return undefined
}

/** A draft whose page does not fit puts nothing on the map, and its state still has to be read. */
function hasNothingToList(model: AnnotatedArchitectureModel): boolean {
  return isEmptyWorld(model) && model.drafts.length === 0
}

export async function renderPlainWorld(repositoryRoot: string, window: ListWindow): Promise<string> {
  const superTree = await superprojectTreeIfConfigured(repositoryRoot)
  if (superTree !== undefined) {
    const model = await loadSupergraphFromTree(superTree)
    if (hasNothingToList(model)) {
      if (window.count) return '0'
      return emptyWorldLines(superTree.title).join('\n')
    }
    const profile = await loadEffectiveProjectProfile(repositoryRoot)
    return formatPlainWorld(repositoryRoot, profile ?? { title: superTree.title, overview: '', overviewBlocks: [] }, true, model, window)
  }
  return GromaFileSystem.open(repositoryRoot).withRead(async () => {
    const model = annotateArchitecture(await loadArchitecture(repositoryRoot))
    const project = await loadEffectiveProjectProfile(repositoryRoot)
    if (hasNothingToList(model)) {
      if (window.count) return '0'
      return emptyWorldLines(project?.title ?? '').join('\n')
    }
    return formatPlainWorld(repositoryRoot, project ?? { title: '', overview: '', overviewBlocks: [] }, false, model, window)
  })
}

/** Each changed owner and its files stay together on one page. Unowned files follow as separate items. */
export async function renderPlainChanges(root: string, window: ListWindow, from?: string, to?: string): Promise<string> {
  const { components, unowned } = await readComponentChanges(root, from, to)
  const owners = Object.values(components)
    .filter(change => change.status !== 'unchanged')
    .map(change => ({ ...change, element: change.after ?? change.before! }))
    .sort((a, b) => byId(a.element, b.element))
  const page = listPage([...owners, ...unowned], window)
  if (window.count) return String(page.items.length)
  if (page.total === 0) return 'No changes.'

  const rows = page.items.filter(item => 'element' in item).map(item => {
    const { id, title, description } = item.element
    const header = [item.status, id, title, description].filter(Boolean).join('  ')
    const files = item.files.filter(file => file.status !== 'unchanged')
    return [header, ...files.map(file => `  ${file.status}  ${file.file}`)].join('\n')
  })
  const files = page.items.filter(item => 'file' in item)
  const reasons = to === undefined
    ? await missingOwnerReasons(root, files.map(item => item.file))
    : files.map(({ file }) => `no owner: ${file}; neither commit records an owner`)
  rows.push(...reasons.map((reason, index) => `${files[index]!.status}  ${reason}`))
  const footer = listWindowFooter(page, window.command)
  if (footer) rows.push(footer)
  return rows.join('\n')
}

export type PlainRecordResult =
  | { ok: true; text: string }
  | { ok: false; message: string }

/**
 * The file connections of map relationships whose endpoint is this exact file. Rows addressed to the owning
 * element, and rows between files of one component, are not listed.
 */
export function fileConnections(
  world: ArchitectureGraph,
  file: string,
): { incoming: PlainRelationship[]; outgoing: PlainRelationship[] } {
  const rows = world.relationships.flatMap(relationship => relationship.connections ?? [])
  return {
    incoming: rows.filter(row => row.target === file),
    outgoing: rows.filter(row => row.source === file),
  }
}

/**
 * Answers every target no earlier branch resolved, including mistyped ids: a source file answers with its owning
 * component, the file's connections, and the command for the owner's record.
 */
async function fileAnswer(
  repositoryRoot: string,
  world: ArchitectureGraph,
  rawFile: string,
  window: ListWindow,
): Promise<PlainRecordResult> {
  const file = normalizeRepositoryPath(rawFile)
  const owner = sourceIndex(world.elements).owner(file)
  if (owner === undefined) return { ok: false, message: await missingOwnerReason(repositoryRoot, file) }
  const { incoming, outgoing } = fileConnections(world, file)
  const details = [`${owner.id}  ${owner.kind}  ${owner.title}`, `parent: ${owner.parent}`]
  if (owner.technology !== undefined) details.push(`technology: ${owner.technology}`)
  if (owner.description !== undefined) details.push(`description: ${owner.description}`)
  const text = pagedAnswer({
    head: [plainBlock('Owner', details)],
    sections: [
      plainRelationshipSection('Incoming relationships', incoming),
      plainRelationshipSection('Outgoing relationships', outgoing),
    ],
    tail: [`Complete owner record: groma view ${owner.id} --markdown`],
  }, window)
  return { ok: true, text: `${text}\n` }
}

/** The draft that plans a part, group or flow. It has no record of its own, so its draft's page answers for it. */
function draftPlanning({ elements, groups, flows }: ArchitectureGraph, target: string): string | undefined {
  return [...elements, ...groups, ...flows].find(item => item.id === target)?.draft
}

function draftPage(records: readonly DraftRecord[], id: string): string | undefined {
  return records.find(record => draftIdOf(record.sourceFilename) === id)?.markdown
}

/** The combined map answers with its own IDs. What it does not show is answered by the project that stores it. */
async function superprojectRecord(
  superTree: ProjectTree, repositoryRoot: string, target: string, plain: boolean, window: ListWindow,
): Promise<PlainRecordResult> {
  const model = await loadSupergraphFromTree(superTree)
  const answer = plain ? plainModelAnswer(model, target, window) : undefined
  if (answer !== undefined) return { ok: true, text: `${answer}\n` }
  const { projectKey, localId } = splitSupergraphId(target)
  const child = projectKey === undefined ? undefined : findRecordProject(superTree, projectKey)
  if (child !== undefined) return renderPlainRecord(child.root, localId, plain, window)
  const draftId = draftPlanning(model, target) ?? target
  const draft = model.drafts.find(({ id }) => id === draftId)
  if (draft?.project !== undefined) return renderPlainRecord(repositoryRoot, draft.id, plain, window)
  if (draft !== undefined) return { ok: true, text: draftPage((await openDrafts(repositoryRoot)).records, draft.id)! }
  const flow = projectKey === undefined ? model.flows.find(({ id }) => id === target) : undefined
  if (flow !== undefined) return { ok: true, text: await readDocument(repositoryRoot, flow.sourceFilename) }
  return fileAnswer(repositoryRoot, model, target, window)
}

async function repositoryRecord(repositoryRoot: string, target: string, plain: boolean, window: ListWindow): Promise<PlainRecordResult> {
  const records = await loadArchitecture(repositoryRoot)
  const model = annotateArchitecture(records)
  const answer = plain ? plainModelAnswer(model, target, window) : undefined
  if (answer !== undefined) return { ok: true, text: `${answer}\n` }
  const document = [...records.documents, ...records.flows, ...records.groups]
    .find(({ frontmatter, sourceFilename }) => requireGromaMapping(frontmatter, sourceFilename).id === target)
  if (document !== undefined) return { ok: true, text: await recordText(repositoryRoot, document) }
  const page = draftPage(records.drafts, draftPlanning(model, target) ?? target)
  if (page !== undefined) return { ok: true, text: page }
  return fileAnswer(repositoryRoot, model, target, window)
}

/**
 * Resolves the target in order: element drill-down or flow steps (plain only), element, flow, group or draft Markdown,
 * source file answer, unknown target. A draft always answers with its whole page, which groma draft takes back.
 */
export async function renderPlainRecord(repositoryRoot: string, target: string, plain: boolean, window: ListWindow): Promise<PlainRecordResult> {
  const superTree = await superprojectTreeIfConfigured(repositoryRoot)
  if (superTree !== undefined) return superprojectRecord(superTree, repositoryRoot, target, plain, window)
  return GromaFileSystem.open(repositoryRoot).withRead(() => repositoryRecord(repositoryRoot, target, plain, window))
}
