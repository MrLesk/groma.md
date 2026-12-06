/** Which card an arrow key, a click, or opening a container selects. */
import { nearestInDirection } from '../../../src/viewers/tui/navigation-spatial.ts'
import type { MapDirection } from '../../../src/viewers/tui/navigation.ts'
import type { Card, CardMapDepth } from '../types.ts'

/** The card an arrow moves to from `from`: the nearest one that way, by the rule `groma view` uses for its boxes. */
export function cardInDirection(depth: CardMapDepth, from: Card, direction: MapDirection): Card | undefined {
  const bounds = new Map(depth.cards.map(card => [card.key, card.bounds]))
  const key = nearestInDirection(bounds, from.key, from.bounds, direction)
  return depth.cards.find(card => card.key === key)
}

/** The card whose middle is nearest a cell. A row counts double, as a cell is about twice as tall as it is wide. */
export function cardNearestTo(depth: CardMapDepth, x: number, y: number): Card | undefined {
  const distance = (card: Card): number =>
    Math.abs(card.bounds.x + card.bounds.width / 2 - x) + 2 * Math.abs(card.bounds.y + card.bounds.height / 2 - y)
  return [...depth.cards].sort((a, b) => distance(a) - distance(b))[0]
}

/** The card that covers a cell. */
export function cardAt(depth: CardMapDepth, x: number, y: number): Card | undefined {
  return depth.cards.find(({ bounds }) =>
    x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height)
}

/** The first card inside the open container, reading rows from the top and each row from the left. */
export function firstInside(depth: CardMapDepth): Card | undefined {
  return depth.cards
    .filter(card => card.inside)
    .sort((a, b) => a.bounds.y - b.bounds.y || a.bounds.x - b.bounds.x)[0]
}
