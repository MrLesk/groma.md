/**
 * Place, step 2: on which side of its two cards each wire ends.
 *
 * A wire end is a port row on the side of its card that faces the other card. Two cards that stand one above the
 * other use the same side, so their wire is one bracket instead of an S around both.
 */
import type { Bounds } from '../../../src/types.ts'
import { SIDES, type Side } from '../types.ts'
import type { DrawnCard, DrawnWire } from './drawn.ts'

/** One end of a wire, before its cell is known. */
export interface WireEnd {
  /** The card at the wire's other end. */
  peer: DrawnCard
  /** A relationship leaves the card here. */
  outgoing: boolean
  /** A relationship arrives at the card here. */
  incoming: boolean
}

/** The wire ends on each side of one card, from top to bottom. */
export type CardEnds = Record<Side, WireEnd[]>

export interface PortPlan {
  ofCard: Map<DrawnCard, CardEnds>
  ofWire: Map<DrawnWire, { from: WireEnd; to: WireEnd }>
}

const middleX = (rect: Bounds): number => rect.x + rect.width / 2
const middleY = (rect: Bounds): number => rect.y + rect.height / 2

/** One card above the other: their columns overlap by more than half of the narrower card. */
function stacked(a: Bounds, b: Bounds): boolean {
  const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  return overlap > 0.5 * Math.min(a.width, b.width)
}

/**
 * Chooses a side for both ends of every wire. `rectOf` says where each card stands; only the cards' positions
 * relative to each other matter.
 */
export function planPorts(
  cards: readonly DrawnCard[],
  wires: readonly DrawnWire[],
  rectOf: (card: DrawnCard) => Bounds,
): PortPlan {
  const ofCard = new Map<DrawnCard, CardEnds>(cards.map(card => [card, { left: [], right: [] }]))
  const ofWire = new Map<DrawnWire, { from: WireEnd; to: WireEnd }>()
  const endsOf = (card: DrawnCard): CardEnds => ofCard.get(card)!

  for (const wire of wires) {
    const from = rectOf(wire.from)
    const to = rectOf(wire.to)
    let fromSide: Side = middleX(to) >= middleX(from) ? 'right' : 'left'
    let toSide: Side = fromSide === 'right' ? 'left' : 'right'
    if (stacked(from, to)) {
      // Both ends take the side where the two cards hold fewer ports so far.
      const load = (side: Side): number => endsOf(wire.from)[side].length + endsOf(wire.to)[side].length
      fromSide = load('right') <= load('left') ? 'right' : 'left'
      toSide = fromSide
    }
    // A wire always carries a relationship from `from` to `to`; it may carry some the other way too.
    const returns = wire.backward.length > 0
    const fromEnd: WireEnd = { peer: wire.to, outgoing: true, incoming: returns }
    const toEnd: WireEnd = { peer: wire.from, outgoing: returns, incoming: true }
    endsOf(wire.from)[fromSide].push(fromEnd)
    endsOf(wire.to)[toSide].push(toEnd)
    ofWire.set(wire, { from: fromEnd, to: toEnd })
  }

  // Ports follow their peers from top to bottom, so wires that leave one side do not cross at the card.
  for (const ends of ofCard.values()) {
    for (const side of SIDES) ends[side].sort((a, b) => middleY(rectOf(a.peer)) - middleY(rectOf(b.peer)))
  }
  return { ofCard, ofWire }
}
