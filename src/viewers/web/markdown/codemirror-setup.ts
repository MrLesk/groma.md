import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { RangeSetBuilder, type Extension } from '@codemirror/state'
import {
  Decoration,
  EditorView,
  ViewPlugin,
  keymap,
  placeholder as cmPlaceholder,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { GFM } from '@lezer/markdown'

import { insertSnippetSpec, toggleInlineMarkSpec } from './commands.ts'
import { resolveRecordToken, type MarkdownRecordTarget } from './context.ts'
import { htmlToMarkdown } from './html-to-markdown.ts'

export interface CodeMirrorSetupOptions {
  placeholder?: string
  minHeadingLevel: number
  getLookup: () => ReadonlyMap<string, MarkdownRecordTarget>
  onChange: (nextValue: string) => void
  onSelectionChange: (view: EditorView) => void
  onOpenLinkPopover: () => void
  onUploadFiles: (files: File[]) => void
  onRecordHover: (info: { record: MarkdownRecordTarget; anchorRect: DOMRect } | null) => void
}

export function ensureDomEnvironment(host: HTMLElement): void {
  const win = host.ownerDocument.defaultView as (Window & typeof globalThis) | null
  if (!win) return
  const globals = globalThis as Record<string, unknown>
  if (globals.MutationObserver === undefined && win.MutationObserver) {
    globals.MutationObserver = win.MutationObserver
  }
  if (globals.Window === undefined && win.Window) {
    globals.Window = win.Window
  }
  if (typeof win.requestAnimationFrame !== 'function') {
    win.requestAnimationFrame = callback => win.setTimeout(() => callback(Date.now()), 16)
    win.cancelAnimationFrame = id => win.clearTimeout(id)
  }
  const rangeProto = win.Range?.prototype
  if (rangeProto && typeof rangeProto.getClientRects !== 'function') {
    const emptyRect = {
      x: 0, y: 0, top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0,
      toJSON: () => ({}),
    } as DOMRect
    rangeProto.getClientRects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList
    rangeProto.getBoundingClientRect = () => emptyRect
  }
}

const markdownHighlightStyle = HighlightStyle.define([
  { tag: tags.heading1, fontWeight: '700' },
  { tag: tags.heading2, fontWeight: '700' },
  { tag: tags.heading3, fontWeight: '650' },
  { tag: tags.heading4, fontWeight: '600' },
  { tag: tags.heading5, fontWeight: '600' },
  { tag: tags.heading6, fontWeight: '600', color: 'var(--muted)' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: 'var(--muted)' },
  { tag: tags.monospace, fontFamily: "'SF Mono', ui-monospace, Menlo, monospace" },
  { tag: [tags.url, tags.link], color: 'var(--highlight-text)' },
  { tag: [tags.processingInstruction, tags.meta], color: 'var(--muted)' },
])

const HEADING_DECORATIONS = [
  Decoration.line({ class: 'cm-md-h1' }),
  Decoration.line({ class: 'cm-md-h2' }),
  Decoration.line({ class: 'cm-md-h3' }),
  Decoration.line({ class: 'cm-md-h4' }),
  Decoration.line({ class: 'cm-md-h5' }),
  Decoration.line({ class: 'cm-md-h6' }),
]
const QUOTE_LINE = Decoration.line({ class: 'cm-md-quote' })
const CODE_LINE = Decoration.line({ class: 'cm-md-codeblock' })
const TABLE_LINE = Decoration.line({ class: 'cm-md-table' })
const HR_LINE = Decoration.line({ class: 'cm-md-hr' })

const RECORD_TOKEN = /(?<![A-Za-z0-9_./=-])(@?[A-Za-z][A-Za-z0-9]*-[A-Za-z0-9.-]*|@[a-z][a-z0-9-]*|[a-z][a-z0-9]*)(?![A-Za-z0-9_.-])/g

function lineDecorationFor(text: string, inFence: boolean): Decoration | undefined {
  if (inFence) return CODE_LINE
  const heading = text.match(/^ {0,3}(#{1,6})\s+/)
  if (heading) return HEADING_DECORATIONS[heading[1]!.length - 1]
  if (/^ {0,3}>\s?/.test(text)) return QUOTE_LINE
  if (/^ {0,3}(?:---|\*\*\*|___)\s*$/.test(text)) return HR_LINE
  if (/^ {0,3}\|.*\|/.test(text)) return TABLE_LINE
  return undefined
}

function decorateRecordTokensOnLine(
  builder: RangeSetBuilder<Decoration>,
  lineFrom: number,
  text: string,
  lookup: ReadonlyMap<string, MarkdownRecordTarget>,
): void {
  if (lookup.size === 0) return
  for (const match of text.matchAll(RECORD_TOKEN)) {
    const token = match[1]!
    const record = resolveRecordToken(token, lookup)
    if (record === undefined) continue
    const from = lineFrom + (match.index ?? 0)
    builder.add(from, from + token.length, Decoration.mark({
      class: 'cm-record-link',
      attributes: {
        'data-record-id': record.id,
        title: `${record.subtitle}: ${record.title} (Cmd/Ctrl+Click opens new tab)`,
      },
    }))
  }
}

function nextFenceState(currentFence: string, fenceMatch: RegExpMatchArray | null): string {
  if (!fenceMatch) return currentFence
  const delim = fenceMatch[1]!
  if (currentFence === '') return delim
  return delim[0] === currentFence[0] && delim.length >= currentFence.length ? '' : currentFence
}

function buildEditorDecorations(
  view: EditorView,
  lookup: ReadonlyMap<string, MarkdownRecordTarget>,
): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>()
  const doc = view.state.doc
  let fence = ''
  for (let num = 1; num <= doc.lines; num += 1) {
    const line = doc.line(num)
    const fenceMatch = line.text.match(/^ {0,3}(`{3,}|~{3,})/)
    const isFenceLine = fenceMatch !== null
    const lineDeco = isFenceLine ? CODE_LINE : lineDecorationFor(line.text, fence !== '')
    if (lineDeco !== undefined) builder.add(line.from, line.from, lineDeco)
    if (!isFenceLine && fence === '') decorateRecordTokensOnLine(builder, line.from, line.text, lookup)
    fence = nextFenceState(fence, fenceMatch)
  }
  return builder.finish()
}

function createDecorationPlugin(getLookup: () => ReadonlyMap<string, MarkdownRecordTarget>) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = buildEditorDecorations(view, getLookup())
      }
      update(update: ViewUpdate): void {
        if (update.docChanged || update.viewportChanged) {
          this.decorations = buildEditorDecorations(update.view, getLookup())
        }
      }
    },
    { decorations: instance => instance.decorations },
  )
}

function extractMediaFiles(files: FileList | null | undefined): File[] {
  if (!files || files.length === 0) return []
  return [...files].filter(file => file.type.startsWith('image/') || file.type === 'application/pdf' || /\.(?:png|jpe?g|gif|webp|svg|avif|pdf)$/i.test(file.name))
}

function createDomHandlers(options: CodeMirrorSetupOptions): Extension {
  return EditorView.domEventHandlers({
    paste(event, view) {
      const files = extractMediaFiles(event.clipboardData?.files)
      if (files.length > 0) {
        event.preventDefault()
        options.onUploadFiles(files)
        return true
      }
      const html = event.clipboardData?.getData('text/html') ?? ''
      const plain = event.clipboardData?.getData('text/plain') ?? ''
      if (html !== '' && !/^ {0,3}(?:```|~~~|#|\* |- |\d+\. |> )/.test(plain)) {
        const converted = htmlToMarkdown(html, { minHeadingLevel: options.minHeadingLevel })
        if (converted !== '' && converted !== plain.trim()) {
          event.preventDefault()
          view.dispatch(insertSnippetSpec(view.state, converted))
          return true
        }
      }
      return false
    },
    drop(event) {
      const files = extractMediaFiles(event.dataTransfer?.files)
      if (files.length === 0) return false
      event.preventDefault()
      options.onUploadFiles(files)
      return true
    },
    mousedown(event) {
      if (!(event.metaKey || event.ctrlKey) || event.button !== 0) return false
      const linkEl = (event.target as HTMLElement | null)?.closest<HTMLElement>('.cm-record-link')
      const recordId = linkEl?.dataset.recordId
      const record = recordId ? resolveRecordToken(recordId, options.getLookup()) : undefined
      if (record === undefined) return false
      event.preventDefault()
      window.open(record.href, '_blank', 'noopener')
      return true
    },
    mouseover(event) {
      const linkEl = (event.target as HTMLElement | null)?.closest<HTMLElement>('.cm-record-link')
      const recordId = linkEl?.dataset.recordId
      const record = recordId ? resolveRecordToken(recordId, options.getLookup()) : undefined
      if (linkEl && record !== undefined) {
        options.onRecordHover({ record, anchorRect: linkEl.getBoundingClientRect() })
      }
      return false
    },
  })
}

export function buildMarkdownExtensions(options: CodeMirrorSetupOptions): Extension[] {
  const extensions: Extension[] = [
    history(),
    EditorView.lineWrapping,
    markdown({ extensions: [GFM] }),
    syntaxHighlighting(markdownHighlightStyle),
    createDecorationPlugin(options.getLookup),
    createDomHandlers(options),
    keymap.of([
      {
        key: 'Mod-b',
        run: view => { view.dispatch(toggleInlineMarkSpec(view.state, '**', 'bold')); return true },
      },
      {
        key: 'Mod-i',
        run: view => { view.dispatch(toggleInlineMarkSpec(view.state, '*', 'italic')); return true },
      },
      {
        key: 'Mod-Shift-x',
        run: view => { view.dispatch(toggleInlineMarkSpec(view.state, '~~', 'strikethrough')); return true },
      },
      {
        key: 'Mod-e',
        run: view => { view.dispatch(toggleInlineMarkSpec(view.state, '`', 'code')); return true },
      },
      {
        key: 'Mod-k',
        run: () => { options.onOpenLinkPopover(); return true },
      },
      ...historyKeymap,
      ...defaultKeymap,
    ]),
    EditorView.updateListener.of(update => {
      if (update.docChanged) options.onChange(update.state.doc.toString())
      if (update.docChanged || update.selectionSet) options.onSelectionChange(update.view)
    }),
  ]
  if (options.placeholder) extensions.push(cmPlaceholder(options.placeholder))
  return extensions
}
