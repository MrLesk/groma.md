import type { SavedAsset } from '../../../assets.ts'
import type { ArchitectureGraph, WorkItem } from '../../../types.ts'
import { chromeButton } from '../atoms/button.ts'
import {
  buildMarkdownRecords,
  configureMarkdownEnvironment,
  lookupRecordMap,
  resolveRecordToken,
  type MarkdownRecordTarget,
} from './context.ts'

export interface DetailsHistoryEntry<State> {
  state: State
  title: string
  scrollTop: number
}

export interface DetailsHistoryStack<State> {
  readonly size: number
  peek(): DetailsHistoryEntry<State> | undefined
  push(entry: DetailsHistoryEntry<State>): void
  pop(): DetailsHistoryEntry<State> | undefined
  clear(): void
}

export function createDetailsHistoryStack<State>(maxDepth = 24): DetailsHistoryStack<State> {
  const entries: DetailsHistoryEntry<State>[] = []
  return {
    get size(): number { return entries.length },
    peek: () => entries.at(-1),
    push(entry) {
      const top = entries.at(-1)
      if (top !== undefined && top.title === entry.title && JSON.stringify(top.state) === JSON.stringify(entry.state)) {
        top.scrollTop = entry.scrollTop
        return
      }
      if (entries.length >= maxDepth) entries.shift()
      entries.push(entry)
    },
    pop: () => entries.pop(),
    clear() { entries.length = 0 },
  }
}

export interface DetailsSessionBindings<State> {
  detailsHost: HTMLElement
  getWorld: () => ArchitectureGraph
  getTasks: () => readonly WorkItem[]
  uploadAsset?: (file: File) => Promise<SavedAsset>
  hasUnsavedWrite: () => boolean
  mayLeaveWrite: () => boolean
  isFileReaderOpen: () => boolean
  captureState: () => State
  restoreState: (state: State) => void
  navigateTarget: (target: MarkdownRecordTarget) => void
}

export interface MarkdownDetailsSession {
  refreshRecords(): void
  paintReturnButton(): void
  clearHistory(): void
}

function isModifiedClick(event: MouseEvent): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
}

export function bindMarkdownDetailsSession<State>(
  bindings: DetailsSessionBindings<State>,
): MarkdownDetailsSession {
  const stack = createDetailsHistoryStack<State>()
  let records: MarkdownRecordTarget[] = []
  let lookup = new Map<string, MarkdownRecordTarget>()
  let navigatingFromHistory = false

  const refreshRecords = (): void => {
    records = buildMarkdownRecords(bindings.getWorld(), bindings.getTasks())
    lookup = lookupRecordMap(records)
  }

  const openFromDetailsOrTab = (target: MarkdownRecordTarget, insideDialog = false): void => {
    if (insideDialog || bindings.hasUnsavedWrite()) {
      window.open(target.href, '_blank', 'noopener')
      return
    }
    if (!bindings.mayLeaveWrite()) return
    const currentTitle = bindings.detailsHost.querySelector('h1')?.textContent?.trim() || 'previous view'
    stack.push({
      state: bindings.captureState(),
      title: currentTitle,
      scrollTop: bindings.detailsHost.scrollTop,
    })
    navigatingFromHistory = true
    try {
      bindings.navigateTarget(target)
    } finally {
      navigatingFromHistory = false
    }
  }

  configureMarkdownEnvironment({
    records: () => records,
    lookup: () => lookup,
    uploadAsset: bindings.uploadAsset,
    openRecord: target => openFromDetailsOrTab(target, document.querySelector('dialog[open]') !== null),
  })
  refreshRecords()

  document.addEventListener('click', event => {
    if (isModifiedClick(event)) return
    const anchor = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a.md-record-link')
    if (!anchor) return
    const navId = anchor.dataset.navId
    const record = navId ? (records.find(item => item.representationId === navId && item.kind === anchor.dataset.navKind) ?? resolveRecordToken(navId, lookup)) : undefined
    if (record === undefined) return
    event.preventDefault()
    openFromDetailsOrTab(record, anchor.closest('dialog') !== null)
  })

  const paintReturnButton = (): void => {
    bindings.detailsHost.querySelector('.details-history-back')?.remove()
    if (bindings.isFileReaderOpen()) return
    const top = stack.peek()
    if (top === undefined) return
    bindings.detailsHost.querySelector('.flow-back')?.remove()
    const back = chromeButton(`Back to ${top.title}`, { glyph: '←' })
    back.classList.add('details-history-back')
    back.addEventListener('click', () => {
      if (!bindings.mayLeaveWrite()) return
      const entry = stack.pop()
      if (entry === undefined) return
      navigatingFromHistory = true
      try {
        bindings.restoreState(entry.state)
      } finally {
        navigatingFromHistory = false
      }
      bindings.detailsHost.scrollTop = entry.scrollTop
      queueMicrotask(() => { bindings.detailsHost.scrollTop = entry.scrollTop })
    })
    bindings.detailsHost.querySelector('.meta')?.before(back)
  }

  return {
    refreshRecords,
    paintReturnButton,
    clearHistory() {
      if (!navigatingFromHistory) stack.clear()
    },
  }
}
