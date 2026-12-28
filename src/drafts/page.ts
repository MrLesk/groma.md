import { parseFrontmatter } from 'comark/plugins/frontmatter'

import { inlineLinkTarget, sectionOfEachLine } from '../architecture-markdown.ts'
import { DRAFT_TYPE } from '../okf-profile.ts'
import { isKindWord } from './new-parts.ts'

/*
 * The form of a draft page. This file takes the lines apart and knows nothing about the architecture:
 *
 *   ## Parts
 *   - [Existing part](its id or file): What changes about it
 *     - **New part** `its-id` (component, TypeScript): What it does
 *       > A longer text about it.
 *   - ~~[Part that goes away](its id or file)~~
 *   ## Connections
 *   - Source → Target (HTTP): What for
 *   ## Flow: Title
 *   1. Source → Target: What happens
 *
 * resolve.ts reads the lines against the parts that exist, and write-page.ts writes the page Groma stores. The text is
 * read line by line, because a mistake is named with its line and the Markdown tree does not know the lines it came from.
 */

/**
 * How a line names a part: bold for a new one, a link for one that exists, an id in backticks, or a plain name.
 * A line that cannot be read keeps its place, so the lines indented below it still stand on it.
 */
export interface PartName {
  form: 'bold' | 'link' | 'id' | 'plain' | 'unreadable'
  text: string
  /** Where a link leads. */
  href?: string
}

export interface PartLine {
  line: number
  indent: number
  name: PartName
  /** The line is crossed out: the part goes away. */
  struck: boolean
  /** The id in backticks behind the name. */
  id?: string
  /** What stands in parentheses behind the name, split at the commas: the kind of a new part, then its technology. */
  facts: string[]
  /** What became of the line: the new part exists by now, or the part that should go is gone. */
  progress?: 'built' | 'gone'
  text: string
  overview: string
}

export interface ArrowLine {
  line: number
  source: PartName
  target: PartName
  technology: string
  text: string
}

export interface FlowSection {
  line: number
  title: string
  overview: string
  steps: ArrowLine[]
}

export interface DraftPage {
  title: string
  id?: string
  approved: boolean
  icons: Record<string, unknown>
  colors: Record<string, unknown>
  tags: Record<string, unknown>
  places: Record<string, unknown>
  otherFields: Record<string, unknown>
  outcome: string
  parts: PartLine[]
  connections: ArrowLine[]
  flows: FlowSection[]
}

/** What is wrong with a line of a page, and the form that works. */
export interface PageProblem {
  line: number
  message: string
  /**
   * A page that is sent has to be right, but a stored page still loads with this line: the architecture changed since
   * it was stored, or groma 1.0.0 stored its text.
   */
  tolerated?: true
}

interface SourceLine {
  line: number
  text: string
}

/** One list line with the text wrapped below it and the quote that holds its longer text. */
interface ListItem {
  line: number
  indent: number
  text: string
  quote: string[]
}

const PART_FORMS = '**Reviews** (component): What it does, for a new part, or [Reviews](reviews), for one that exists'

function isMapping(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** The frontmatter and where the text below it starts. YAML that cannot be read leaves one problem: a title stands in for it, and no line below is read. */
function readFrontmatter(source: string, problems: PageProblem[]): { fields: Record<string, unknown>; content: string; lineBefore: number } {
  try {
    const { data, content } = parseFrontmatter(source)
    const lineBefore = source.slice(0, source.length - content.length).split('\n').length - 1
    return { fields: data, content, lineBefore }
  } catch (error) {
    const { reason, mark } = error as { reason?: string; mark?: { line: number } }
    problems.push({ line: (mark?.line ?? 0) + 2, message: `the frontmatter is not valid YAML (${reason ?? 'unknown mistake'}); put a title with a colon in quotes` })
    return { fields: { title: 'Draft' }, content: '', lineBefore: 0 }
  }
}

function readTitle(value: unknown, problems: PageProblem[]): string {
  const title = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
  if (title === '') problems.push({ line: 1, message: 'a draft starts with its title: a line ---, a line title: <name>, a line ---' })
  return title
}

/** The looks that the frontmatter gives to new parts, each a mapping by their ids. */
export const LOOK_FIELDS = ['icons', 'colors', 'tags'] as const
/** Everything it says about them. */
const PART_FIELDS = [...LOOK_FIELDS, 'places'] as const

/** The `groma` mapping of a page: its id, and the look, tags and places of its new parts by their ids. */
function readGromaFields(value: unknown, problems: PageProblem[]): Pick<DraftPage, 'id' | typeof PART_FIELDS[number]> {
  const { id, ...maps } = isMapping(value) ? value : {}
  const known = (value === undefined || isMapping(value)) && (id === undefined || typeof id === 'string')
    && Object.entries(maps).every(([field, content]) => PART_FIELDS.some(name => name === field) && isMapping(content))
  if (!known) problems.push({ line: 1, message: 'groma in the frontmatter holds the id of the draft, and icons, colors, tags and places, each a mapping by part id' })
  const { icons = {}, colors = {}, tags = {}, places = {} } = (known ? maps : {}) as Record<string, Record<string, unknown>>
  return { ...(typeof id === 'string' ? { id } : {}), icons, colors, tags, places }
}

/** The list lines of a section. A wrapped line continues the text above it, and a quote below a line is its longer text. */
function listItems(lines: readonly SourceLine[], problems: PageProblem[], form: string): ListItem[] {
  const items: ListItem[] = []
  let continues: 'text' | 'quote' | undefined
  for (const { line, text } of lines) {
    if (text.trim() === '') { continues = undefined; continue }
    const item = items.at(-1)
    const marked = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/.exec(text.replaceAll('\t', '    '))
    const quoted = /^\s*> ?(.*)$/.exec(text)
    if (quoted !== null && item !== undefined) { item.quote.push(quoted[1]!); continues = 'quote' }
    else if (marked !== null) { items.push({ line, indent: marked[1]!.length, text: marked[2]!.trim(), quote: [] }); continues = 'text' }
    else if (item !== undefined && continues === 'quote') item.quote.push(text.trim())
    else if (item !== undefined && continues === 'text') item.text += ` ${text.trim()}`
    else problems.push({ line, message: `only list lines stand here, such as - ${form}` })
  }
  return items
}

const linkName = new RegExp(String.raw`^\[((?:\\.|[^[\]\\])*)\]${inlineLinkTarget}`)
const boldName = /^\*\*((?:\\.|[^*\\]|\*(?!\*))+)\*\*/
const idName = /^`([^`]+)`/

/** Takes back the escapes that `escapedTitle` in element-links.ts and `escapedFact` in write-page.ts put in. */
function unescaped(text: string): string {
  return text.replace(/\\([\\[\]`*_<|()])/g, '$1').trim()
}

/** The name a text starts with, and what follows it. A plain name reaches as far as `plain` matches. */
function readName(text: string, plain: RegExp): { name: PartName; rest: string } | undefined {
  const link = linkName.exec(text)
  if (link !== null) return { name: { form: 'link', text: unescaped(link[1]!), href: link[2]! }, rest: text.slice(link[0].length) }
  const bold = boldName.exec(text)
  if (bold !== null) return { name: { form: 'bold', text: unescaped(bold[1]!) }, rest: text.slice(bold[0].length) }
  const id = idName.exec(text)
  if (id !== null) return { name: { form: 'id', text: id[1]!.trim() }, rest: text.slice(id[0].length) }
  const name = plain.exec(text)
  if (name === null || name[0].trim() === '') return undefined
  return { name: { form: 'plain', text: unescaped(name[0]) }, rest: text.slice(name[0].length) }
}

/** Parentheses with at most one more pair inside, such as (component, C# (.NET 9)). */
const parentheses = /^\s*\(((?:\\.|[^()\\]|\((?:\\.|[^()\\])*\))*)\)/

/** The text behind the colon. Anything else that is left over cannot be read. */
function textBehind(rest: string): string | undefined {
  if (rest.trim() === '') return ''
  return /^\s*:\s*(.*)$/.exec(rest)?.[1]
}

/** The parentheses behind a name: `(built)` or `(gone)` say what became of the line, and any other holds facts. */
function readFacts(rest: string): Pick<PartLine, 'facts' | 'progress'> & { rest: string } {
  const facts: string[] = []
  let progress: PartLine['progress']
  for (let inside = parentheses.exec(rest); inside !== null; inside = parentheses.exec(rest)) {
    const content = inside[1]!.trim()
    if (content === 'built' || content === 'gone') progress = content
    else facts.push(...content.split(',').map(unescaped).filter(fact => fact !== ''))
    rest = rest.slice(inside[0].length)
  }
  return { facts, ...(progress === undefined ? {} : { progress }), rest }
}

function readPartLine(item: ListItem, problems: PageProblem[]): PartLine {
  const { line, indent } = item
  const unreadable = (message: string): PartLine => {
    problems.push({ line, message })
    return { line, indent, name: { form: 'unreadable', text: item.text }, struck: false, facts: [], text: '', overview: '' }
  }
  const [, struck, behindStruck = ''] = /^~~(.+)~~(.*)$/.exec(item.text) ?? []
  const read = struck === undefined ? readName(item.text, /^[^(`:]+/) : readName(struck, /^.+$/)
  if (read === undefined) return unreadable(`this names no part; write ${PART_FORMS}`)
  const behindName = read.rest + behindStruck
  const id = /^\s*`([^`]+)`/.exec(behindName)
  const { facts, progress, rest } = readFacts(behindName.slice(id?.[0].length ?? 0))
  const text = textBehind(rest)
  if (text === undefined) return unreadable(`"${rest.trim()}" cannot stand here; the text of a line follows a colon, as in ${PART_FORMS}`)
  return {
    line, indent, name: read.name, struck: struck !== undefined,
    ...(id === null ? {} : { id: id[1]!.trim() }), facts, ...(progress === undefined ? {} : { progress }),
    text, overview: item.quote.join('\n').trim(),
  }
}

/** Reads `Source → Target (technology): text`, the form of a connection and of a flow's step. */
function readArrowLine(item: ListItem, problems: PageProblem[]): ArrowLine | undefined {
  const source = readName(item.text, /^.+?(?=\s*(?:→|->))/)
  const arrow = source === undefined ? null : /^\s*(?:→|->)\s*/.exec(source.rest)
  const target = arrow === null ? undefined : readName(source!.rest.slice(arrow[0].length), /^[^(:]+/)
  const technology = target === undefined ? null : parentheses.exec(target.rest)
  const text = target === undefined ? undefined : textBehind(target.rest.slice(technology?.[0].length ?? 0))
  if (text === undefined) {
    problems.push({ line: item.line, message: 'write a connection as Source → Target (technology): what for; a name with a colon or parentheses in it stands in bold' })
    return undefined
  }
  return { line: item.line, source: source!.name, target: target!.name, technology: unescaped(technology?.[1] ?? ''), text }
}

function readArrowLines(lines: readonly SourceLine[], problems: PageProblem[]): ArrowLine[] {
  return listItems(lines, problems, 'Catalogue → Reviews (HTTP): Shows the stars').flatMap(item => readArrowLine(item, problems) ?? [])
}

/** Text above the first numbered step describes the flow. */
function readFlow(title: string, [heading, ...lines]: readonly SourceLine[], problems: PageProblem[]): FlowSection {
  const firstStep = lines.findIndex(({ text }) => /^\s*\d+[.)]\s/.test(text))
  if (firstStep === -1) problems.push({ line: heading!.line, message: 'a flow has numbered steps, such as 1. Catalogue → Reviews: Shows the stars' })
  const above = firstStep === -1 ? lines : lines.slice(0, firstStep)
  return {
    line: heading!.line,
    title,
    overview: above.map(({ text }) => text).join('\n').trim(),
    steps: firstStep === -1 ? [] : readArrowLines(lines.slice(firstStep), problems),
  }
}

/** The heading that a line of the plan needs, or undefined for a line of ordinary text. */
function neededHeading(item: ListItem): string | undefined {
  const { name, struck, facts } = readPartLine(item, [])
  if (isKindWord(facts[0]) || (struck && name.form === 'link')) return 'a line about a part stands under ## Parts'

  const arrow = readArrowLine(item, [])
  // An arrow alone can be ordinary text, such as "draft → approved".
  const isConnection = arrow !== undefined && (arrow.text !== '' || arrow.technology !== '')
  return isConnection ? 'a connection stands under ## Connections, and a step of a flow under ## Flow: <title>' : undefined
}

/** A section under any other heading is text about the draft, such as its open questions. The map would not show a plan in it. */
function readText(section: readonly SourceLine[], problems: PageProblem[]): string {
  for (const item of listItems(section, [], PART_FORMS)) {
    const message = neededHeading(item)
    if (message !== undefined) problems.push({ line: item.line, message, tolerated: true })
  }
  return section.map(({ text }) => text).join('\n').trim()
}

/** The lines of the page below the frontmatter, section by section; the first section is the text above any heading. */
function sectionsOf(content: string, lineBefore: number, problems: PageProblem[]): SourceLine[][] {
  const lines = content.split('\n')
  const first = lines.findIndex(text => text.trim() !== '')
  if (lines[first]?.startsWith('# ')) problems.push({ line: lineBefore + first + 1, message: 'the title of a draft stands in the frontmatter, so remove this heading' })
  const headings = sectionOfEachLine(lines)
  const sections: SourceLine[][] = [[]]
  lines.forEach((text, index) => {
    if (text.startsWith('## ') && text.trimEnd() === headings[index]) sections.push([])
    sections.at(-1)!.push({ line: lineBefore + index + 1, text })
  })
  return sections
}

/** Reads a page. A page with problems is read as far as it can be, so that one answer names every line at fault. */
export function readDraftPage(markdown: string): { page: DraftPage; problems: PageProblem[] } {
  const problems: PageProblem[] = []
  const { fields, content, lineBefore } = readFrontmatter(markdown.replaceAll('\r\n', '\n').trimStart(), problems)
  const { type, title, status, groma, ...otherFields } = fields
  if (type !== undefined && type !== DRAFT_TYPE) problems.push({ line: 1, message: `the type of a draft is ${DRAFT_TYPE}` })
  const page: DraftPage = {
    title: readTitle(title, problems), approved: status === 'stable', ...readGromaFields(groma, problems), otherFields,
    outcome: '', parts: [], connections: [], flows: [],
  }
  const prose: string[] = []
  for (const section of sectionsOf(content, lineBefore, problems)) {
    const [, heading = ''] = /^## +(.*?)\s*$/.exec(section[0]?.text ?? '') ?? []
    const flow = /^flow: *(.+)$/i.exec(heading)
    if (/^parts$/i.test(heading)) {
      page.parts.push(...listItems(section.slice(1), problems, PART_FORMS).map(item => readPartLine(item, problems)))
    } else if (/^connections$/i.test(heading)) page.connections.push(...readArrowLines(section.slice(1), problems))
    else if (flow !== null) page.flows.push(readFlow(flow[1]!, section, problems))
    else prose.push(readText(section, problems))
  }
  page.outcome = prose.filter(text => text !== '').join('\n\n')
  return { page, problems }
}
