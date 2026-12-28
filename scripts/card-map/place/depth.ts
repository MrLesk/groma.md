/**
 * Places one depth: the four steps of this folder in order, giving every surface, card and port its cells.
 *
 *   drawn.ts   what the depth draws
 *   ports.ts   on which side of its cards each wire ends
 *   face.ts    what each card writes and how large that makes it
 *   pack.ts    where everything stands
 *
 * The result is a `CardMapDepth` of ../types.ts; nothing outside this folder sees the shapes used on the way.
 */
import type { Bounds } from '../../../src/types.ts'
import { SIDES, type Card, type CardMapDepth, type MapSource, type Port, type Side, type Surface, type Wire } from '../types.ts'
import { drawnShapes, drawnWires, isCard, wireText } from './drawn.ts'
import type { DrawnCard, DrawnShape, DrawnWire } from './drawn.ts'
import { cardFace, tagRanksOf, type CardFace } from './face.ts'
import { packDepth } from './pack.ts'
import { planPorts, type PortPlan, type WireEnd } from './ports.ts'

/** Blank cells around the whole depth. */
const MARGIN = { x: 3, y: 2 }
/**
 * A port's side depends on where the cards stand, and a card's height on its ports. The first layout takes the
 * sides from where the cards lie on the sheet; each further round takes them from the layout before it.
 */
const SETTLE_ROUNDS = 3

/** What one depth draws, before it has cells. */
interface DrawnDepth {
  shapes: DrawnShape[]
  cards: DrawnCard[]
  wires: DrawnWire[]
}

interface Layout {
  ports: PortPlan
  faces: Map<DrawnCard, CardFace>
  bounds: Map<DrawnShape, Bounds>
}

const onSheet = (card: DrawnCard): Bounds => ({
  x: card.sheet.gx,
  y: card.sheet.gy,
  width: card.sheet.w,
  height: card.sheet.d,
})

/** One layout: port sides from where the cards stand now, then card sizes, then new positions. */
function layoutFrom(
  drawn: DrawnDepth,
  tagRanks: ReadonlyMap<string, number>,
  rectOf: (card: DrawnCard) => Bounds,
): Layout {
  const ports = planPorts(drawn.cards, drawn.wires, rectOf)
  const faces = new Map(drawn.cards.map(card => [card, cardFace(card, ports.ofCard.get(card)!, tagRanks)]))
  return { ports, faces, bounds: packDepth(drawn.shapes, card => faces.get(card)!) }
}

function settledLayout(drawn: DrawnDepth, tagRanks: ReadonlyMap<string, number>): Layout {
  let layout = layoutFrom(drawn, tagRanks, onSheet)
  for (let round = 0; round < SETTLE_ROUNDS; round += 1) {
    const { bounds } = layout
    layout = layoutFrom(drawn, tagRanks, card => bounds.get(card)!)
  }
  return layout
}

interface Placed {
  /** A shape's rectangle, counted from the depth's top left corner. */
  at(shape: DrawnShape): Bounds
  width: number
  height: number
}

/** Moves the layout so that its top left corner, margin included, is cell 0,0, and measures the whole depth. */
function fromOrigin(bounds: ReadonlyMap<DrawnShape, Bounds>): Placed {
  const all = [...bounds.values()]
  const left = Math.min(...all.map(rect => rect.x)) - MARGIN.x
  const top = Math.min(...all.map(rect => rect.y)) - MARGIN.y
  const right = Math.max(...all.map(rect => rect.x + rect.width)) + MARGIN.x
  const bottom = Math.max(...all.map(rect => rect.y + rect.height)) + MARGIN.y
  return {
    at(shape) {
      const rect = bounds.get(shape)!
      return { ...rect, x: rect.x - left, y: rect.y - top }
    },
    width: right - left,
    height: bottom - top,
  }
}

/** The cell of one wire end: a row of its card, on the card's left or right frame line. */
function portAt(end: WireEnd, side: Side, row: number, card: Bounds, face: CardFace): Port {
  return {
    x: side === 'left' ? card.x : card.x + card.width - 1,
    y: card.y + face.rows.ports + row,
    outward: side === 'left' ? -1 : 1,
    peerTitle: end.peer.title,
    outgoing: end.outgoing,
    incoming: end.incoming,
  }
}

/** One depth as terminal cells. `container` is the id of the container to open; leave it out for the root. */
export function placeDepth(source: MapSource, container?: string): CardMapDepth {
  const shapes = drawnShapes(source, container)
  const drawn: DrawnDepth = { shapes, cards: shapes.filter(isCard), wires: drawnWires(source, shapes) }
  const layout = settledLayout(drawn, tagRanksOf(source))
  const placed = fromOrigin(layout.bounds)

  // Every wire end becomes a port of its card; each wire then finds its two ports by its ends.
  const portOf = new Map<WireEnd, Port>()
  const cards = drawn.cards.map((card): Card => {
    const face = layout.faces.get(card)!
    const bounds = placed.at(card)
    const ends = layout.ports.ofCard.get(card)!
    const ports: Record<Side, Port[]> = { left: [], right: [] }
    for (const side of SIDES) {
      ends[side].forEach((end, row) => {
        const port = portAt(end, side, row, bounds, face)
        portOf.set(end, port)
        ports[side].push(port)
      })
    }
    const { key, kind, title, inside, note } = card
    const { chips, badge, description, rows } = face
    return { key, kind, title, inside, chips, badge, description, note, rows, bounds, ports }
  })
  const surfaces = shapes.flatMap((shape): Surface[] =>
    isCard(shape) ? [] : [{ kind: shape.kind, title: shape.title, bounds: placed.at(shape) }])
  const wires = drawn.wires.map((wire): Wire => {
    const ends = layout.ports.ofWire.get(wire)!
    return {
      from: wire.from.key,
      to: wire.to.key,
      fromPort: portOf.get(ends.from)!,
      toPort: portOf.get(ends.to)!,
      text: wireText(wire),
    }
  })
  return { width: placed.width, height: placed.height, surfaces, cards, wires }
}
