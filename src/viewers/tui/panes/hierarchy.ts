import type { TextChunk } from '@opentui/core'

import type { GitRevision } from '../../../history/revisions.ts'
import { kindGlyph, kindLabel } from '../../atoms/kind.ts'
import { fitted, wrap } from '../atoms/text.ts'
import type { ViewerTheme } from '../atoms/theme.ts'
import type { HistoryState } from '../navigation-history.ts'
import type { TreeRow } from '../tree.ts'
import type { WorkRow, WorkSelection } from '../work/model.ts'
import { accent, bold, dim, kindMark, lineWidth, plain, styleRow, type Line, type PaneLines } from './text.ts'
import type { WorkItem } from '../../../types.ts'
import { taskRows } from '../work/rows.ts'

const legendKinds = [['actor', 'system'], ['container', 'component']] as const

/** The selection mark in the first column. */
function marker(theme: ViewerTheme, marked: boolean): TextChunk {
  return marked ? accent(theme, '▌') : plain(theme, ' ')
}

function treeRow(theme: ViewerTheme, row: TreeRow, selected: boolean, width: number): Line {
  const expand = row.hasChildren ? row.expanded ? '▾' : '▸' : ' '
  const suffix = row.hasChildren && !row.expanded ? ` (${row.count})` : ''
  const dimmed = row.origin === 'draft' || row.external
  const prefix = [
    marker(theme, selected),
    plain(theme, `${'  '.repeat(row.depth)}${expand} `),
    kindMark(theme, row.kind, row.external),
  ]
  const title = fitted(row.title, width - lineWidth(prefix) - suffix.length - 1)
  return [...prefix, (dimmed ? dim : plain)(theme, ` ${title}${suffix}`)]
}

/** The flows list, a rule, and the containment tree. The cursor row is recorded whether or not the pane has focus, and inverted only when it does. */
export function hierarchyLines(
  theme: ViewerTheme,
  width: number,
  commands: readonly { id: string; title: string }[],
  rows: readonly TreeRow[],
  selectionId: string | undefined,
  cursorId: string | undefined,
  activeActionId: string | undefined,
  focused: boolean,
): PaneLines {
  const lines: Line[] = []
  const ids: (string | undefined)[] = []
  let cursor: number | undefined
  const push = (id: string | undefined, line: Line, lit: boolean): void => {
    const atCursor = id !== undefined && id === cursorId
    if (atCursor) cursor = lines.length
    ids.push(id)
    lines.push(styleRow(theme, line, width, lit, atCursor && focused))
  }
  if (commands.length > 0) {
    push(undefined, [dim(theme, ' Flows')], false)
    for (const command of commands) {
      const lit = command.id === activeActionId
      push(command.id, [plain(theme, `${lit ? '☑' : '☐'} ${fitted(command.title, width - 2)}`)], lit)
    }
    push(undefined, [dim(theme, '─'.repeat(width))], false)
  }
  for (const row of rows) {
    const selected = row.id === selectionId
    push(row.id, treeRow(theme, row, selected, width), selected)
  }
  return { lines, cursor, ids }
}

export function legendLines(theme: ViewerTheme, width: number): Line[] {
  return [
    [dim(theme, '─'.repeat(width))],
    ...legendKinds.map(kinds => [plain(theme, kinds.map(kind => ` ${kindGlyph(kind)} ${kindLabel(kind)}`).join(''))]),
  ]
}

/** The commits that changed the architecture, newest first. The shown one is marked, and the one asked for says what became of it. */
export function revisionLines(
  theme: ViewerTheme,
  width: number,
  { revisions, cursor, unsupported }: HistoryState,
  { shownId, wantedId }: { shownId: string | undefined; wantedId: string | undefined },
  focused: boolean,
): PaneLines {
  const lines: Line[] = [[accent(theme, ' History')], []]
  if (!revisions?.length) return { lines: [...lines, [dim(theme, revisions ? ' No Groma revisions' : ' Reading revisions')]] }
  /** The date, or what became of the commit when the reader asked for it. The pane has no room for both. */
  const noteOf = ({ id, date }: GitRevision): string => {
    if (unsupported.has(id)) return 'Unsupported'
    return id === wantedId && id !== shownId ? 'Opening' : date.slice(0, 10)
  }
  const ids: (string | undefined)[] = [undefined, undefined]
  let cursorRow: number | undefined
  let cursorHeight = 1
  for (const [index, revision] of revisions.entries()) {
    const atCursor = index === cursor
    if (atCursor) cursorRow = lines.length
    const selected = revision.id === shownId
    const subject = atCursor ? wrap(revision.subject, width - 2) : [fitted(revision.subject, width - 2)]
    if (atCursor) cursorHeight = subject.length + 1
    for (const [row, text] of subject.entries()) {
      lines.push(styleRow(theme, [marker(theme, selected && row === 0), plain(theme, ` ${text}`)], width, selected, atCursor && focused))
      ids.push(revision.id)
    }
    lines.push(styleRow(theme, [plain(theme, ' '), dim(theme, `  ${revision.shortId} · ${noteOf(revision)}`)], width, false, atCursor && focused))
    ids.push(revision.id)
  }
  return { lines, ids, cursor: cursorRow, cursorHeight }
}

function statusMark(status: string, shown: readonly string[] | undefined): string {
  if (shown === undefined) return ''
  return shown.includes(status) ? '✓ ' : '○ '
}

/** Status groups and task rows; only the hierarchy supplies visibility controls. */
export function workListLines(
  theme: ViewerTheme,
  width: number,
  rows: readonly WorkRow[],
  selection: WorkSelection,
  shown: readonly string[] | undefined,
  focused: boolean,
  title = true,
): PaneLines {
  const lines: Line[] = title ? [[accent(theme, ' Backlog')], []] : []
  let cursor: number | undefined
  const task = (item: WorkItem): void => {
    const selected = selection.state === 'selected' && item.id === selection.taskId
    if (selected) cursor = lines.length
    lines.push(...taskRows(theme, item, width, selected, selected && focused))
  }
  for (const row of rows) {
    if (row.kind === 'task') {
      task(row.item)
      continue
    }
    const atCursor = selection.state === 'status' && selection.status === row.status
    if (atCursor) cursor = lines.length
    const mark = row.toggle ? statusMark(row.status, shown) : ''
    lines.push(styleRow(theme, [plain(theme, row.expanded ? ' ▾ ' : ' ▸ '), bold(theme, `${mark}${row.status} (${row.count})`)], width, false, atCursor && focused))
  }
  return { lines, cursor }
}
