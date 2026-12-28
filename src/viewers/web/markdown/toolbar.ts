import { redo, undo } from '@codemirror/commands'
import type { EditorView } from '@codemirror/view'

import {
  adjustIndentSpec,
  applyBlockStyleSpec,
  blockStyleOptions,
  insertCalloutSpec,
  insertCodeFenceSpec,
  insertDividerSpec,
  insertLinkSpec,
  insertSnippetSpec,
  insertTableSpec,
  runSpec,
  toggleInlineMarkSpec,
  toggleLinePrefixSpec,
  type CalloutKind,
} from './commands.ts'
import type { MarkdownRecordTarget } from './context.ts'

export interface ToolbarOptions {
  allowH2: boolean
  getView: () => EditorView | undefined
  getRecords: () => readonly MarkdownRecordTarget[]
  canUpload: () => boolean
  onPickFiles: () => void
}

export interface ToolbarHandle {
  element: HTMLElement
  setStyleLabel(label: string): void
  openLinkPopover(): void
  closePopovers(): void
}

const CALLOUT_CHOICES: readonly { kind: CalloutKind; label: string }[] = [
  { kind: 'NOTE', label: 'Note' },
  { kind: 'TIP', label: 'Tip' },
  { kind: 'IMPORTANT', label: 'Important' },
  { kind: 'WARNING', label: 'Warning' },
  { kind: 'CAUTION', label: 'Caution' },
]

const CODE_LANGUAGES: readonly { lang: string; label: string }[] = [
  { lang: 'ts', label: 'TypeScript' },
  { lang: 'json', label: 'JSON' },
  { lang: 'bash', label: 'Shell' },
  { lang: 'sql', label: 'SQL' },
  { lang: 'mermaid', label: 'Mermaid diagram' },
  { lang: '', label: 'Plain code block' },
]

function iconButton(label: string, glyph: string, onClick: () => void, extraClass = ''): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `md-tool-btn ${extraClass}`.trim()
  button.title = label
  button.setAttribute('aria-label', label)
  button.innerHTML = glyph
  button.addEventListener('mousedown', event => event.preventDefault())
  button.addEventListener('click', onClick)
  return button
}

function dividerEl(): HTMLElement {
  const sep = document.createElement('span')
  sep.className = 'md-tool-sep'
  sep.setAttribute('aria-hidden', 'true')
  return sep
}

function popoverWrap(trigger: HTMLButtonElement, panel: HTMLElement): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'md-popover-anchor'
  panel.classList.add('md-popover')
  panel.hidden = true
  wrap.append(trigger, panel)
  return wrap
}

function textInput(placeholder: string, ariaLabel: string): HTMLInputElement {
  const input = document.createElement('input')
  input.type = 'text'
  input.className = 'md-popover-input'
  input.placeholder = placeholder
  input.setAttribute('aria-label', ariaLabel)
  return input
}

function buildLinkPanel(getView: () => EditorView | undefined, closeAll: () => void): {
  panel: HTMLElement
  open: () => void
} {
  const panel = document.createElement('div')
  const urlInput = textInput('https:// or assets/file.png', 'Link URL')
  const labelInput = textInput('Label (optional)', 'Link text')
  const insertBtn = document.createElement('button')
  insertBtn.type = 'button'
  insertBtn.className = 'md-popover-submit'
  insertBtn.textContent = 'Insert link'
  const apply = (): void => {
    const view = getView()
    if (view && urlInput.value.trim() !== '') {
      runSpec(view, state => insertLinkSpec(state, urlInput.value, labelInput.value))
    }
    closeAll()
  }
  insertBtn.addEventListener('click', apply)
  for (const input of [urlInput, labelInput]) {
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault()
        event.stopPropagation()
        apply()
      }
    })
  }
  panel.append(urlInput, labelInput, insertBtn)
  return {
    panel,
    open() {
      const view = getView()
      const selected = view ? view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to) : ''
      urlInput.value = 'https://'
      labelInput.value = selected
      panel.hidden = false
      urlInput.focus()
      urlInput.select()
    },
  }
}

function buildRecordPanel(
  getView: () => EditorView | undefined,
  getRecords: () => readonly MarkdownRecordTarget[],
  closeAll: () => void,
): { panel: HTMLElement; open: () => void } {
  const panel = document.createElement('div')
  const search = document.createElement('input')
  search.type = 'text'
  search.className = 'md-popover-input'
  search.placeholder = 'Filter ID or title...'
  search.setAttribute('aria-label', 'Filter records')
  const list = document.createElement('div')
  list.className = 'md-popover-list'

  const renderRows = (): void => {
    const query = search.value.trim().toLowerCase()
    const matches = getRecords()
      .filter(item => {
        if (query === '') return true
        return item.id.toLowerCase().includes(query) || item.title.toLowerCase().includes(query)
      })
      .slice(0, 30)
    list.replaceChildren()
    if (matches.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'md-popover-empty'
      empty.textContent = 'No matching records'
      list.append(empty)
      return
    }
    for (const record of matches) {
      const row = document.createElement('button')
      row.type = 'button'
      row.className = 'md-popover-item'
      const code = document.createElement('code')
      code.textContent = record.id
      const title = document.createElement('span')
      title.textContent = record.title
      row.append(code, title)
      row.addEventListener('mousedown', event => event.preventDefault())
      row.addEventListener('click', () => {
        const view = getView()
        if (view) runSpec(view, state => insertSnippetSpec(state, record.id))
        closeAll()
      })
      list.append(row)
    }
  }
  search.addEventListener('input', renderRows)
  panel.append(search, list)
  return {
    panel,
    open() {
      search.value = ''
      renderRows()
      panel.hidden = false
      search.focus()
    },
  }
}

function buildTablePanel(getView: () => EditorView | undefined, closeAll: () => void): HTMLElement {
  const panel = document.createElement('div')
  const caption = document.createElement('div')
  caption.className = 'md-grid-caption'
  caption.textContent = 'Insert table'
  const grid = document.createElement('div')
  grid.className = 'md-table-grid'
  const cells: HTMLButtonElement[] = []

  const highlight = (activeRow: number, activeCol: number): void => {
    caption.textContent = activeRow > 0 ? `${activeRow} x ${activeCol} table` : 'Insert table'
    for (const cell of cells) {
      const r = Number(cell.dataset.row)
      const c = Number(cell.dataset.col)
      cell.classList.toggle('active', r <= activeRow && c <= activeCol)
    }
  }

  for (let row = 1; row <= 5; row += 1) {
    for (let col = 1; col <= 5; col += 1) {
      const cell = document.createElement('button')
      cell.type = 'button'
      cell.className = 'md-grid-cell'
      cell.dataset.row = String(row)
      cell.dataset.col = String(col)
      cell.setAttribute('aria-label', `Insert ${row} by ${col} table`)
      cell.addEventListener('mousedown', event => event.preventDefault())
      cell.addEventListener('mouseenter', () => highlight(row, col))
      cell.addEventListener('click', () => {
        const view = getView()
        if (view) runSpec(view, state => insertTableSpec(state, row, col))
        closeAll()
      })
      cells.push(cell)
      grid.append(cell)
    }
  }
  grid.addEventListener('mouseleave', () => highlight(0, 0))
  panel.append(caption, grid)
  return panel
}

export function createEditorToolbar(options: ToolbarOptions): ToolbarHandle {
  const bar = document.createElement('div')
  bar.className = 'md-toolbar'
  bar.setAttribute('role', 'toolbar')
  bar.setAttribute('aria-label', 'Markdown formatting')

  const panels: HTMLElement[] = []
  const closePopovers = (): void => {
    for (const panel of panels) panel.hidden = true
  }
  const togglePanel = (panel: HTMLElement, onOpen?: () => void): void => {
    const wasHidden = panel.hidden
    closePopovers()
    if (wasHidden) {
      if (onOpen) onOpen()
      else panel.hidden = false
    }
  }

  const exec = (fn: (view: EditorView) => void): void => {
    closePopovers()
    const view = options.getView()
    if (view) fn(view)
  }

  // Fixed-width 140px Text Style dropdown so sibling buttons never jump when style label changes
  const styleTrigger = document.createElement('button')
  styleTrigger.type = 'button'
  styleTrigger.className = 'md-style-trigger'
  styleTrigger.setAttribute('aria-label', 'Text style')
  const styleText = document.createElement('span')
  styleText.className = 'md-style-label'
  styleText.textContent = 'Normal text'
  const styleChevron = document.createElement('span')
  styleChevron.className = 'md-style-chevron'
  styleChevron.textContent = '▾'
  styleTrigger.append(styleText, styleChevron)
  styleTrigger.addEventListener('mousedown', event => event.preventDefault())

  const stylePanel = document.createElement('div')
  for (const choice of blockStyleOptions(options.allowH2)) {
    const item = document.createElement('button')
    item.type = 'button'
    item.className = `md-popover-item md-style-opt-${choice.id}`
    item.dataset.styleId = choice.id
    const label = document.createElement('span')
    label.textContent = choice.label
    const sample = document.createElement('code')
    sample.textContent = choice.sample
    item.append(label, sample)
    item.addEventListener('mousedown', event => event.preventDefault())
    item.addEventListener('click', () => exec(view => runSpec(view, state => applyBlockStyleSpec(state, choice.id))))
    stylePanel.append(item)
  }
  styleTrigger.addEventListener('click', () => togglePanel(stylePanel))
  panels.push(stylePanel)

  const linkMenu = buildLinkPanel(options.getView, closePopovers)
  panels.push(linkMenu.panel)
  const linkBtn = iconButton('Insert link (Cmd/Ctrl+K)', '🔗', () => togglePanel(linkMenu.panel, linkMenu.open))

  const recordMenu = buildRecordPanel(options.getView, options.getRecords, closePopovers)
  panels.push(recordMenu.panel)
  const recordBtn = iconButton('Reference record (@ID)', '@ID', () => togglePanel(recordMenu.panel, recordMenu.open), 'md-tool-text')

  const tablePanel = buildTablePanel(options.getView, closePopovers)
  panels.push(tablePanel)
  const tableBtn = iconButton('Insert table', '⊞', () => togglePanel(tablePanel))

  const calloutPanel = document.createElement('div')
  for (const choice of CALLOUT_CHOICES) {
    const item = document.createElement('button')
    item.type = 'button'
    item.className = 'md-popover-item'
    item.textContent = choice.label
    item.addEventListener('mousedown', event => event.preventDefault())
    item.addEventListener('click', () => exec(view => runSpec(view, state => insertCalloutSpec(state, choice.kind))))
    calloutPanel.append(item)
  }
  panels.push(calloutPanel)
  const calloutBtn = iconButton('Insert callout', '!', () => togglePanel(calloutPanel), 'md-tool-mono')

  const codePanel = document.createElement('div')
  for (const choice of CODE_LANGUAGES) {
    const item = document.createElement('button')
    item.type = 'button'
    item.className = 'md-popover-item'
    item.textContent = choice.label
    item.addEventListener('mousedown', event => event.preventDefault())
    item.addEventListener('click', () => exec(view => runSpec(view, state => insertCodeFenceSpec(state, choice.lang))))
    codePanel.append(item)
  }
  panels.push(codePanel)
  const codeBlockBtn = iconButton('Insert code or Mermaid block', '{ }', () => togglePanel(codePanel), 'md-tool-mono')

  bar.append(
    iconButton('Undo', '↶', () => exec(view => { undo(view); view.focus() })),
    iconButton('Redo', '↷', () => exec(view => { redo(view); view.focus() })),
    dividerEl(),
    popoverWrap(styleTrigger, stylePanel),
    dividerEl(),
    iconButton('Bold (Cmd/Ctrl+B)', '<strong>B</strong>', () => exec(view => runSpec(view, s => toggleInlineMarkSpec(s, '**', 'bold')))),
    iconButton('Italic (Cmd/Ctrl+I)', '<em>I</em>', () => exec(view => runSpec(view, s => toggleInlineMarkSpec(s, '*', 'italic')))),
    iconButton('Strikethrough', '<del>S</del>', () => exec(view => runSpec(view, s => toggleInlineMarkSpec(s, '~~', 'text')))),
    iconButton('Inline code (Cmd/Ctrl+E)', '&lt;/&gt;', () => exec(view => runSpec(view, s => toggleInlineMarkSpec(s, '`', 'code'))), 'md-tool-mono'),
    dividerEl(),
    iconButton('Bullet list', '•≡', () => exec(view => runSpec(view, s => toggleLinePrefixSpec(s, 'bullet'))), 'md-tool-mono'),
    iconButton('Numbered list', '1.', () => exec(view => runSpec(view, s => toggleLinePrefixSpec(s, 'ordered'))), 'md-tool-mono'),
    iconButton('Task checklist', '☑', () => exec(view => runSpec(view, s => toggleLinePrefixSpec(s, 'task')))),
    iconButton('Blockquote', '❝', () => exec(view => runSpec(view, s => toggleLinePrefixSpec(s, 'quote')))),
    iconButton('Outdent', '⇤', () => exec(view => runSpec(view, s => adjustIndentSpec(s, -1)))),
    iconButton('Indent', '⇥', () => exec(view => runSpec(view, s => adjustIndentSpec(s, 1)))),
    dividerEl(),
    popoverWrap(linkBtn, linkMenu.panel),
    popoverWrap(recordBtn, recordMenu.panel),
  )

  if (options.canUpload()) {
    bar.append(iconButton('Attach image or PDF', '📎', () => { closePopovers(); options.onPickFiles() }))
  }

  bar.append(
    popoverWrap(tableBtn, tablePanel),
    popoverWrap(calloutBtn, calloutPanel),
    popoverWrap(codeBlockBtn, codePanel),
    iconButton('Horizontal divider', '―', () => exec(view => runSpec(view, insertDividerSpec))),
  )

  return {
    element: bar,
    setStyleLabel(label: string) {
      styleText.textContent = label
    },
    openLinkPopover() {
      togglePanel(linkMenu.panel, linkMenu.open)
    },
    closePopovers,
  }
}
