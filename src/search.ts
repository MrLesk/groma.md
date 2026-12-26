import Fuse from 'fuse.js/basic'

import { compareSemanticElements } from './element-order.ts'
import type { AnnotatedElement, AnnotatedGroup, ArchitectureGraph } from './types.ts'

export interface ArchitectureSearchResult {
  element: AnnotatedElement
  /** Ancestor titles from the architecture root to the element's parent. */
  path: readonly string[]
  /** Match distance, with zero representing an exact match. */
  score: number
}

export interface ArchitectureSearch {
  find(query: string): ArchitectureSearchResult[]
}

/**
 * How closely a query must match. Every index whose results are ranked in one list by score uses these
 * options, so that the scores compare.
 */
export const fuzzyMatching = { threshold: 0.35, ignoreLocation: true, includeScore: true } as const

/** Gives each of `elements` its ancestor titles, from the architecture root to the element's parent. */
function ancestorPaths(elements: readonly AnnotatedElement[]): (element: AnnotatedElement) => string[] {
  const byId = new Map(elements.map(element => [element.representationId, element]))
  return element => {
    const path: string[] = []
    let parent = element.parent === null ? undefined : byId.get(element.parent)
    while (parent !== undefined) {
      path.unshift(parent.title)
      parent = parent.parent === null ? undefined : byId.get(parent.parent)
    }
    return path
  }
}

/** One semantic architecture index shared by every viewer. */
export function createArchitectureSearch(
  elements: readonly AnnotatedElement[],
): ArchitectureSearch {
  const pathOf = ancestorPaths(elements)
  const records = [...elements].sort(compareSemanticElements).map(element => {
    const path = pathOf(element)
    return { element, path, pathText: path.join(' ') }
  })
  const fuse = new Fuse(records, {
    ...fuzzyMatching,
    keys: [
      { name: 'element.title', weight: 0.55 },
      { name: 'element.id', weight: 0.25 },
      { name: 'pathText', weight: 0.15 },
      { name: 'element.overview', weight: 0.05 },
    ],
  })

  return {
    find(query) {
      const pattern = query.trim()
      if (pattern.length === 0) return []
      return fuse.search(pattern).map(({ item, score }) => ({
        element: item.element,
        path: item.path,
        score: score!,
      }))
    },
  }
}

export interface GroupSearchResult {
  group: AnnotatedGroup
  /** Ancestor titles from the architecture root to the container of the group's members. */
  path: readonly string[]
  score: number
}

/**
 * Finds stored groups by title and id, each with the path to its container. All members of a group have the same
 * container (docs/component-markdown.md, Groups), so the path of the first member is the group's.
 */
export function createGroupSearch(
  groups: readonly AnnotatedGroup[],
  elements: readonly AnnotatedElement[],
): { find(query: string): GroupSearchResult[] } {
  const pathOf = ancestorPaths(elements)
  const records = groups.map(group => {
    const member = elements.find(element => element.group === group.id)
    return { group, path: member === undefined ? [] : pathOf(member) }
  })
  const fuse = new Fuse(records, {
    ...fuzzyMatching,
    keys: [
      { name: 'group.title', weight: 0.7 },
      { name: 'group.id', weight: 0.3 },
    ],
  })
  return {
    find(query) {
      const pattern = query.trim()
      return pattern.length === 0 ? [] : fuse.search(pattern).map(({ item, score }) => ({ ...item, score: score! }))
    },
  }
}

/** CLI lookup uses literal words. A hit ranks by the last field needed to satisfy every word. */
export function findRecords(world: ArchitectureGraph, input: readonly string[]): string[] {
  const query = input.join(' ').trim().toLowerCase()
  if (!query) return []
  const words = query.split(/\s+/)
  const hits: { rank: number; id: string; line: string }[] = []
  const groups = new Map(world.groups.map(group => [group.id, group.title]))

  function match(id: string, label: string, title: string, description: string, prose: string) {
    let remaining = words
    const fields = [`${id} ${title}`, description, prose]
    for (const [rank, field] of fields.entries()) {
      const text = field.replace(/\s+/g, ' ').trim()
      const lower = text.toLowerCase()
      const missing = remaining.filter(word => !lower.includes(word))
      if (missing.length === 0) {
        const first = Math.min(...remaining.map(word => lower.indexOf(word)))
        const start = Math.max(0, first - 36)
        const excerpt = rank === 0 ? '' : `  ${text.slice(start, start + 120)}`
        hits.push({ rank, id, line: label + excerpt })
        return
      }
      remaining = missing
    }
  }

  const hasPlans = world.elements.some(element => element.origin === 'draft')
  for (const element of world.elements) {
    const { id, kind, title, parent, group } = element
    const file = kind === 'component' ? element.code.map(ref => ref.file).sort()[0] : undefined
    const fields = [id, kind, title, parent ?? '-', file ?? '-']
    if (hasPlans) fields.push({ draft: 'Draft', observed: 'Observed', virtual: 'Virtual' }[element.origin])
    const description = [element.description, group && groups.get(group)].filter(Boolean).join(' ')
    match(id, fields.join('  '), title, description, element.overview)
  }
  for (const flow of world.flows) {
    const prose = [flow.overview, ...flow.steps.map(step => step.action)].join(' ')
    match(flow.id, [flow.id, 'flow', flow.title, '-', '-'].join('  '), flow.title, '', prose)
  }
  hits.sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id, 'en'))
  return hits.map(hit => hit.line)
}
