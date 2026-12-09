import { createHtmlRenderer } from '@comark/html'
import type { ComarkPlugin, ElementNode, Node } from 'comark'
import security from 'comark/plugins/security'
import taskList from 'comark/plugins/task-list'

import {
  lookupRecordMap,
  markdownEnvironment,
  resolveRecordToken,
  type MarkdownRecordTarget,
} from './context.ts'

const CALLOUT_TITLES: Readonly<Record<string, string>> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
}

const SKIP_AUTOLINK_TAGS = new Set(['a', 'code', 'pre', 'script', 'style'])
const ALLOWED_TAGS = [
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'em', 'del', 's', 'code', 'pre',
  'blockquote', 'ul', 'ol', 'li', 'a', 'img',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'hr', 'br', 'input', 'label', 'span', 'div',
]

function isElementNode(node: Node): node is ElementNode {
  return Array.isArray(node) && typeof node[0] === 'string'
}

function normalizeAssetUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const match = raw.match(/^(?:\.\/|(?:\.\.\/)+)?assets\/([A-Za-z0-9._-]+\.(?:png|jpe?g|gif|webp|svg|avif|pdf))([?#].*)?$/i)
  return match ? `assets/${match[1]}${match[2] ?? ''}` : undefined
}

function extractPlainCallout(element: ElementNode): string {
  const pattern = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*\r?\n?/i
  const first = element[2]
  if (typeof first === 'string') {
    const match = first.match(pattern)
    if (!match) return ''
    element[2] = first.slice(match[0].length)
    return match[1]!.toLowerCase()
  }
  if (Array.isArray(first) && first[0] === 'p' && typeof first[2] === 'string') {
    const match = first[2].match(pattern)
    if (!match) return ''
    first[2] = first[2].slice(match[0].length)
    return match[1]!.toLowerCase()
  }
  return ''
}

function upgradeCallout(element: ElementNode): void {
  const props = element[1] as Record<string, unknown>
  const callout = extractPlainCallout(element)
  const title = CALLOUT_TITLES[callout]
  if (title === undefined) return
  props.class = `md-callout md-callout-${callout}`
  element.splice(2, 0, ['div', { class: 'md-callout-title' }, title])
}

function upgradeExplicitLink(
  element: ElementNode,
  lookup: ReadonlyMap<string, MarkdownRecordTarget>,
): void {
  const props = element[1] as Record<string, unknown>
  const normalizedAsset = normalizeAssetUrl(props.href)
  if (normalizedAsset !== undefined) {
    props.href = normalizedAsset
    return
  }
  const href = typeof props.href === 'string' ? props.href : ''
  const titleId = typeof props.title === 'string' ? props.title.trim() : ''
  const record = titleId !== '' && /\.md(?:#.*)?$/i.test(href) ? lookup.get(titleId) : undefined
  if (record === undefined) return
  props.href = record.href
  props.class = 'md-record-link'
  props['data-nav-kind'] = record.kind
  props['data-nav-id'] = record.representationId
  props.title = `${record.subtitle}: ${record.title}`
}

const CANDIDATE_TOKEN = /(?<![A-Za-z0-9_./=-])(@?[A-Za-z][A-Za-z0-9]*-[A-Za-z0-9.-]*|@[a-z][a-z0-9-]*|[a-z][a-z0-9]*)(?![A-Za-z0-9_.-])/g

export function autolinkTextNodes(
  text: string,
  lookup: ReadonlyMap<string, MarkdownRecordTarget>,
): Node[] {
  if (lookup.size === 0 || text === '') return [text]
  const out: Node[] = []
  let cursor = 0
  for (const match of text.matchAll(CANDIDATE_TOKEN)) {
    const token = match[1]!
    const index = match.index ?? 0
    const record = resolveRecordToken(token, lookup)
    if (record === undefined) continue
    if (index > cursor) out.push(text.slice(cursor, index))
    out.push([
      'a',
      {
        class: 'md-record-link',
        href: record.href,
        'data-nav-kind': record.kind,
        'data-nav-id': record.representationId,
        title: `${record.subtitle}: ${record.title}`,
      },
      token,
    ])
    cursor = index + token.length
  }
  if (out.length === 0) return [text]
  if (cursor < text.length) out.push(text.slice(cursor))
  return out
}

function transformNode(
  element: ElementNode,
  lookup: ReadonlyMap<string, MarkdownRecordTarget>,
): void {
  const tag = element[0].toLowerCase()
  if (tag === 'blockquote') upgradeCallout(element)
  if (tag === 'img') {
    const props = element[1] as Record<string, unknown>
    const normalized = normalizeAssetUrl(props.src)
    if (normalized !== undefined) props.src = normalized
    props.loading = 'lazy'
  }
  if (tag === 'a') upgradeExplicitLink(element, lookup)
  if (SKIP_AUTOLINK_TAGS.has(tag)) return

  const nextChildren: Node[] = []
  for (const child of element.slice(2) as Node[]) {
    if (typeof child === 'string') {
      nextChildren.push(...autolinkTextNodes(child, lookup))
    } else {
      if (isElementNode(child)) transformNode(child, lookup)
      nextChildren.push(child)
    }
  }
  element.splice(2, element.length - 2, ...nextChildren)
}

function gromaAstPlugin(getLookup: () => ReadonlyMap<string, MarkdownRecordTarget>): ComarkPlugin {
  return {
    name: 'groma-markdown',
    post(state) {
      const lookup = getLookup()
      const nextRoot: Node[] = []
      for (const node of state.tree.nodes as Node[]) {
        if (typeof node === 'string') {
          nextRoot.push(...autolinkTextNodes(node, lookup))
        } else {
          if (isElementNode(node)) transformNode(node, lookup)
          nextRoot.push(node)
        }
      }
      state.tree.nodes = nextRoot as typeof state.tree.nodes
    },
  }
}

let activeLookupRef: ReadonlyMap<string, MarkdownRecordTarget> = new Map()

const sharedRenderer = createHtmlRenderer({
  registerDefaultPlugins: false,
  autoClose: false,
  plugins: [
    taskList(),
    gromaAstPlugin(() => activeLookupRef),
    security({
      allowedTags: ALLOWED_TAGS,
      allowedProtocols: ['http', 'https', 'mailto'],
      allowDataImages: false,
    }),
  ],
})

const HTML_CACHE_LIMIT = 256
const htmlCache = new Map<string, string>()

function cacheKey(markdown: string, lookup: ReadonlyMap<string, MarkdownRecordTarget>): string {
  const ids = [...lookup.values()].map(item => `${item.kind}:${item.representationId}`).join(',')
  return `${ids}\0${markdown}`
}

function rememberHtml(key: string, html: string): void {
  if (htmlCache.size >= HTML_CACHE_LIMIT) {
    const oldest = htmlCache.keys().next().value
    if (oldest !== undefined) htmlCache.delete(oldest)
  }
  htmlCache.set(key, html)
}

let renderQueue = Promise.resolve()

export async function renderMarkdownHtml(
  markdown: string,
  records?: readonly MarkdownRecordTarget[],
): Promise<string> {
  if (markdown.trim() === '') return ''
  const lookup = records === undefined ? markdownEnvironment().lookup() : lookupRecordMap(records)
  const key = cacheKey(markdown, lookup)
  const cached = htmlCache.get(key)
  if (cached !== undefined) return cached
  const task = renderQueue.then(async () => {
    activeLookupRef = lookup
    const rendered = await sharedRenderer(markdown)
    rememberHtml(key, rendered)
    return rendered
  })
  renderQueue = task.then(() => {}, () => {})
  return task
}

export function markdownBlock(markdown: string, className = 'overview'): HTMLElement {
  const box = document.createElement('div')
  box.className = `md-prose ${className}`.trim()
  if (markdown.trim() === '') return box
  const lookup = markdownEnvironment().lookup()
  const cached = htmlCache.get(cacheKey(markdown, lookup))
  if (cached !== undefined) {
    box.innerHTML = cached
    return box
  }
  box.textContent = markdown
  void renderMarkdownHtml(markdown).then(html => {
    box.innerHTML = html
  })
  return box
}
