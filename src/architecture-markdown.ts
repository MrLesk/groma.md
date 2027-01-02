import path from 'node:path'

import { createMarkdownParser } from 'comark'
import frontmatter from 'comark/plugins/frontmatter'
import taskList from 'comark/plugins/task-list'

import type {
  ArchitectureDocument,
  MarkdownElement,
  MarkdownNode,
} from './types.ts'

/**
 * Parses OKF architecture Markdown as standard CommonMark + GFM tables and task lists,
 * without Comark's raw-HTML or MDC component capture swallowing angle-bracket generics or `::` lines.
 */
export const parseArchitectureMarkdown = createMarkdownParser({
  registerDefaultPlugins: false,
  autoClose: false,
  plugins: [frontmatter(), taskList()],
})

/** Normalizes Windows backslashes and leading `./` on repository-relative CLI or API file paths. */
export function normalizeRepositoryPath(value: string): string {
  const posix = value.trim().replaceAll('\\', '/').replace(/^(?:\.\/)+/, '')
  return posix === '' ? value.trim() : path.posix.normalize(posix)
}

type InvalidMarkdown = (code: string, sourceFilename: string, message: string) => never

export function nodeText(node: MarkdownNode | undefined): string {
  if (typeof node === 'string') return node
  if (!Array.isArray(node)) return ''
  return (node.slice(2) as MarkdownNode[]).map(nodeText).join('')
}

export function collectNodes(
  node: MarkdownNode | MarkdownNode[] | undefined,
  tag: string,
  collected: MarkdownElement[] = [],
): MarkdownElement[] {
  if (!Array.isArray(node)) return collected
  const values = node as unknown[]
  const isAstNode = typeof values[0] === 'string'
  if (isAstNode && node[0] === tag) collected.push(node as MarkdownElement)
  const children = (isAstNode ? values.slice(2) : values) as MarkdownNode[]
  for (const child of children) collectNodes(child, tag, collected)
  return collected
}

/** Everything in a record's Markdown body above its first level-two section (`## ...`) outside fenced code. */
export function leadingSectionSource(body: string): string {
  const lines = body.replaceAll('\r\n', '\n').split('\n')
  const firstSection = sectionOfEachLine(lines).findIndex(section => section !== undefined)
  return (firstSection === -1 ? lines : lines.slice(0, firstSection)).join('\n').trim()
}

export function elementOverview(
  document: ArchitectureDocument,
  invalid: InvalidMarkdown,
): string {
  if (collectNodes(document.nodes, 'h1').length > 0) {
    invalid(
      'INVALID_ELEMENT',
      document.sourceFilename,
      'body must not duplicate title with a level-one heading',
    )
  }
  return leadingSectionSource(document.body)
}

/** Top-level tables and the level-two headings that determine what their rows mean. */
export function* sectionTables(document: ArchitectureDocument) {
  let section = ''
  for (const node of document.nodes) {
    if (!Array.isArray(node)) continue
    if (node[0] === 'h2') section = nodeText(node).trim()
    if (node[0] === 'table') yield { section, table: node }
  }
}

export function tableRows(table: MarkdownElement): MarkdownElement[] {
  return collectNodes(table, 'tbody').flatMap(body => collectNodes(body, 'tr'))
}

export function tableHeaderNames(table: MarkdownElement): string[] {
  const headerRow = collectNodes(table, 'tr')[0]
  const cells = headerRow?.slice(2).filter(child => {
    return Array.isArray(child) && child[0] === 'th'
  }) as MarkdownElement[] | undefined
  return (cells ?? []).map(cell => nodeText(cell).trim())
}

/**
 * The document or source file a link in a record leads to, or null when it leads to a URL or nowhere. A target
 * that starts with a slash begins at the bundle root, the folder every record's file name starts with. Any other
 * target begins at the folder of the record.
 */
export function relationshipTargetFilename(sourceFilename: string, href: unknown): string | null {
  if (typeof href !== 'string') return null
  let decodedHref: string
  try {
    decodedHref = decodeURIComponent(href.split('#', 1)[0]!).replaceAll('\\', '/')
  } catch {
    return null
  }
  if (
    decodedHref.length === 0
    || decodedHref.startsWith('//')
    || /^[a-z][a-z\d+.-]*:/i.test(decodedHref)
  ) return null
  const base = decodedHref.startsWith('/') ? sourceFilename.split('/')[0]! : path.posix.dirname(sourceFilename)
  return path.posix.join(base, decodedHref)
}

/**
 * The target of an inline Markdown link with its optional title, as the source of a pattern: it matches
 * "(target)" and "(target "title")". Its two groups are the target and the title with the space before it.
 * A rename (curate-rename.ts) and the element links (element-links.ts) both find links with it, so a
 * change here reaches both.
 */
export const inlineLinkTarget = String.raw`\(\s*<?((?:[^()\s<>]|\([^()\s<>]*\))+)>?((?:\s+(?:"[^"]*"|'[^']*'|\([^()]*\)))?)\s*\)`

/**
 * The level-two section each line of a Markdown source belongs to: the heading line, such as "## Steps",
 * that opened it, or undefined above the first one. A heading inside fenced code opens no section.
 */
export function sectionOfEachLine(lines: readonly string[]): (string | undefined)[] {
  let section: string | undefined
  let fence: string | undefined
  return lines.map(line => {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (marker) {
      const delimiter = marker[1]!
      if (fence === undefined) fence = delimiter
      else if (delimiter[0] === fence[0] && delimiter.length >= fence.length && marker[2]!.trim() === '') fence = undefined
    } else if (fence === undefined && line.startsWith('## ')) {
      section = line.trimEnd()
    }
    return section
  })
}

/** Rewrite just the sections a command owns, leaving the rest of the document in place. */
export function withoutSections(source: string, headings: ReadonlySet<string>): string {
  const lines = source.replaceAll('\r\n', '\n').split('\n')
  const sections = sectionOfEachLine(lines)
  const remaining = lines.filter((_line, index) => !headings.has(sections[index] ?? '')).join('\n').trimEnd()
  return `${remaining}\n`
}

/** The relative link target that leads from one document to another, escaped for a Markdown link. */
export function markdownHref(fromFilename: string, toFilename: string): string {
  return path.posix.relative(path.posix.dirname(fromFilename), toFilename)
    .split('/').map(encodeURIComponent).join('/').replaceAll('(', '%28').replaceAll(')', '%29')
}
