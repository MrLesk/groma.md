import { EditorSelection, type ChangeSpec, type EditorState, type TransactionSpec } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

export type BlockStyle = 'p' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
export type ListKind = 'bullet' | 'ordered' | 'task' | 'quote'
export type CalloutKind = 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION'

export interface BlockStyleOption {
  id: BlockStyle
  label: string
  sample: string
}

const ALL_STYLE_OPTIONS: readonly BlockStyleOption[] = [
  { id: 'p', label: 'Normal text', sample: 'Aa' },
  { id: 'h2', label: 'Heading 2', sample: 'H2' },
  { id: 'h3', label: 'Heading 3', sample: 'H3' },
  { id: 'h4', label: 'Heading 4', sample: 'H4' },
  { id: 'h5', label: 'Heading 5', sample: 'H5' },
  { id: 'h6', label: 'Small / Caption', sample: 'H6' },
]

export function blockStyleOptions(allowH2: boolean): readonly BlockStyleOption[] {
  return allowH2 ? ALL_STYLE_OPTIONS : ALL_STYLE_OPTIONS.filter(option => option.id !== 'h2')
}

const STYLE_PREFIX: Readonly<Record<BlockStyle, string>> = {
  p: '',
  h2: '## ',
  h3: '### ',
  h4: '#### ',
  h5: '##### ',
  h6: '###### ',
}

const HEADING_LABELS: Readonly<Record<number, string>> = {
  1: 'Heading 1',
  2: 'Heading 2',
  3: 'Heading 3',
  4: 'Heading 4',
  5: 'Heading 5',
  6: 'Small / Caption',
}

export function currentBlockStyleLabel(state: EditorState): string {
  const line = state.doc.lineAt(state.selection.main.head).text
  const match = line.match(/^ {0,3}(#{1,6})\s+/)
  if (!match) return 'Normal text'
  return HEADING_LABELS[match[1]!.length] ?? 'Normal text'
}

export function cursorPosition(state: EditorState): { line: number; col: number } {
  const head = state.selection.main.head
  const line = state.doc.lineAt(head)
  return { line: line.number, col: head - line.from + 1 }
}

function selectedLineNumbers(state: EditorState): { first: number; last: number } {
  const range = state.selection.main
  const first = state.doc.lineAt(range.from).number
  const endPos = Math.max(range.to, range.from)
  const endLine = state.doc.lineAt(endPos)
  const last = range.to > range.from && range.to === endLine.from && endLine.number > first
    ? endLine.number - 1
    : endLine.number
  return { first, last }
}

export function applyBlockStyleSpec(state: EditorState, style: BlockStyle): TransactionSpec {
  const { first, last } = selectedLineNumbers(state)
  const prefix = STYLE_PREFIX[style]
  const changes: ChangeSpec[] = []
  for (let num = first; num <= last; num += 1) {
    const line = state.doc.line(num)
    const stripped = line.text.replace(/^ {0,3}#{1,6}\s+/, '')
    changes.push({ from: line.from, to: line.to, insert: `${prefix}${stripped}` })
  }
  return { changes }
}

export function toggleInlineMarkSpec(state: EditorState, marker: string, placeholder: string): TransactionSpec {
  const { from, to } = state.selection.main
  const len = marker.length
  const selected = state.sliceDoc(from, to)
  const before = from >= len ? state.sliceDoc(from - len, from) : ''
  const after = to + len <= state.doc.length ? state.sliceDoc(to, to + len) : ''
  if (before === marker && after === marker) {
    return {
      changes: [
        { from: from - len, to: from, insert: '' },
        { from: to, to: to + len, insert: '' },
      ],
      selection: EditorSelection.range(from - len, to - len),
    }
  }
  if (selected.length >= len * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
    const unwrapped = selected.slice(len, selected.length - len)
    return {
      changes: { from, to, insert: unwrapped },
      selection: EditorSelection.range(from, from + unwrapped.length),
    }
  }
  const inner = selected === '' ? placeholder : selected
  const inserted = `${marker}${inner}${marker}`
  return {
    changes: { from, to, insert: inserted },
    selection: EditorSelection.range(from + len, from + len + inner.length),
  }
}

const LIST_MATCHERS: Readonly<Record<ListKind, RegExp>> = {
  bullet: /^(\s*)[-*+]\s+(?!\[[ xX]\]\s)/,
  ordered: /^(\s*)\d+\.\s+/,
  task: /^(\s*)[-*+]\s+\[[ xX]\]\s+/,
  quote: /^(\s*)>\s?/,
}

const ANY_LIST_PREFIX = /^(\s*)(?:[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+\.\s+|>\s?)/

function prefixForKind(kind: ListKind, index: number): string {
  switch (kind) {
    case 'bullet': return '- '
    case 'ordered': return `${index + 1}. `
    case 'task': return '- [ ] '
    case 'quote': return '> '
  }
}

export function toggleLinePrefixSpec(state: EditorState, kind: ListKind): TransactionSpec {
  const { first, last } = selectedLineNumbers(state)
  const matcher = LIST_MATCHERS[kind]
  const lines = Array.from({ length: last - first + 1 }, (_, idx) => state.doc.line(first + idx))
  const allMatch = lines.every(line => line.text.trim() === '' || matcher.test(line.text))
  const changes: ChangeSpec[] = lines.map((line, idx) => {
    if (allMatch) {
      const removed = line.text.replace(matcher, '$1')
      return { from: line.from, to: line.to, insert: removed }
    }
    const stripped = line.text.replace(ANY_LIST_PREFIX, '$1')
    const indent = stripped.match(/^\s*/)?.[0] ?? ''
    const rest = stripped.slice(indent.length)
    return { from: line.from, to: line.to, insert: `${indent}${prefixForKind(kind, idx)}${rest}` }
  })
  return { changes }
}

export function adjustIndentSpec(state: EditorState, delta: 1 | -1): TransactionSpec {
  const { first, last } = selectedLineNumbers(state)
  const changes: ChangeSpec[] = []
  for (let num = first; num <= last; num += 1) {
    const line = state.doc.line(num)
    if (delta > 0) {
      changes.push({ from: line.from, to: line.from, insert: '  ' })
    } else if (line.text.startsWith('  ')) {
      changes.push({ from: line.from, to: line.from + 2, insert: '' })
    } else if (line.text.startsWith('\t') || line.text.startsWith(' ')) {
      changes.push({ from: line.from, to: line.from + 1, insert: '' })
    }
  }
  return { changes }
}

export function insertLinkSpec(state: EditorState, url: string, label?: string): TransactionSpec {
  const { from, to } = state.selection.main
  const selected = state.sliceDoc(from, to)
  const text = (label?.trim() || selected || url).trim()
  const target = url.trim() || 'https://'
  const snippet = `[${text}](${target})`
  return {
    changes: { from, to, insert: snippet },
    selection: EditorSelection.cursor(from + snippet.length),
  }
}

export function insertSnippetSpec(state: EditorState, snippet: string): TransactionSpec {
  const { from, to } = state.selection.main
  return {
    changes: { from, to, insert: snippet },
    selection: EditorSelection.cursor(from + snippet.length),
  }
}

function separatorPadding(atEdge: boolean, hasTwoNewlines: boolean, hasOneNewline: boolean): string {
  if (atEdge || hasTwoNewlines) return ''
  return hasOneNewline ? '\n' : '\n\n'
}

function blockBoundaries(state: EditorState, from: number, to: number): { lead: string; trail: string } {
  const before = from > 0 ? state.sliceDoc(Math.max(0, from - 2), from) : ''
  const after = to < state.doc.length ? state.sliceDoc(to, Math.min(state.doc.length, to + 2)) : ''
  const lead = separatorPadding(from === 0, before.endsWith('\n\n'), before.endsWith('\n'))
  const trail = separatorPadding(to === state.doc.length, after.startsWith('\n\n'), after.startsWith('\n'))
  return { lead, trail }
}

export function insertBlockSpec(state: EditorState, block: string, cursorOffsetInBlock?: number): TransactionSpec {
  const { from, to } = state.selection.main
  const { lead, trail } = blockBoundaries(state, from, to)
  const inserted = `${lead}${block}${trail}`
  const cursor = from + lead.length + (cursorOffsetInBlock ?? block.length)
  return {
    changes: { from, to, insert: inserted },
    selection: EditorSelection.cursor(cursor),
  }
}

export function insertCalloutSpec(state: EditorState, kind: CalloutKind): TransactionSpec {
  const selected = state.sliceDoc(state.selection.main.from, state.selection.main.to).trim()
  const body = selected === '' ? 'Details' : selected.split('\n').join('\n> ')
  const header = `> [!${kind}]\n> `
  return insertBlockSpec(state, `${header}${body}`, header.length + body.length)
}

export function insertCodeFenceSpec(state: EditorState, language: string): TransactionSpec {
  const selected = state.sliceDoc(state.selection.main.from, state.selection.main.to).trim()
  const sample = language === 'mermaid'
    ? 'flowchart LR\n  A[Source] --> B[Target]'
    : (selected || '')
  const open = `\`\`\`${language}\n`
  return insertBlockSpec(state, `${open}${sample}\n\`\`\``, open.length + sample.length)
}

export function insertTableSpec(state: EditorState, rows: number, cols: number): TransactionSpec {
  const safeCols = Math.max(1, Math.min(8, cols))
  const safeRows = Math.max(1, Math.min(12, rows))
  const header = `| ${Array.from({ length: safeCols }, (_, col) => `Column ${col + 1}`).join(' | ')} |`
  const divider = `| ${Array.from({ length: safeCols }, () => '---').join(' | ')} |`
  const body = Array.from({ length: safeRows }, () =>
    `| ${Array.from({ length: safeCols }, () => '   ').join(' | ')} |`)
  return insertBlockSpec(state, [header, divider, ...body].join('\n'))
}

export function insertDividerSpec(state: EditorState): TransactionSpec {
  return insertBlockSpec(state, '---')
}

export function runSpec(view: EditorView, build: (state: EditorState) => TransactionSpec): void {
  view.dispatch(build(view.state))
  view.focus()
}
