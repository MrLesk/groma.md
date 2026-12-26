import { existsSync } from 'node:fs'
import path from 'node:path'
import { defaultPageSize, listPage, listWindowFooter, type ListWindow } from './list-window.ts'
import { awaitsCuration } from './empty-world.ts'
import type { ProjectProfile } from './project-profile.ts'
import type { AnnotatedElement, ArchitectureGraph } from './types.ts'

export interface PlainSection {
  title: string
  items: string[]
}

interface PlainAnswer {
  head?: readonly string[]
  sections: readonly PlainSection[]
  tail?: readonly string[]
  tailAfter?: number
}

/** Allow for the final newline written by the CLI. */
function pageFits(text: string): boolean {
  return Buffer.byteLength(text) < 10_000 && text.split('\n').length <= 120
}

/** A title line, a separator as long as the title, then the lines, or `none` when there are none. */
export function plainBlock(title: string, lines: readonly string[]): string {
  return [title, '-'.repeat(title.length), ...(lines.length > 0 ? lines : ['none'])].join('\n')
}

/**
 * A page is its slice of the complete answer, so consecutive pages print every item, empty section and
 * tail once, in order. The head prints on every page. The sections share one window over their items in
 * order: a section prints on the pages holding its first position or any of its items, so an empty
 * section prints `none` on the page holding the item after it, and the tail prints on the page holding
 * the last item. A cut page ends with the footer naming the following items.
 */
export function pagedAnswer(answer: PlainAnswer, window: ListWindow, firstPageSize?: number): string {
  if (window.count || firstPageSize === undefined) return answerText(answer, window)
  const requested = window.command.some(arg => arg === '--max-count' || arg.startsWith('--max-count='))
  let size = window.maxCount ?? defaultPageSize
  if (window.skip === 0) {
    size = !requested && size === defaultPageSize ? firstPageSize : Math.min(size, firstPageSize)
  }
  size = Math.min(120, Math.max(1, size))
  let text = answerText(answer, { ...window, maxCount: size })
  while (!pageFits(text) && size > 1) {
    size = Math.floor(size / 2)
    text = answerText(answer, { ...window, maxCount: size })
  }
  if (pageFits(text)) return text
  // A single stored overview can be longer than a page. Keep the record ID and the paging command.
  const lines = text.split('\n')
  const last = lines.at(-1)?.startsWith('Showing ') ? lines.pop() : undefined
  const kept: string[] = []
  for (const line of lines) {
    if (!pageFits([...kept, line, '…', last ?? ''].join('\n'))) break
    kept.push(line)
  }
  return [...kept, '…', ...last ? [last] : []].join('\n')
}

function answerText(answer: PlainAnswer, window: ListWindow): string {
  const numbered = answer.sections.flatMap((section, index) => section.items.map(item => ({ index, item })))
  const page = listPage(numbered, window)
  if (window.count) return String(page.items.length)
  const end = page.skip + page.items.length
  // Whether the page holds the item at this position; a position after the last item belongs with the last item.
  const holds = (position: number) => {
    const anchor = Math.min(position, page.total - 1)
    return page.total === 0 || (page.skip <= anchor && anchor < end)
  }
  let position = 0
  const blocks = answer.sections.flatMap((section, index) => {
    const start = position
    position += section.items.length
    const items = page.items.filter(entry => entry.index === index).map(entry => entry.item)
    const shown = items.length > 0 || holds(start)
    return shown ? [plainBlock(section.title, items)] : []
  })
  const tail = holds(Math.max(0, answer.tailAfter ?? page.total)) ? answer.tail ?? [] : []
  const footer = listWindowFooter(page, window.command)
  return [...answer.head ?? [], ...blocks, ...tail, ...footer === undefined ? [] : [footer]].join('\n\n')
}

export function short(text: string, limit = 140): string {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > limit ? `${line.slice(0, limit - 1)}…` : line
}

/** How a line names the draft of something that is only planned. */
export function draftToken(draft: string | undefined): string {
  return draft === undefined ? '' : `  draft:${draft}`
}

function partCount(n: number): string {
  return `${n} part${n === 1 ? '' : 's'}`
}

function scanNotice(title: string, elements: AnnotatedElement[]): PlainAnswer {
  const parts = elements.filter(element => element.kind === 'component' && element.origin === 'observed')
  const counts = new Map<string | null, number>()
  for (const part of parts) counts.set(part.parent, (counts.get(part.parent) ?? 0) + 1)
  const containers = elements.filter(element => element.kind === 'container' && counts.has(element.id))
  let outside = parts.length
  const items = containers.map(container => {
    const count = counts.get(container.id) ?? 0
    outside -= count
    return `  ${container.id}  ${short(container.title)}  (${partCount(count)})`
  })
  if (outside && containers.length) items.push(`  (${partCount(outside)} outside these containers)`)
  return {
    head: [...title ? [title] : [], `Uncurated first scan: ${parts.length} scanned ${parts.length === 1 ? 'part' : 'parts'}, with no descriptions or flows yet.\n`
      + 'Read the source files to understand what the scanned parts do.'],
    sections: containers.length ? [{ title: 'Containers found by the scan', items }] : [],
    tail: ['To curate this map later: groma agent-instructions'],
  }
}

function aboutMap(root: string, world: ArchitectureGraph, combined: boolean): string {
  const files = new Set(world.elements.flatMap(element => element.code.map(ref => ref.file)))
  const lines = [`${files.size} source files belong to a part on this map.`]
  // Combined maps display project keys in paths. They are not paths relative to this checkout.
  if (!combined) {
    const missing = [...files].filter(file => !existsSync(path.join(root, file))).length
    if (missing) lines.push(`${missing} recorded files no longer exist in this checkout.`)
  }
  lines.push('It records the main connections, not every call. Where the map and the code disagree, the code is right.')
  return ['About this map:', ...lines.map(line => `  ${line}`)].join('\n')
}

export function overviewHeading(root: string, world: ArchitectureGraph, profile: ProjectProfile, combined: boolean) {
  const title = short([profile.title, profile.description].filter(Boolean).join(': '), 280)
  if (awaitsCuration(world) && !world.flows.length) return { notice: scanNotice(title, world.elements) }
  const purpose = [title, short(profile.overview, 600)].filter(Boolean).join('\n')
  return { head: [purpose, aboutMap(root, world, combined)].filter(Boolean) }
}

interface MapRow {
  id: string
  label: string
  detail: string
  children: MapRow[]
  parts: number
  file?: string
  /** The draft that plans it. What is only planned has no file. */
  draft?: string
}

/** Groups are an extra level for reading. They do not change the stored parent or relationship endpoints. */
function mapRows(world: ArchitectureGraph) {
  const rows = new Map<string, MapRow>()
  for (const group of world.groups) {
    rows.set(group.id, {
      id: group.id, label: `${group.id}  group  ${short(group.title)}`, detail: short(group.description || group.overview),
      children: [], parts: 0, draft: group.draft,
    })
  }
  for (const element of world.elements) {
    if (element.external || element.kind === 'actor') continue
    rows.set(element.id, {
      id: element.id, label: `${element.id}  ${element.kind}  ${short(element.title)}`,
      detail: short(element.description || element.overview), children: [], parts: element.kind === 'component' ? 1 : 0,
      file: element.code[0]?.file, draft: element.draft,
    })
  }
  return rows
}

function hierarchy(world: ArchitectureGraph) {
  const rows = mapRows(world)
  const roots: MapRow[] = []
  for (const element of world.elements) {
    const row = rows.get(element.id)
    if (!row) continue
    const parent = element.parent && rows.get(element.parent)
    const siblings = parent ? parent.children : roots
    const group = element.group && rows.get(element.group)
    if (group) {
      if (!group.children.length) siblings.push(group)
      group.children.push(row)
    } else siblings.push(row)
  }
  function count(row: MapRow): number {
    row.children.sort((a, b) => a.id.localeCompare(b.id, 'en'))
    for (const child of row.children) {
      row.parts += count(child)
      row.file ??= child.file
    }
    return row.parts
  }
  for (const row of roots) count(row)
  return { rows, roots: roots.sort((a, b) => a.id.localeCompare(b.id, 'en')) }
}

function examplePath(row: MapRow): string {
  const example = row.file && row.children.length ? path.posix.dirname(row.file) : row.file
  return example && example !== '.' ? `  ${example}` : ''
}

function treeRows(roots: MapRow[], depth: number, concise: boolean): string[] {
  const lines: string[] = []
  function add(row: MapRow, level: number) {
    const detail = row.detail && !(concise && level === depth) ? `: ${row.detail}` : ''
    const inside = level === depth && row.children.length ? `  (${partCount(row.parts || row.children.length)} inside)` : ''
    const place = row.draft === undefined ? examplePath(row) : draftToken(row.draft)
    lines.push(`${'  '.repeat(level)}${row.label}${detail}${place}${inside}`)
    if (level < depth) for (const child of row.children) add(child, level + 1)
  }
  for (const root of roots) add(root, 0)
  return lines
}

/** Keep side lists reachable through ordinary list paging even when only the first few rows fit beside the tree. */
function splitLists(sections: PlainSection[], root: boolean) {
  const rest: PlainSection[] = []
  const first = sections.map(section => {
    const cap = root ? ({ Flows: 20, Relationships: 15 }[section.title] ?? 12) : 12
    if (section.items.length <= cap) return section
    const items = section.items.slice(cap)
    rest.push({ title: section.title, items })
    return { title: `${section.title} (${items.length} more on following pages)`, items: section.items.slice(0, cap) }
  })
  return { first, rest }
}

/** Measure complete levels including the text surrounding them. A wide first level falls back to --skip. */
export function hierarchyPage(
  world: ArchitectureGraph,
  subject: string | undefined,
  head: string[],
  sides: PlainSection[],
  window: ListWindow,
): string {
  const { rows, roots } = hierarchy(world)
  const children = subject === undefined ? roots : rows.get(subject)?.children ?? []
  const { first, rest } = splitLists(sides, subject === undefined)
  const tail = [
    children.length ? `Open a part with groma view ${children[0]!.id} --plain.` : '',
    'Use groma view <path> --plain for a file or groma view <flow-id> --plain for a walkthrough.',
    'Use groma find <words> --plain to search by name or description.',
  ].filter(Boolean).join('\n')
  const sideCount = first.reduce((sum, section) => sum + section.items.length, 0)
  const sectionName = subject === undefined ? 'Parts' : 'Children'
  const answer = (items: string[]): PlainAnswer => ({
    head, sections: [{ title: sectionName, items }, ...first, ...rest], tail: [tail], tailAfter: items.length + sideCount - 1,
  })
  let selected: string[] | undefined
  // The deepest possible path is system, container, group, component.
  for (let depth = 3; depth >= 0; depth--) {
    const items = fittingLevel(children, depth, lines =>
      pageFits(answerText(answer(lines), { ...window, count: false, skip: 0, maxCount: lines.length + sideCount })))
    if (items) {
      selected = items
      break
    }
  }
  if (!selected) {
    const items = treeRows(children, 0, true)
    return pagedAnswer({ head, sections: [{ title: sectionName, items }, ...sides], tail: [tail] }, window, defaultPageSize)
  }
  const size = selected.length + sideCount
  if (rest.length) {
    const complete = { head, sections: [{ title: sectionName, items: selected }, ...sides], tail: [tail] }
    const total = size + rest.reduce((sum, section) => sum + section.items.length, 0)
    if (total <= 120 && pageFits(answerText(complete, { ...window, count: false, skip: 0, maxCount: total }))) {
      return pagedAnswer(complete, window, total)
    }
  }
  return pagedAnswer(answer(selected), window, size)
}

function fittingLevel(roots: MapRow[], depth: number, fits: (lines: string[]) => boolean) {
  const lines = treeRows(roots, depth, false)
  if (lines.length > 120) return undefined
  if (fits(lines)) return lines
  const labels = treeRows(roots, depth, true)
  return fits(labels) ? labels : undefined
}
