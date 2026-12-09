import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

import { currentBlockStyleLabel, cursorPosition, insertSnippetSpec, runSpec } from './commands.ts'
import { buildMarkdownExtensions, ensureDomEnvironment } from './codemirror-setup.ts'
import {
  markdownEnvironment,
  readSavedEditorMode,
  saveEditorMode,
  type KeyValueStorage,
  type MarkdownEditorMode,
  type MarkdownRecordTarget,
} from './context.ts'
import { renderMarkdownHtml } from './render-markdown.ts'
import { createEditorToolbar } from './toolbar.ts'

export interface MarkdownEditorFieldOptions {
  name: string
  label: string
  value?: string
  required?: boolean
  allowH2?: boolean
  placeholder?: string
  storage?: KeyValueStorage | null
  onModeChange?: (mode: MarkdownEditorMode) => void
}

export interface MarkdownEditorFieldHandle {
  element: HTMLElement
  textarea: HTMLTextAreaElement
  view: EditorView
  getValue(): string
  setValue(next: string): void
  setMode(mode: MarkdownEditorMode): void
  focus(): void
}

const MODES: readonly { id: MarkdownEditorMode; label: string }[] = [
  { id: 'write', label: 'Write' },
  { id: 'split', label: 'Split' },
  { id: 'preview', label: 'Preview' },
]

function storageOrLocal(explicit?: KeyValueStorage | null): KeyValueStorage | null {
  if (explicit !== undefined) return explicit
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function createHoverCard(onInspect: (record: MarkdownRecordTarget) => void): {
  card: HTMLElement
  show: (record: MarkdownRecordTarget, rect: DOMRect) => void
  hide: () => void
} {
  const card = document.createElement('div')
  card.className = 'md-hover-card'
  card.hidden = true
  const meta = document.createElement('span')
  meta.className = 'md-hover-card-meta'
  const title = document.createElement('strong')
  const inspectBtn = document.createElement('button')
  inspectBtn.type = 'button'
  inspectBtn.textContent = 'Inspect'
  const externalLink = document.createElement('a')
  externalLink.target = '_blank'
  externalLink.rel = 'noopener'
  externalLink.title = 'Open in new tab'
  externalLink.textContent = '↗'
  card.append(meta, title, inspectBtn, externalLink)

  let activeRecord: MarkdownRecordTarget | undefined
  let hideTimer: ReturnType<typeof setTimeout> | undefined

  const clearTimer = (): void => {
    if (hideTimer !== undefined) clearTimeout(hideTimer)
    hideTimer = undefined
  }
  const scheduleHide = (): void => {
    clearTimer()
    hideTimer = setTimeout(() => { card.hidden = true }, 240)
  }
  card.addEventListener('mouseenter', clearTimer)
  card.addEventListener('mouseleave', scheduleHide)
  inspectBtn.addEventListener('click', () => {
    card.hidden = true
    if (activeRecord !== undefined) onInspect(activeRecord)
  })

  return {
    card,
    show(record, rect) {
      clearTimer()
      activeRecord = record
      meta.textContent = `${record.id} · ${record.subtitle}`
      title.textContent = record.title
      externalLink.href = record.href
      card.style.left = `${Math.max(8, Math.min(rect.left, (globalThis.innerWidth ?? 1024) - 320))}px`
      card.style.top = `${Math.max(8, rect.bottom + 6)}px`
      card.hidden = false
    },
    hide: scheduleHide,
  }
}

export function createMarkdownEditorField(options: MarkdownEditorFieldOptions): MarkdownEditorFieldHandle {
  const storage = storageOrLocal(options.storage)
  const allowH2 = options.allowH2 === true
  const initialValue = options.value ?? ''

  const root = document.createElement('div')
  root.className = 'md-editor-field'

  const head = document.createElement('div')
  head.className = 'md-editor-head'
  const titleEl = document.createElement('span')
  titleEl.className = 'field-title'
  titleEl.textContent = options.label

  const modeBar = document.createElement('div')
  modeBar.className = 'md-mode-tabs'
  modeBar.setAttribute('role', 'tablist')
  const modeButtons = MODES.map(choice => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'md-mode-tab'
    btn.dataset.mode = choice.id
    btn.setAttribute('role', 'tab')
    btn.textContent = choice.label
    modeBar.append(btn)
    return btn
  })
  head.append(titleEl, modeBar)

  const shell = document.createElement('div')
  shell.className = 'md-editor-shell'

  const fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = 'image/*,application/pdf'
  fileInput.multiple = true
  fileInput.hidden = true

  const textarea = document.createElement('textarea')
  textarea.className = 'md-synced-textarea'
  textarea.name = options.name
  textarea.defaultValue = initialValue
  textarea.value = initialValue
  textarea.required = options.required === true
  textarea.tabIndex = -1
  textarea.setAttribute('aria-label', `${options.label} Markdown`)

  const workArea = document.createElement('div')
  workArea.className = 'md-work-area'
  const cmHost = document.createElement('div')
  cmHost.className = 'md-cm-host'
  const previewPane = document.createElement('div')
  previewPane.className = 'md-preview-pane md-prose'
  previewPane.setAttribute('role', 'region')
  previewPane.setAttribute('aria-label', `${options.label} preview`)
  workArea.append(cmHost, previewPane)

  const footer = document.createElement('div')
  footer.className = 'md-editor-footer'
  const attachNote = document.createElement('button')
  attachNote.type = 'button'
  attachNote.className = 'md-footer-attach'
  const defaultFooterNote = (): string => markdownEnvironment().uploadAsset
    ? 'Attach images or PDFs by dragging, pasting, or clicking here'
    : 'Markdown formatting enabled'
  attachNote.textContent = defaultFooterNote()
  attachNote.addEventListener('click', () => {
    if (markdownEnvironment().uploadAsset) fileInput.click()
  })
  const cursorReadout = document.createElement('span')
  cursorReadout.className = 'md-cursor-pos'
  cursorReadout.textContent = 'Ln 1, Col 1'
  footer.append(attachNote, cursorReadout)

  let editorView: EditorView | undefined
  let currentMode: MarkdownEditorMode = readSavedEditorMode(storage)
  let previewSeq = 0
  let syncingExternal = false

  const hover = createHoverCard(record => {
    const openRecord = markdownEnvironment().openRecord
    if (openRecord) openRecord(record)
    else window.open(record.href, '_blank', 'noopener')
  })

  const refreshPreview = (): void => {
    if (currentMode === 'write') return
    const seq = ++previewSeq
    const currentText = textarea.value
    void renderMarkdownHtml(currentText).then(html => {
      if (seq !== previewSeq) return
      previewPane.innerHTML = html === '' ? '<p class="ghost">Nothing to preview</p>' : html
    })
  }

  const uploadFiles = async (files: File[]): Promise<void> => {
    const uploader = markdownEnvironment().uploadAsset
    if (!uploader || !editorView || files.length === 0) return
    for (const file of files) {
      attachNote.textContent = `Uploading ${file.name}...`
      try {
        const saved = await uploader(file)
        const suffix = files.length > 1 ? '\n' : ''
        runSpec(editorView, state => insertSnippetSpec(state, `${saved.markdown}${suffix}`))
        attachNote.textContent = defaultFooterNote()
      } catch (error) {
        attachNote.textContent = error instanceof Error ? error.message : String(error)
      }
    }
  }

  fileInput.addEventListener('change', () => {
    const picked = fileInput.files ? [...fileInput.files] : []
    fileInput.value = ''
    void uploadFiles(picked)
  })

  const toolbar = createEditorToolbar({
    allowH2,
    getView: () => editorView,
    getRecords: () => markdownEnvironment().records(),
    canUpload: () => Boolean(markdownEnvironment().uploadAsset),
    onPickFiles: () => fileInput.click(),
  })

  ensureDomEnvironment(cmHost)
  const view = new EditorView({
    state: EditorState.create({
      doc: initialValue,
      extensions: buildMarkdownExtensions({
        placeholder: options.placeholder,
        minHeadingLevel: allowH2 ? 2 : 3,
        getLookup: () => markdownEnvironment().lookup(),
        onChange(nextValue) {
          textarea.value = nextValue
          if (!syncingExternal) {
            textarea.dispatchEvent(new Event('input', { bubbles: true }))
          }
          refreshPreview()
        },
        onSelectionChange(activeView) {
          toolbar.setStyleLabel(currentBlockStyleLabel(activeView.state))
          const pos = cursorPosition(activeView.state)
          cursorReadout.textContent = `Ln ${pos.line}, Col ${pos.col}`
        },
        onOpenLinkPopover: () => toolbar.openLinkPopover(),
        onUploadFiles: files => { void uploadFiles(files) },
        onRecordHover(info) {
          if (info) hover.show(info.record, info.anchorRect)
        },
      }),
    }),
    parent: cmHost,
  })
  editorView = view
  cmHost.addEventListener('mouseleave', () => hover.hide())

  const setMode = (mode: MarkdownEditorMode): void => {
    currentMode = mode
    saveEditorMode(mode, storage)
    toolbar.closePopovers()
    workArea.dataset.editorMode = mode
    toolbar.element.hidden = mode === 'preview'
    cmHost.hidden = mode === 'preview'
    previewPane.hidden = mode === 'write'
    for (const button of modeButtons) {
      button.setAttribute('aria-selected', String(button.dataset.mode === mode))
    }
    refreshPreview()
    options.onModeChange?.(mode)
  }

  for (const button of modeButtons) {
    button.addEventListener('click', () => setMode(button.dataset.mode as MarkdownEditorMode))
  }

  const setValue = (next: string): void => {
    textarea.defaultValue = next
    textarea.value = next
    const current = view.state.doc.toString()
    if (current !== next) {
      syncingExternal = true
      try {
        view.dispatch({ changes: { from: 0, to: current.length, insert: next } })
      } finally {
        syncingExternal = false
      }
    }
    refreshPreview()
  }

  textarea.addEventListener('focus', () => view.focus())
  textarea.addEventListener('invalid', () => {
    if (currentMode === 'preview') setMode('write')
    view.focus()
  })

  queueMicrotask(() => {
    const form = root.closest('form')
    form?.addEventListener('reset', () => {
      queueMicrotask(() => setValue(textarea.defaultValue))
    })
  })

  shell.append(toolbar.element, workArea, footer)
  root.append(head, shell, fileInput, textarea, hover.card)
  setMode(currentMode)

  return {
    element: root,
    textarea,
    view,
    getValue: () => textarea.value,
    setValue,
    setMode,
    focus: () => view.focus(),
  }
}
