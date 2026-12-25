import { isArchitectureId, kebabCase } from '../naming.ts'
import { EXTERNAL_ISLAND, PEOPLE_ISLAND } from '../shared-islands.ts'
import type { ArchitectureDraft, DraftConnection, DraftFlow, DraftRecord, PlannedPart } from '../types.ts'
import {
  kindName, linkForm, pairOf, partsNamed, reaches, sameName, unknownPart,
  type CurrentParts, type NamedPart, type PageNames,
} from './names.ts'
import { freePartId, looksOf, plannedOn, refusedId } from './new-parts.ts'
import { LOOK_FIELDS, readDraftPage, type ArrowLine, type DraftPage, type FlowSection, type PageProblem, type PartLine, type PartName } from './page.ts'

/*
 * What the lines of a page mean on the architecture as it is. page.ts took them apart; names.ts finds the parts
 * they name and new-parts.ts settles what a new one is.
 */

/** One page while it is read. The draft grows line by line, and every line at fault leaves a problem. */
interface Reading {
  page: DraftPage
  names: PageNames
  /** The stored version of the page, when it is sent again. */
  previous?: ArchitectureDraft
  /** The line under "## Parts" that names a part, by its id. */
  lineOf: Map<string, number>
  /** The names on lines at fault, so an arrow to one of them is not a second problem. */
  namesAtFault: Set<string>
  draft: ArchitectureDraft
  problems: PageProblem[]
}

/** What an indented line stands on. A line at fault carries the lines below it without further problems. */
type Surface = NamedPart | 'gone' | 'unreadable' | undefined

function refuse({ problems }: Reading, line: number, message: string): 'unreadable' {
  problems.push({ line, message })
  return 'unreadable'
}

function outdated({ problems }: Reading, line: number, message: string): void {
  problems.push({ line, message, tolerated: true })
}

/** A line about a part that exists: a surface for new parts, a change to it, or its removal. */
function readExisting(reading: Reading, line: PartLine, surface: Surface): Surface {
  const { names, lineOf, draft } = reading
  const part = partsNamed(names, line.name)[0]
  if (part === undefined) return refuse(reading, line.line, unknownPart(names, line.name))
  const before = lineOf.get(part.id)
  if (before !== undefined) return refuse(reading, line.line, `line ${before} already names ${part.title}; write one line for both`)
  if (line.facts.length > 0 || line.id !== undefined) {
    refuse(reading, line.line, `${part.title} exists; what changes about it follows a colon, as in ${linkForm(part)}: What changes`)
  }
  if (typeof surface === 'object' && !reaches(part, surface.id, names.current)) {
    outdated(reading, line.line, `${part.title} does not stand on ${surface.title}; write its line at the top level`)
  }
  const state = line.struck ? 'leaving' : line.progress === 'built' ? 'built' : 'current'
  if (state === 'built') names.asked.set(part.id, part)
  lineOf.set(part.id, line.line)
  draft.parts.push({ state, id: part.id, ...(line.text === '' ? {} : { change: line.text }) })
  return part
}

/** A crossed out line: the part goes away. When it is not there any more, it is gone. */
function readLeaving(reading: Reading, line: PartLine, surface: Surface): Surface {
  const { names, draft } = reading
  if (line.progress !== 'gone') {
    if (partsNamed(names, line.name).length === 1) return readExisting(reading, line, surface)
    outdated(reading, line.line, `${unknownPart(names, line.name)}; for a part that is gone, write ~~${line.name.text}~~ (gone)`)
  }
  draft.parts.push({ state: 'gone', title: line.name.text })
  return 'gone'
}

/** The part this line was in the stored version, so a page that is sent again keeps its ids and what is built. */
function partBefore({ previous, names }: Reading, line: PartLine, parentId: string | null): { id: string; built?: NamedPart } | undefined {
  const asked = (previous?.parts ?? []).flatMap(part => {
    if (part.state === 'planned') return { id: part.id, title: part.title, parentId: part.parentId }
    const built = part.state === 'built' ? names.current.byId.get(part.id) : undefined
    return built === undefined ? [] : { id: built.id, title: built.title, parentId: built.parentId, built }
  })
  return asked.find(part => line.id === undefined
    ? part.parentId === parentId && sameName(part.title, line.name.text)
    : part.id === line.id)
}

/** Gives a new part its id and its look and puts it on the page. */
function addPlanned(reading: Reading, line: PartLine, planned: Omit<PlannedPart, 'id'>, idBefore: string | undefined): NamedPart {
  const { page, names, lineOf, draft } = reading
  const refused = line.id === undefined ? undefined : refusedId(line.id, names.taken)
  if (refused !== undefined) refuse(reading, line.line, refused)
  const id = line.id ?? freePartId(planned, idBefore, draft.id, names.taken)
  const { looks, wrong } = looksOf(page, id)
  for (const message of wrong) refuse(reading, 1, message)
  const { title, kind, external, parentId, group } = planned
  const part: NamedPart = { id, title, kind, external, parentId, ...(group === undefined ? {} : { group }) }
  names.taken.set(id, `a part of the draft "${draft.id}"`)
  names.asked.set(id, part)
  lineOf.set(id, line.line)
  draft.parts.push({ ...planned, ...looks, id })
  return part
}

/** A line in bold: a new part, or one that was built since its author wrote the page. */
function readNew(reading: Reading, line: PartLine, surface: Surface): Surface {
  const { names, lineOf, draft } = reading
  const title = line.name.text
  if (kebabCase(title) === '') return refuse(reading, line.line, 'a name needs a letter or a digit')
  if (surface === 'gone') return refuse(reading, line.line, `${title} cannot stand on a part that is gone`)
  if (surface === 'unreadable') return 'unreadable'
  const planned = plannedOn(surface, line, names.sourceFilename)
  if ('refusal' in planned) return refuse(reading, line.line, planned.refusal)
  const before = partBefore(reading, line, planned.part.parentId)
  if (before?.built !== undefined) {
    names.asked.set(before.id, before.built)
    lineOf.set(before.id, line.line)
    draft.parts.push({ state: 'built', id: before.id })
    return before.built
  }
  if (line.progress === 'built') refuse(reading, line.line, `groma accept marks ${title} as built; remove (built)`)
  return addPlanned(reading, line, planned.part, before?.id)
}

function readPart(reading: Reading, line: PartLine, surface: Surface): Surface {
  const { form, text } = line.name
  if (form === 'unreadable') return 'unreadable'
  if (line.struck) return readLeaving(reading, line, surface)
  if (line.progress === 'gone') return refuse(reading, line.line, `cross out what is gone: ~~${text}~~ (gone)`)
  if (form === 'bold') return readNew(reading, line, surface)
  if (form === 'link' || form === 'id') return readExisting(reading, line, surface)
  const existing = partsNamed(reading.names, line.name)
  const forms = existing.length > 0 ? existing.map(linkForm).join(' or ') : `[${text}](its-id)`
  return refuse(reading, line.line, `write **${text}** for a new part, or ${forms} for one that exists`)
}

/** An indented line stands on the line above it. */
function readParts(reading: Reading): void {
  const above: { indent: number; part: Surface }[] = []
  for (const line of reading.page.parts) {
    while (above.length > 0 && above.at(-1)!.indent >= line.indent) above.pop()
    const part = readPart(reading, line, above.at(-1)?.part)
    if (part === 'unreadable') reading.namesAtFault.add(kebabCase(line.name.text))
    above.push({ indent: line.indent, part })
  }
}

/** The part at one end of an arrow. Only a component, a person or an external system connects to others. */
function readEnd(reading: Reading, name: PartName, line: number): string | undefined {
  const { names, namesAtFault } = reading
  const parts = partsNamed(names, name)
  const [part] = parts
  if (part === undefined) {
    if (!namesAtFault.has(kebabCase(name.text))) refuse(reading, line, unknownPart(names, name))
  } else if (parts.length > 1) {
    const forms = parts.map(({ id, title }) => names.asked.has(id) ? `\`${id}\`` : linkForm({ id, title }))
    refuse(reading, line, `${parts.length} parts are called ${name.text}; write ${forms.join(' or ')}`)
  } else if (part.kind === 'component' || part.kind === 'actor' || part.external) return part.id
  else refuse(reading, line, `${part.title} is ${kindName(part)}; connect a component that stands on it`)
  return undefined
}

function readEnds(reading: Reading, { source, target, line }: ArrowLine): { source: string; target: string } | undefined {
  const from = readEnd(reading, source, line)
  const to = readEnd(reading, target, line)
  if (from === undefined || to === undefined) return undefined
  if (from === to) refuse(reading, line, `${source.text} cannot connect to itself`)
  return { source: from, target: to }
}

function readConnections(reading: Reading): DraftConnection[] {
  const lines = new Map<string, number>()
  return reading.page.connections.flatMap(arrow => {
    const ends = readEnds(reading, arrow)
    if (ends === undefined) return []
    const pair = pairOf(ends.source, ends.target)
    const before = lines.get(pair)
    if (before !== undefined) refuse(reading, arrow.line, `line ${before} already connects these two; write one line for both`)
    lines.set(pair, arrow.line)
    return [{ ...ends, description: arrow.text, technology: arrow.technology }]
  })
}

function readFlow(reading: Reading, flow: FlowSection, planned: ReadonlySet<string>): DraftFlow {
  const steps = flow.steps.flatMap(step => {
    const ends = readEnds(reading, step)
    if (ends === undefined) return []
    if (step.technology !== '') refuse(reading, step.line, 'a step says only what happens; the technology stands in the line under ## Connections')
    if (!planned.has(pairOf(ends.source, ends.target)) && !reading.names.current.connects(ends.source, ends.target)) {
      outdated(reading, step.line, `${step.source.text} and ${step.target.text} are not connected; add a line for them under ## Connections`)
    }
    return [{ ...ends, action: step.text }]
  })
  return { title: flow.title, overview: flow.overview, steps }
}

function readFlows(reading: Reading): DraftFlow[] {
  const planned = new Set(reading.draft.connections.map(({ source, target }) => pairOf(source, target)))
  return reading.page.flows.map((flow, index, flows) => {
    const first = flows.findIndex(other => sameName(other.title, flow.title))
    if (first !== index) refuse(reading, flow.line, `line ${flows[first]!.line} already starts a flow called ${flow.title}`)
    return readFlow(reading, flow, planned)
  })
}

/** The looks in the frontmatter are for parts that the page asks for. */
function checkLooks(reading: Reading): void {
  const { page, names } = reading
  for (const field of LOOK_FIELDS) {
    const strangers = Object.keys(page[field]).filter(id => !names.asked.has(id))
    if (strangers.length > 0) outdated(reading, 1, `${field} names ${strangers.join(', ')}, which this page does not plan`)
  }
}

function isPlace(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && value.every(cell => Number.isInteger(cell))
}

/** What a new part stands on. A part that exists stands where its record says, whatever a page says. */
function surfaceOf(id: string, draft: ArchitectureDraft | undefined): string | null | undefined {
  const part = draft?.parts.find(candidate => candidate.state === 'planned' && candidate.id === id)
  return part?.state === 'planned' ? part.group ?? part.parentId : undefined
}

/**
 * Where the parts of the page stand on the map. Only a person places them, so an agent that sends the page again without
 * their places moves none of them. A place counts from what the part stands on, so it ends when the agent gives the part
 * another surface.
 */
function readPlaces(reading: Reading): ArchitectureDraft['places'] {
  const { page, names, draft, previous } = reading
  const places: ArchitectureDraft['places'] = {}
  for (const [id, place] of Object.entries({ ...previous?.places, ...page.places })) {
    if (!isPlace(place)) {
      refuse(reading, 1, `the place of ${id} is two whole numbers, such as [4, 2]`)
      continue
    }
    const isFromBefore = previous?.places[id]?.join() === place.join()
    const isOutlived = isFromBefore && surfaceOf(id, previous) !== surfaceOf(id, draft)
    const canStand = names.asked.has(id) || id === PEOPLE_ISLAND || id === EXTERNAL_ISLAND
    if (canStand && !isOutlived) places[id] = place
  }
  return places
}

/** A draft has the name of its file as its id, as every record does. */
export function draftIdOf(sourceFilename: string): string {
  return sourceFilename.slice(sourceFilename.lastIndexOf('/') + 1, -'.md'.length)
}

/** What holds the id of a stored page. */
export const HELD_BY_DRAFT = 'a draft'

/** The file of a page gives the draft its id, which nothing else can have. */
function checkId(reading: Reading, taken: ReadonlyMap<string, string>): void {
  const { page, draft, names } = reading
  const [, ...location] = names.sourceFilename.split('/')
  if (location.length !== 2 || !isArchitectureId(draft.id)) {
    refuse(reading, 1, 'a draft is stored in drafts/ under its id in lowercase words joined by hyphens')
    return
  }
  if (page.id !== undefined && page.id !== draft.id) refuse(reading, 1, `the page says its id is ${page.id}, but it is stored as ${draft.id}.md`)
  const refused = taken.get(draft.id) === HELD_BY_DRAFT ? undefined : refusedId(draft.id, taken)
  if (refused !== undefined) refuse(reading, 1, refused)
}

export interface PageSurroundings {
  current: CurrentParts
  /** The ids that this page cannot give to its parts, with what holds each, such as "a flow". */
  taken: ReadonlyMap<string, string>
  /** The stored version of the page, when it is sent again. */
  previous?: ArchitectureDraft
}

/** What one page asks for, as far as its lines could be read, and every line at fault. */
export interface ResolvedPage {
  draft: ArchitectureDraft
  problems: PageProblem[]
}

/** Reads one page against the architecture. */
export function resolvePage(record: DraftRecord, { current, taken, previous }: PageSurroundings): ResolvedPage {
  const { sourceFilename, markdown } = record
  const id = draftIdOf(sourceFilename)
  const { page, problems } = readDraftPage(markdown)
  const { title, outcome, approved, otherFields } = page
  const reading: Reading = {
    page,
    names: { sourceFilename, current, asked: new Map(), taken: new Map([...taken, [id, HELD_BY_DRAFT]]) },
    ...(previous === undefined ? {} : { previous }),
    lineOf: new Map(),
    namesAtFault: new Set(),
    draft: { id, title, outcome, approved, parts: [], connections: [], flows: [], places: {}, otherFields, sourceFilename },
    problems,
  }
  const { draft } = reading
  checkId(reading, taken)
  readParts(reading)
  draft.connections = readConnections(reading)
  draft.flows = readFlows(reading)
  checkLooks(reading)
  draft.places = readPlaces(reading)
  problems.sort((left, right) => left.line - right.line)
  return { draft, problems }
}
