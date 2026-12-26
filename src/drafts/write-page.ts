import { renderFrontmatter } from 'comark/render'

import { elementLink, escapedTitle } from '../element-links.ts'
import { oneLine } from '../naming.ts'
import { DRAFT_TYPE } from '../okf-profile.ts'
import type { ArchitectureDraft, DraftConnection, DraftPart, ExistingPart, PlannedPart } from '../types.ts'
import { isOnlySurface, sameName, type CurrentParts } from './names.ts'
import { idFromName, kindWord } from './new-parts.ts'

/*
 * The one form in which Groma stores a draft. The same draft always gives the same text, and page.ts and
 * resolve.ts read that text back as the same draft.
 */

function textAfterColon(text: string | undefined): string {
  return text === undefined || text.trim() === '' ? '' : `: ${oneLine(text)}`
}

/** A technology can hold parentheses of its own. One pair inside, as in C# (.NET 9), reads back without escapes. */
function escapedFact(text: string): string {
  const fact = oneLine(text)
  return /^(?:[^()\\]|\([^()\\]*\))*$/.test(fact) ? fact : fact.replace(/[\\()]/g, character => `\\${character}`)
}

/** The surfaces of a part, the nearest first. */
function surfacesOf(part: Exclude<DraftPart, { state: 'gone' }>, current: CurrentParts): string[] {
  const standing = part.state === 'planned' ? part : current.byId.get(part.id)
  const { group, parentId = null } = standing ?? {}
  const parent = parentId === null ? undefined : current.byId.get(parentId)
  return [group, parentId, parent?.parentId].filter(id => id !== undefined && id !== null)
}

/** The lines of the page with a line for every surface, so that each new part can be indented below its own. */
function withSurfaces(parts: readonly DraftPart[], current: CurrentParts): DraftPart[] {
  const onPage = new Set(parts.flatMap(part => part.state === 'gone' ? [] : part.id))
  return parts.flatMap(part => {
    const surface = part.state === 'planned' ? surfacesOf(part, current)[0] : undefined
    if (surface === undefined || onPage.has(surface)) return part
    onPage.add(surface)
    return [{ state: 'current' as const, id: surface }, part]
  })
}

/** The id of a new part, unless its name gives it. A group always has it: its id starts with its container's, which can change. */
function idText(part: PlannedPart): string {
  return part.kind !== 'group' && part.id === idFromName(part) ? '' : ` \`${part.id}\``
}

function plannedText(part: PlannedPart): string {
  const facts = [kindWord(part), ...part.technology === undefined ? [] : [escapedFact(part.technology)]]
  return `**${escapedTitle(part.title)}**${idText(part)} (${facts.join(', ')})${textAfterColon(part.description)}`
}

function existingText(part: ExistingPart, link: string): string {
  const change = textAfterColon(part.change)
  if (part.state === 'leaving') return `~~${link}~~${change}`
  return `${link}${part.state === 'built' ? ' (built)' : ''}${change}`
}

/** Writes one draft. `current` gives the parts that exist their titles and files. */
class PageWriter {
  readonly draft: ArchitectureDraft
  readonly current: CurrentParts

  constructor(draft: ArchitectureDraft, current: CurrentParts) {
    this.draft = draft
    this.current = current
  }

  link(id: string): string {
    const { title, sourceFilename } = this.current.byId.get(id)!
    return elementLink(this.draft.sourceFilename, { id, title, sourceFilename: sourceFilename! })
  }

  /** A bold name can refer to both planned and already built parts on this page. */
  end(id: string): string {
    const planned = this.draft.parts.filter(part => part.state === 'planned')
    const part = planned.find(candidate => candidate.id === id)
    if (part === undefined) return this.link(id)
    const isOnly = this.draft.parts.every(other => {
      if (other.state === 'built') return !sameName(this.current.byId.get(other.id)!.title, part.title)
      return other.state !== 'planned' || other === part || !sameName(other.title, part.title)
    })
    return isOnly ? `**${escapedTitle(part.title)}**` : `\`${id}\``
  }

  partText(part: DraftPart): string {
    if (part.state === 'gone') return `~~${escapedTitle(part.title)}~~ (gone)`
    return part.state === 'planned' ? plannedText(part) : existingText(part, this.link(part.id))
  }

  /**
   * The tree under "## Parts": each part indented below its nearest surface that has a line. A line that says nothing
   * about a part that exists is there for what stands on the part, so it goes with the last line below it.
   */
  partLines(): string[] {
    const parts = withSurfaces(this.draft.parts, this.current)
    const onPage = new Set(parts.flatMap(part => part.state === 'gone' ? [] : part.id))
    const below = Map.groupBy(parts, part =>
      part.state === 'gone' ? undefined : surfacesOf(part, this.current).find(id => onPage.has(id)))
    const linesBelow = (surface: string | undefined, indent: string): string[] => (below.get(surface) ?? []).flatMap(part => {
      const inside = part.state === 'gone' ? [] : linesBelow(part.id, `${indent}  `)
      if (inside.length === 0 && isOnlySurface(part)) return []
      const overview = part.state === 'planned' && part.overview !== '' ? part.overview.split('\n') : []
      return [`${indent}- ${this.partText(part)}`, ...overview.map(line => `${indent}  > ${line}`.trimEnd()), ...inside]
    })
    return linesBelow(undefined, '')
  }

  connectionLine({ source, target, description, technology }: DraftConnection): string {
    const by = technology === '' ? '' : ` (${escapedFact(technology)})`
    return `- ${this.end(source)} → ${this.end(target)}${by}${textAfterColon(description)}`
  }

  frontmatter(): string {
    const { id, title, approved, parts, places, otherFields } = this.draft
    const planned = parts.filter(part => part.state === 'planned')
    const looks = (field: 'icon' | 'color' | 'tags') => Object.fromEntries(planned.flatMap(part => part[field] === undefined ? [] : [[part.id, part[field]]]))
    const maps = Object.entries({ icons: looks('icon'), colors: looks('color'), tags: looks('tags'), places })
      .filter(([, map]) => Object.keys(map).length > 0)
    const fields = { type: DRAFT_TYPE, title, ...otherFields, status: approved ? 'stable' : 'draft', groma: { id, ...Object.fromEntries(maps) } }
    // The looks and places are one line each, below the text a person reads and edits.
    return renderFrontmatter(fields, undefined, { flowLevel: 2, lineWidth: -1 })
  }

  text(): string {
    const { outcome, connections, flows } = this.draft
    const parts = this.partLines()
    const sections = [
      outcome,
      ...parts.length === 0 ? [] : ['## Parts', parts.join('\n')],
      ...connections.length === 0 ? [] : ['## Connections', connections.map(connection => this.connectionLine(connection)).join('\n')],
      ...flows.flatMap(({ title, overview, steps }) => [
        `## Flow: ${oneLine(title)}`, overview,
        steps.map(({ source, target, action }, index) => `${index + 1}. ${this.end(source)} → ${this.end(target)}${textAfterColon(action)}`).join('\n'),
      ]),
    ]
    const page = [`---\n${this.frontmatter()}\n---`, ...sections.filter(section => section !== '')]
    return `${page.join('\n\n')}\n`
  }
}

export function draftPageText(draft: ArchitectureDraft, current: CurrentParts): string {
  return new PageWriter(draft, current).text()
}

/** What a person approves: the page without its status and without the places, which mean nothing. */
export function draftPlanText(draft: ArchitectureDraft, current: CurrentParts): string {
  return draftPageText({ ...draft, approved: false, places: {} }, current)
}
