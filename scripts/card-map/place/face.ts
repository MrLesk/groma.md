/**
 * Place, step 3: what each card writes and how large that makes it.
 *
 * A card writes chips and a badge on its top frame line, then its name, one line of description, a note, and one
 * row for every port on the side that has most. Its height therefore depends on its ports.
 */
import { cellsOf, padded } from '../text.ts'
import { CARD_PAD, PORT_NAMES_GAP, type CardRows, type Chip, type MapSource } from '../types.ts'
import type { DrawnCard } from './drawn.ts'
import type { CardEnds } from './ports.ts'

const MIN_CARD_WIDTH = 24
export const MAX_CARD_WIDTH = 34

export interface CardFace {
  chips: Chip[]
  badge: string
  description: string
  rows: CardRows
  width: number
  height: number
}

/** Every tag of the project with its place in alphabetical order. */
export function tagRanksOf(source: MapSource): Map<string, number> {
  const tags = new Set(source.elements.flatMap(element => element.tags ?? []))
  return new Map([...tags].sort().map((tag, rank) => [tag, rank]))
}

/** A component shows its tags in the order they are written; every other card, and a component without tags, its kind. */
function chipsOf(card: DrawnCard, tagRanks: ReadonlyMap<string, number>): Chip[] {
  const tags = card.kind === 'component' ? card.element?.tags ?? [] : []
  if (tags.length === 0) return [{ text: card.kind.toUpperCase() }]
  return tags.map(tag => ({ text: tag.toUpperCase(), tagRank: tagRanks.get(tag) ?? 0 }))
}

/** A component's lines of code, or a container's technology. */
function badgeOf(card: DrawnCard): string {
  if (card.kind === 'component' && card.element?.codeLines) return `${card.element.codeLines} ln`
  if (card.kind === 'container') return card.element?.technology ?? ''
  return ''
}

/** The cells the widest port row needs: the names of its left and right peers, and a gap when it has both. */
function widestPortRow(ends: CardEnds): number {
  const rows = Math.max(ends.left.length, ends.right.length)
  let widest = 0
  for (let row = 0; row < rows; row += 1) {
    const left = ends.left[row]
    const right = ends.right[row]
    const names = (left ? cellsOf(left.peer.title) : 0) + (right ? cellsOf(right.peer.title) : 0)
    widest = Math.max(widest, names + (left && right ? PORT_NAMES_GAP : 0))
  }
  return widest
}

export function cardFace(card: DrawnCard, ends: CardEnds, tagRanks: ReadonlyMap<string, number>): CardFace {
  const chips = chipsOf(card, tagRanks)
  const badge = badgeOf(card)
  // A container without a description shows its technology there too.
  const description = card.element?.description ?? (card.kind === 'container' ? badge : '')

  // On the top line every chip, and the badge, is followed by one cell of frame line.
  const onTopLine = (text: string): number => cellsOf(padded(text)) + 1
  const topLine = chips.reduce((sum, chip) => sum + onTopLine(chip.text), 0) + (badge ? onTopLine(badge) : 0)
  const widest = Math.max(cellsOf(card.title), topLine, cellsOf(card.note), widestPortRow(ends))
  const width = Math.min(MAX_CARD_WIDTH, Math.max(MIN_CARD_WIDTH, widest + CARD_PAD * 2))

  const descriptionRow = description ? 2 : null
  const noteRow = card.note ? (descriptionRow ?? 1) + 1 : null
  const portsRow = (noteRow ?? descriptionRow ?? 1) + 1
  const portRows = Math.max(ends.left.length, ends.right.length)
  return {
    chips,
    badge,
    description,
    rows: { name: 1, description: descriptionRow, note: noteRow, ports: portsRow },
    width,
    // The frame's top line, the rows above the ports, the port rows, and the frame's bottom line.
    height: portsRow + portRows + 1,
  }
}
