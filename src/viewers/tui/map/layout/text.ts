import { fitted, textWidth, wrap } from '../../atoms/text.ts'
import type { Size } from '../bounds.ts'
import type { CardText } from './parts.ts'

/** How many lines a card may give its description, and the names of what it holds. */
export interface CardLines {
  description: number
  names: number
}

/** The cells of a card's width that its text cannot use: the bar, a space, and two cells of margin on the right. */
export const CARD_ROOM = 4

/** The same for the title of a list, of a zone, and of a frame, whose title interrupts its outline. */
const LIST_ROOM = 3
export const ZONE_ROOM = 4
export const FRAME_ROOM = 6

/** Prose on at most `most` lines. The last one ends with … when words are left. */
export function paragraph(text: string, columns: number, most: number): string[] {
  // No line can use more, and a container may hold hundreds of names.
  const lines = wrap(text.slice(0, (most + 1) * (columns + 1)), columns)
  if (lines.length <= most) return lines
  const kept = lines.slice(0, most)
  const last = kept.pop()
  return last === undefined ? [] : [...kept, fitted(`${last.replace(/[,;:.]$/, '')}…`, columns)]
}

/** The lines under the title of a card this many columns wide. */
export function cardLines(text: CardText, columns: number, most: CardLines): string[] {
  const technology = text.technology !== undefined && most.description > 1 ? [text.technology] : []
  const about = [...technology, ...paragraph(text.description, columns, most.description)]
  if (text.holds === undefined) return about
  if (most.names === 0) return [...about, text.holds.count]
  return [...about, '', ...paragraph(`${text.holds.count}: ${text.holds.names.join(', ')}`, columns, most.names)]
}

/** One way to write a list of names. A column holds the indexes of its names, from top to bottom. */
export interface Listing extends Size {
  columns: { indexes: number[]; width: number }[]
}

/** The cells of a list line that are not its name: the mark, a space and a free cell behind the name. */
export const NAME_ROOM = 3

/** A long list may have one column for this many names. */
const NAMES_PER_COLUMN = 10
const MOST_COLUMNS = 3

/**
 * Every way to write a list under its title, from one column up. With `about`, each name has a line of its
 * description below it, this many cells wide.
 */
export function listings(title: string, names: readonly string[], about: number): Listing[] {
  const most = Math.max(MOST_COLUMNS, Math.floor(names.length / NAMES_PER_COLUMN))
  const upToMost = Array.from({ length: most }, (_, index) => index + 1)
  const counts = upToMost.filter(count => count === 1 || names.length >= count * 2)
  return counts.map(count => {
    const rows = Math.ceil(names.length / count)
    const columns = Array.from({ length: count }, (_, column) => [...names.keys()].slice(column * rows, (column + 1) * rows))
      .filter(indexes => indexes.length > 0)
      .map(indexes => ({ indexes, width: NAME_ROOM + Math.max(about, ...indexes.map(index => textWidth(names[index]!))) }))
    const width = columns.reduce((sum, column) => sum + column.width + 1, 0)
    return { columns, width: Math.max(width, textWidth(title) + LIST_ROOM), height: 1 + rows * linesPerName(about) }
  })
}

export function linesPerName(about: number): number {
  return about > 0 ? 2 : 1
}
