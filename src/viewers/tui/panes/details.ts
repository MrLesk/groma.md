import { TextAttributes } from '@opentui/core'

import { copiesOfSymbol, type OperationCopies } from '../../../architecture-findings.ts'
import { pairDescriptions, type RelationshipPair } from '../../relationship-text.ts'
import { kindLabel } from '../../atoms/kind.ts'
import type { ProjectProfile } from '../../../project-profile.ts'
import { startOf, textWidth, wrap } from '../atoms/text.ts'
import type { ViewerTheme } from '../atoms/theme.ts'
import type { Choice } from '../choices.ts'
import type { TerminalViewModel } from '../model.ts'
import { KEYS_BOX, MARKS_BOX } from '../keys.ts'
import type { DetailsTab } from '../navigation.ts'
import { elementsById, selectionPairs } from '../navigation-selection.ts'
import { flowsThrough } from '../../flows.ts'
import { workRowId, workRows, workRowSelection, type WorkListSettings } from '../work/model.ts'
import { workListLines } from './hierarchy.ts'
import { taskFileRows } from './code.ts'
import type {
  AnnotatedElement,
  ArchitectureFinding,
  ArchitectureFlow,
  WorkChecklistItem,
  WorkItem,
  WorkItemDetails,
} from '../../../types.ts'
import type { TaskFileDiff } from '../../source/diff.ts'
import type { CodeDeclaration, CodeFile, CodeSymbol } from '../../source/structure.ts'
import { accent, bold, chunk, dim, kindMark, lineWidth, plain, styleRow, type Line, type PaneLines } from './text.ts'

export const DETAILS_TABS: readonly DetailsTab[] = ['what', 'how', 'tasks']
export const DETAILS_TAB_NAMES: Record<DetailsTab, string> = { what: 'What', how: 'How', tasks: 'Tasks' }

type Elements = ReadonlyMap<string, AnnotatedElement>

function heading(theme: ViewerTheme, value: string, width: number): Line {
  return [dim(theme, `${value} ${'─'.repeat(Math.max(0, width - value.length - 1))}`)]
}

function technologyRows(theme: ViewerTheme, element: AnnotatedElement, width: number): Line[] {
  const technology = (element.technology ?? '').split(',').map(part => part.trim()).filter(part => part.length > 0)
  return prose(theme, 'Technology', technology.join(' · '), width)
}

/** A text behind its mark, beside which it wraps. */
function markedLines(theme: ViewerTheme, mark: Line, text: string, width: number): Line[] {
  const markWidth = lineWidth(mark)
  const indent = [plain(theme, ' '.repeat(markWidth))]
  return wrap(text, width - markWidth).map((line, index) => [...(index === 0 ? mark : indent), plain(theme, line)])
}

/** Adds a row on which the cursor can stand. All its lines come into view together. */
function addRow(pane: PaneLines, lines: readonly Line[], atCursor: boolean): void {
  if (atCursor) {
    pane.cursor = pane.lines.length
    pane.cursorHeight = lines.length
  }
  pane.lines.push(...lines)
}

/** A file's outline rows as the How tab lists them: each declaration, followed by a type's members. */
export function outlineSymbols(file: CodeFile): (CodeDeclaration | CodeSymbol)[] {
  return file.declarations.flatMap(declaration => [declaration, ...(declaration.kind === 'type' ? declaration.members : [])])
}

/** The details cursor key of an outline row; row: the symbol's position among its file's outline rows. */
export function outlineRowKey(file: string, row: number): string {
  return `${file}#${row}`
}

/** Wrap within the indentation, keeping short names and their details on one line. */
function outlineLines(theme: ViewerTheme, width: number, indent: string, name: string, facts: string): Line[] {
  const available = Math.max(1, width - indent.length)
  const lines: Line[] = wrap(name, available, 'code').map(part => [plain(theme, indent + part)])
  if (!facts) return lines
  const last = lines.at(-1)
  const suffix = ` · ${facts}`
  if (last !== undefined && lineWidth(last) + suffix.length <= width) {
    last.push(dim(theme, suffix))
  } else {
    for (const part of wrap(facts, available)) lines.push([dim(theme, indent + part)])
  }
  return lines
}

function symbolRows(
  theme: ViewerTheme,
  width: number,
  file: string,
  symbol: CodeDeclaration | CodeSymbol,
  selected: boolean,
  findings: readonly ArchitectureFinding[],
): { lines: Line[]; copies: Line[] } {
  const kind = 'kind' in symbol ? symbol.kind : 'member'
  const indent = kind === 'member' ? '    ' : '  '
  const callable = kind === 'function' || kind === 'member'
  const name = callable ? `${symbol.name}()` : symbol.name
  const facts = [
    symbol.entry && kind !== 'member' ? 'entry' : undefined,
    symbol.visibility,
    callable ? undefined : kind,
    `line ${symbol.line}`,
  ]
  const lines = outlineLines(theme, width, indent, name, facts.filter(fact => fact !== undefined).join(' · '))
  return {
    lines: lines.map(line => styleRow(theme, line, width, false, selected)),
    copies: copyLines(theme, copiesOfSymbol(findings, file, symbol), width, `${indent}  `),
  }
}

function copyLines(
  theme: ViewerTheme,
  copies: OperationCopies | undefined,
  width: number,
  indent: string,
): Line[] {
  if (copies === undefined) return []
  const lines: Line[] = []
  const available = Math.max(1, width - indent.length)
  for (const copy of copies.copies) {
    lines.push(...wrap(`${copy.name}()`, available, 'code').map(row => [plain(theme, `${indent}${row}`)]))
    lines.push(...wrap(`${copy.file}:${copy.startLine}`, available, 'code').map(row => [dim(theme, `${indent}${row}`)]))
  }
  if (copies.similar) lines.push([dim(theme, `${indent}not identical`)])
  return lines
}

/** Each file with its line count, then its declarations in authored order once the structure is read. */
function howLines(
  theme: ViewerTheme,
  element: AnnotatedElement,
  world: TerminalViewModel,
  width: number,
  actionCursor: string | undefined,
  structure: readonly CodeFile[] | undefined,
): PaneLines {
  const lines = technologyRows(theme, element, width)
  const pane: PaneLines = { lines }
  if (element.code.length === 0) return pane
  lines.push([], heading(theme, 'Code', width))
  const findings = world.findings ?? []
  const seen = new Set<string>()
  for (const reference of element.code) {
    if (seen.has(reference.file)) continue
    seen.add(reference.file)
    const count = reference.lines === undefined ? '' : `${reference.lines} lines`
    lines.push(...outlineLines(theme, width, '', reference.file, count))
    const outline = structure?.find(file => file.file === reference.file)
    if (outline === undefined) continue
    for (const [index, symbol] of outlineSymbols(outline).entries()) {
      const selected = outlineRowKey(reference.file, index) === actionCursor
      const rows = symbolRows(theme, width, reference.file, symbol, selected, findings)
      addRow(pane, rows.lines, selected)
      lines.push(...rows.copies)
    }
  }
  return pane
}

/** Beneath a lit row: each relationship it summarizes with both exact ends, led by its description when there are several. */
function exactLines(theme: ViewerTheme, row: RelationshipPair, byId: Elements, width: number): Line[] {
  const combined = row.relationships.length > 1
  return row.relationships.flatMap(relationship => [
    ...(combined ? wrap(relationship.description, width - 2).map(line => [plain(theme, `  ${line}`)]) : []),
    ...wrap(`${byId.get(relationship.source)?.title ?? relationship.source} → ${byId.get(relationship.target)?.title ?? relationship.target}`, width - 2)
      .map(line => [dim(theme, `  ${line}`)]),
  ])
}

/** The other element first, then what the relationship does: beside the name when both fit in a line, else beneath it. */
function relationshipLines(theme: ViewerTheme, row: RelationshipPair, byId: Elements, width: number, lit: boolean, atCursor: boolean): Line[] {
  const { kind, external, title } = byId.get(row.peerId)!
  const mark = [dim(theme, row.outgoing ? '→ ' : '← '), kindMark(theme, kind, external), plain(theme, ' ')]
  const description = pairDescriptions(row).join('; ')
  const beside = description === '' ? '' : ` · ${description}`
  const fitsBeside = lineWidth(mark) + textWidth(title + beside) <= width
  const name = fitsBeside ? [[...mark, plain(theme, title), dim(theme, beside)]] : markedLines(theme, mark, title, width)
  const beneath = fitsBeside ? [] : wrap(description, width - 2).map(line => [dim(theme, `  ${line}`)])
  return [
    ...name.map(line => styleRow(theme, line, width, lit, atCursor)),
    ...beneath.map(line => styleRow(theme, line, width, lit, false)),
    ...(lit ? exactLines(theme, row, byId, width) : []),
  ]
}

function childRows(theme: ViewerTheme, { kind, children }: Choice, byId: Elements, width: number): Line[] {
  if (children.length === 0) return []
  return [[], heading(theme, kind === 'group' ? 'Members' : 'Children', width), ...children.flatMap(id => {
    const child = byId.get(id)!
    return markedLines(theme, [kindMark(theme, child.kind, child.external), plain(theme, ' ')], child.title, width)
  })]
}

/** Component task groups browse and open records without owning map filters. */
function componentTaskLines(theme: ViewerTheme, element: AnnotatedElement, world: TerminalViewModel, width: number, actionCursor: string | undefined, settings?: WorkListSettings): PaneLines {
  const rows = workRows(world, settings, element.representationId)
  const row = rows.find(row => workRowId(row) === actionCursor)
  return workListLines(theme, width, rows, row === undefined ? { state: 'cleared' } : workRowSelection(row), undefined, true, false)
}

function flowChoiceLines(theme: ViewerTheme, title: string, width: number, active: boolean, atCursor: boolean): Line[] {
  return markedLines(theme, [plain(theme, active ? '☑ ' : '☐ ')], title, width).map(line => styleRow(theme, line, width, active, atCursor))
}

function whatLines(theme: ViewerTheme, choice: Choice, world: TerminalViewModel, byId: Elements, width: number, pickedId: string | undefined, actionCursor: string | undefined): PaneLines {
  const lines: Line[] = choice.overview ? [[], ...wrap(choice.overview, width).map(row => [plain(theme, row)])] : []
  const pane: PaneLines = { lines }
  lines.push(...prose(theme, 'Tags', (choice.tags ?? []).join(' · '), width))
  const rows = selectionPairs(world, choice.representationId)
  if (rows.length > 0) lines.push([], heading(theme, 'Relationships', width))
  for (const row of rows) {
    const { id } = row.relationships[0]!
    const atCursor = id === actionCursor
    addRow(pane, relationshipLines(theme, row, byId, width, id === pickedId, atCursor), atCursor)
  }
  const flows = flowsThrough(choice.representationId, world)
  if (flows.length > 0) lines.push([], heading(theme, 'Flows', width))
  for (const { id, title } of flows) {
    const atCursor = id === actionCursor
    addRow(pane, flowChoiceLines(theme, title, width, id === pickedId, atCursor), atCursor)
  }
  lines.push(...childRows(theme, choice, byId, width))
  return pane
}

/** What it is, and whether the code or a person says so. */
function kindLine(theme: ViewerTheme, choice: Choice): Line {
  if (choice.kind === 'group') return [plain(theme, 'Group')]
  const { kind, external, origin } = choice
  return [
    kindMark(theme, kind, external),
    chunk(` ${kindLabel(kind, external)}`, theme.foreground, external ? TextAttributes.DIM : 0),
    dim(theme, ' · '),
    chunk(origin, theme[origin], TextAttributes.BOLD),
  ]
}

/** The chosen element under one tab, or the chosen group, which has only the first: its kind line, then meaning or evidence. */
export function detailsLines(
  theme: ViewerTheme,
  choice: Choice,
  world: TerminalViewModel,
  width: number,
  tab: DetailsTab,
  /** The picked flow, or the first relationship of the picked pair. */
  pickedId: string | undefined,
  actionCursor: string | undefined,
  structure: readonly CodeFile[] | undefined,
  workList?: WorkListSettings,
): PaneLines {
  const body = choice.kind === 'group' || tab === 'what'
    ? whatLines(theme, choice, world, elementsById(world), width, pickedId, actionCursor)
    : tab === 'how'
    ? howLines(theme, choice, world, width, actionCursor, structure)
    : componentTaskLines(theme, choice, world, width, actionCursor, workList)
  return {
    ...body,
    lines: [kindLine(theme, choice), ...body.lines],
    ...(body.cursor === undefined ? {} : { cursor: body.cursor + 1 }),
  }
}

/** The complete authored scenario, with the selected step as the reading cursor. */
export function flowLines(theme: ViewerTheme, world: TerminalViewModel, flow: ArchitectureFlow, selectedStep: number | undefined, width: number): PaneLines {
  const lines: Line[] = [...wrap(flow.title, width).map(row => [bold(theme, row)]), []]
  if (flow.description) lines.push(...wrap(flow.description, width).map(row => [bold(theme, row)]), [])
  lines.push(...wrap(flow.overview, width).map(row => [plain(theme, row)]), [])
  const titles = new Map(world.elements.map(element => [element.id, element.title]))
  let cursor: number | undefined
  flow.steps.forEach((step, index) => {
    const active = selectedStep === index
    if (active) cursor = lines.length
    lines.push(...wrap(`${index + 1}. ${step.action}`, width).map(row => [active ? accent(theme, row) : plain(theme, row)]))
    const ends = `${titles.get(step.source) ?? step.source} → ${titles.get(step.target) ?? step.target}`
    lines.push(...wrap(ends, width - 2).map(row => [dim(theme, `  ${row}`)]), [])
  })
  return { lines, cursor }
}

/** Keep room for the task facts and paths below the opening paragraph. */
function taskReason(description: string, width: number): string[] {
  const paragraph = description.trim().split(/\n\s*\n/, 1)[0]!.replace(/\s+/g, ' ')
  const rows = wrap(paragraph, width)
  const limit = 8
  if (rows.length <= limit) return rows
  return [...rows.slice(0, limit - 1), `${startOf(rows[limit - 1]!, width - 1)}…`]
}

/** A task summary starts with its title before execution facts. */
export function taskLines(theme: ViewerTheme, item: WorkItem, width: number, description?: string): Line[] {
  const lines: Line[] = wrap(item.title, width).map(row => [bold(theme, row)])
  const reason = taskReason(description ?? '', width)
  if (reason.length) lines.push([], ...reason.map(row => [plain(theme, row)]))
  if (item.acceptanceCriteriaCount > 0) {
    lines.push([], heading(theme, `Acceptance criteria · ${item.acceptanceCriteriaCompleted}/${item.acceptanceCriteriaCount}`, width))
  }
  return [...lines, ...taskExecutionLines(theme, item, width).lines]
}

type TaskLink = { file: string } | { reference: string }
type TaskLines = PaneLines & { links: (TaskLink | undefined)[] }

function taskExecutionLines(theme: ViewerTheme, item: WorkItem, width: number, details?: WorkItemDetails, files?: TaskFileDiff[]): TaskLines {
  const state = [item.status, ...item.assignees].join(' · ')
  const lines: Line[] = [[], heading(theme, 'Execution', width), ...wrap(state, width).map(row => [accent(theme, row)])]
  lines.push(...prose(theme, 'Plan', details?.implementationPlan ?? '', width))
  const links: TaskLines['links'] = lines.map(() => undefined)
  for (const [kind, title, values] of [['file', 'Modified files', item.modifiedFiles], ['reference', 'References', item.references]] as const) {
    if (values.length === 0) continue
    lines.push([], heading(theme, title, width))
    links.push(undefined, undefined)
    for (const value of values) {
      const rows = kind === 'file'
        ? taskFileRows(theme, value, files?.find(file => file.file === value), width)
        : wrap(value, width).map(row => [plain(theme, row)])
      lines.push(...rows)
      const link = kind === 'file' ? { file: value } : { reference: value }
      links.push(...rows.map(() => link))
    }
  }
  return { lines, links }
}

/** The project profile, read-only: its description, then the overview. */
export function profileLines(theme: ViewerTheme, project: ProjectProfile, width: number): Line[] {
  const description = project.description === undefined ? [] : wrap(project.description, width).map(row => [dim(theme, row)])
  const lines: Line[] = [...description]
  if (!project.overviewBlocks.length) {
    const overview = wrap(project.overview, width).map(row => [plain(theme, row)])
    return [...lines, ...overview]
  }
  for (const { marker, spans } of project.overviewBlocks) {
    if (lines.length && !marker) lines.push([])
    const paint = spans.every(span => span.styles.includes('strong')) ? bold : plain
    const text = spans.map(span => span.text).join('').replace(/\s+/g, ' ')
    const prefix = marker ? `${marker} ` : ''
    lines.push(...wrap(prefix + text, width).map(row => [paint(theme, row)]))
  }
  return lines
}

/** Each label in bold, with its meaning in a column beside it. */
function labelledLines(theme: ViewerTheme, rows: typeof KEYS_BOX, width: number): Line[] {
  const labelWidth = Math.max(...rows.map(row => row.label.length)) + 2
  return rows.flatMap(row => wrap(row.meaning, width - labelWidth).map((line, index) => [
    bold(theme, (index === 0 ? row.label : '').padEnd(labelWidth)),
    plain(theme, line),
  ]))
}

/** The keys box: what the marks on the map say, then every key the viewer handles. */
export function keysLines(theme: ViewerTheme, width: number): Line[] {
  return [
    ...MARKS_BOX.flatMap(({ title, marks }) => [
      heading(theme, title, width),
      ...labelledLines(theme, marks.map(({ glyph, meaning }) => ({ label: glyph, meaning })), width),
      [],
    ]),
    heading(theme, 'Keys', width), ...labelledLines(theme, KEYS_BOX, width),
  ]
}

function checklist(theme: ViewerTheme, title: string, items: readonly WorkChecklistItem[], width: number): Line[] {
  if (items.length === 0) return []
  const done = items.filter(item => item.checked).length
  return [[], heading(theme, `${title} · ${done}/${items.length}`, width), ...items.flatMap(item => {
    return wrap(item.text, width - 2).map((row, index) => [plain(theme, index === 0 ? (item.checked ? '✓ ' : '○ ') : '  '), (item.checked ? dim : plain)(theme, row)])
  })]
}

function prose(theme: ViewerTheme, title: string, value: string, width: number): Line[] {
  if (value.trim() === '') return []
  return [[], heading(theme, title, width), ...value.split('\n').flatMap(paragraph => paragraph === '' ? [[]] : wrap(paragraph, width).map(row => [plain(theme, row)]))]
}

/** Task definition precedes execution, files, notes and comments in both opening paths. */
function taskRecordContent(theme: ViewerTheme, item: WorkItem, details: WorkItemDetails | undefined, width: number, files?: TaskFileDiff[]): TaskLines {
  const lines: Line[] = wrap(item.title, width).map(row => [bold(theme, row)])
  if (details === undefined) return { lines, links: [] }
  const definition = [
    ...lines,
    ...prose(theme, 'Description', details.description, width),
    ...checklist(theme, 'Acceptance criteria', details.acceptanceCriteria, width),
    ...checklist(theme, 'Definition of Done', details.definitionOfDone, width),
  ]
  const execution = taskExecutionLines(theme, item, width, details, files)
  return {
    lines: [...definition, ...execution.lines,
      ...prose(theme, 'Notes', details.implementationNotes, width),
      ...details.comments.flatMap(comment => prose(theme, comment.author, comment.body, width))],
    links: [...definition.map(() => undefined), ...execution.links],
  }
}

/** The visible reading cursor moves through prose and links without skipping either. */
export function taskRecordView(theme: ViewerTheme, item: WorkItem, details: WorkItemDetails | undefined, width: number, row: number | undefined, files?: TaskFileDiff[]): TaskLines {
  const content = taskRecordContent(theme, item, details, width, files)
  return { ...content, cursor: row, lines: content.lines.map((line, index) => index === row
    ? styleRow(theme, line, width, false, true) : line) }
}
