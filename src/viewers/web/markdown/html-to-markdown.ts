interface HtmlElementNode {
  kind: 'element'
  tag: string
  attrs: Readonly<Record<string, string>>
  children: HtmlNode[]
}

interface HtmlTextNode {
  kind: 'text'
  value: string
}

type HtmlNode = HtmlElementNode | HtmlTextNode

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'col', 'source'])
const IGNORED_TAGS = new Set(['script', 'style', 'noscript', 'head', 'title', 'meta', 'link'])
const RICH_TAG_PATTERN = /<\s*(?:h[1-6]|strong|b|em|i|del|s|strike|code|pre|a|img|ul|ol|li|blockquote|table|hr)\b/i

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
  nbsp: ' ',
}

function decodeEntities(raw: string): string {
  return raw.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (full, entity: string) => {
    const lower = entity.toLowerCase()
    if (ENTITIES[lower] !== undefined) return ENTITIES[lower]!
    if (lower.startsWith('#x')) {
      const point = Number.parseInt(lower.slice(2), 16)
      return Number.isFinite(point) ? String.fromCodePoint(point) : full
    }
    if (lower.startsWith('#')) {
      const point = Number.parseInt(lower.slice(1), 10)
      return Number.isFinite(point) ? String.fromCodePoint(point) : full
    }
    return full
  })
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const pattern = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  for (const match of raw.matchAll(pattern)) {
    const name = match[1]!.toLowerCase()
    const value = match[2] ?? match[3] ?? match[4] ?? ''
    attrs[name] = decodeEntities(value)
  }
  return attrs
}

function closeTagOnStack(stack: HtmlElementNode[], tag: string): void {
  for (let index = stack.length - 1; index > 0; index -= 1) {
    if (stack[index]!.tag === tag) {
      stack.length = index
      return
    }
  }
}

function parseHtmlTree(html: string): HtmlElementNode {
  const root: HtmlElementNode = { kind: 'element', tag: 'root', attrs: {}, children: [] }
  const stack: HtmlElementNode[] = [root]
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, '')
  const tokenPattern = /<\/?([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>|([^<]+)/g
  for (const match of cleaned.matchAll(tokenPattern)) {
    const current = stack[stack.length - 1]!
    if (match[3] !== undefined) {
      current.children.push({ kind: 'text', value: decodeEntities(match[3]) })
      continue
    }
    const rawTag = match[0]
    const tag = match[1]!.toLowerCase()
    if (rawTag.startsWith('</')) {
      closeTagOnStack(stack, tag)
      continue
    }
    const node: HtmlElementNode = { kind: 'element', tag, attrs: parseAttributes(match[2] ?? ''), children: [] }
    current.children.push(node)
    if (!VOID_TAGS.has(tag) && !rawTag.endsWith('/>')) stack.push(node)
  }
  return root
}

function plainTextOf(node: HtmlNode): string {
  if (node.kind === 'text') return node.value
  if (IGNORED_TAGS.has(node.tag)) return ''
  return node.children.map(plainTextOf).join('')
}

function wrapInline(text: string, marker: string): string {
  const trimmed = text.trim()
  if (trimmed === '') return text
  const leading = text.startsWith(' ') ? ' ' : ''
  const trailing = text.endsWith(' ') ? ' ' : ''
  return `${leading}${marker}${trimmed}${marker}${trailing}`
}

function serializeTable(node: HtmlElementNode, minHeading: number): string {
  const rows: HtmlElementNode[] = []
  const collectRows = (current: HtmlElementNode): void => {
    for (const child of current.children) {
      if (child.kind !== 'element') continue
      if (child.tag === 'tr') rows.push(child)
      else collectRows(child)
    }
  }
  collectRows(node)
  if (rows.length === 0) return ''
  const matrix = rows.map(row => {
    const cells = row.children.filter((cell): cell is HtmlElementNode =>
      cell.kind === 'element' && (cell.tag === 'th' || cell.tag === 'td'))
    return cells.map(cell =>
      serializeChildren(cell.children, minHeading, false)
        .replace(/\s*\n+\s*/g, ' ')
        .replace(/\|/g, '\\|')
        .trim())
  })
  const cols = Math.max(...matrix.map(row => row.length), 0)
  if (cols === 0) return ''
  const padRow = (row: string[]) => `| ${Array.from({ length: cols }, (_, col) => row[col] ?? '').join(' | ')} |`
  const divider = `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`
  return `\n\n${[padRow(matrix[0]!), divider, ...matrix.slice(1).map(padRow)].join('\n')}\n\n`
}

function serializeList(node: HtmlElementNode, ordered: boolean, minHeading: number): string {
  const items = node.children.filter((child): child is HtmlElementNode => child.kind === 'element' && child.tag === 'li')
  const lines = items.map((item, index) => {
    const checkbox = item.children.find((child): child is HtmlElementNode =>
      child.kind === 'element' && child.tag === 'input' && child.attrs.type === 'checkbox')
    const content = serializeChildren(item.children.filter(child => child !== checkbox), minHeading, false)
      .trim()
      .replace(/\n{2,}/g, '\n')
    const indented = content.split('\n').map((line, lineIndex) => (lineIndex === 0 ? line : `  ${line}`)).join('\n')
    if (checkbox !== undefined) {
      const checked = 'checked' in checkbox.attrs && checkbox.attrs.checked !== 'false'
      return `- [${checked ? 'x' : ' '}] ${indented}`
    }
    return `${ordered ? `${index + 1}.` : '-'} ${indented}`
  })
  return `\n\n${lines.join('\n')}\n\n`
}

function serializePre(node: HtmlElementNode): string {
  const codeChild = node.children.find((child): child is HtmlElementNode => child.kind === 'element' && child.tag === 'code')
  const classAttr = codeChild?.attrs.class ?? node.attrs.class ?? ''
  const lang = classAttr.match(/language-([a-z0-9_+-]+)/i)?.[1] ?? ''
  const raw = plainTextOf(codeChild ?? node).replace(/\n$/, '')
  const fence = raw.includes('```') ? '~~~~' : '```'
  return `\n\n${fence}${lang}\n${raw}\n${fence}\n\n`
}

const INLINE_MARK_BY_TAG: Readonly<Record<string, string>> = {
  strong: '**',
  b: '**',
  em: '*',
  i: '*',
  del: '~~',
  s: '~~',
  strike: '~~',
}

const PARAGRAPH_TAGS = new Set(['p', 'div', 'section', 'article'])

function serializeInlineTag(node: HtmlElementNode, inner: string): string | undefined {
  const mark = INLINE_MARK_BY_TAG[node.tag]
  if (mark !== undefined) return wrapInline(inner, mark)
  switch (node.tag) {
    case 'code': {
      const text = plainTextOf(node)
      return text.includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``
    }
    case 'a': {
      const href = (node.attrs.href ?? '').trim()
      const label = inner.trim() || href
      return href === '' || /^javascript:/i.test(href) ? label : `[${label}](${href})`
    }
    case 'img': {
      const src = (node.attrs.src ?? '').trim()
      return src === '' || /^javascript:/i.test(src) ? '' : `![${(node.attrs.alt ?? '').trim()}](${src})`
    }
    default:
      return undefined
  }
}

function serializeSpecialBlock(node: HtmlElementNode, minHeading: number): string | undefined {
  switch (node.tag) {
    case 'br': return '\n'
    case 'hr': return '\n\n---\n\n'
    case 'pre': return serializePre(node)
    case 'ul': return serializeList(node, false, minHeading)
    case 'ol': return serializeList(node, true, minHeading)
    case 'table': return serializeTable(node, minHeading)
    default: return undefined
  }
}

function formatBlockWrapper(tag: string, inner: string): string {
  const trimmed = inner.trim()
  if (tag === 'blockquote') {
    if (trimmed === '') return ''
    const quoted = trimmed.split('\n').map(line => (line === '' ? '>' : `> ${line}`)).join('\n')
    return `\n\n${quoted}\n\n`
  }
  if (PARAGRAPH_TAGS.has(tag)) {
    return trimmed === '' ? '' : `\n\n${trimmed}\n\n`
  }
  return inner
}

function serializeElement(node: HtmlElementNode, minHeading: number, inPre: boolean): string {
  if (IGNORED_TAGS.has(node.tag)) return ''
  const special = serializeSpecialBlock(node, minHeading)
  if (special !== undefined) return special
  if (/^h[1-6]$/.test(node.tag)) {
    const level = Math.min(6, Math.max(minHeading, Number(node.tag[1])))
    const heading = serializeChildren(node.children, minHeading, false).replace(/\s+/g, ' ').trim()
    return heading === '' ? '' : `\n\n${'#'.repeat(level)} ${heading}\n\n`
  }
  const inner = serializeChildren(node.children, minHeading, inPre)
  return serializeInlineTag(node, inner) ?? formatBlockWrapper(node.tag, inner)
}

function serializeChildren(children: readonly HtmlNode[], minHeading: number, inPre: boolean): string {
  return children.map(child => {
    if (child.kind === 'text') return inPre ? child.value : child.value.replace(/[ \t\r\n]+/g, ' ')
    return serializeElement(child, minHeading, inPre)
  }).join('')
}

export function htmlToMarkdown(html: string, options: { minHeadingLevel?: number } = {}): string {
  if (!RICH_TAG_PATTERN.test(html)) return ''
  const minHeading = options.minHeadingLevel ?? 1
  const root = parseHtmlTree(html)
  return serializeChildren(root.children, minHeading, false)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
