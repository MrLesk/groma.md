/**
 * The card map's input and its placed depth.
 *
 * `MapSource` is what the script reads. `placeDepth` in place/depth.ts turns it into a `CardMapDepth`: one depth
 * (the root of the architecture, or one open container) as terminal cells. Routing, painting and showing read only
 * the types of this file; the shapes a depth has before it has cells stay inside place/.
 *
 * Positions are cells: 0,0 is the depth's top left corner, x grows to the right and y downward.
 */
import type { SheetScene } from '../../src/sheet/types.ts'
import type { AnnotatedElement, AnnotatedRelationship, Bounds, C4Kind } from '../../src/types.ts'

/** The architecture and its composed sheet. */
export interface MapSource {
  elements: readonly AnnotatedElement[]
  relationships: readonly AnnotatedRelationship[]
  sheet: SheetScene
}

export type SurfaceKind = 'island' | 'container' | 'group'

/** A frame that cards and other frames lie on: an island, the open container, or a group. */
export interface Surface {
  kind: SurfaceKind
  title: string
  bounds: Bounds
}

/**
 * What a card stands for. An external system draws as `external`. A `container` card is a container that is not
 * open: one card stands for all its components, while the open container is a surface. Internal systems are
 * islands, so no card is a `system`.
 */
export type CardKind = C4Kind | 'external'

export type Side = 'left' | 'right'
export const SIDES: readonly Side[] = ['left', 'right']

/** Blank cells between a card's left or right frame line and its text. The sizer and the painter both use it. */
export const CARD_PAD = 2
/** Free cells between two port names that share one row of a card. */
export const PORT_NAMES_GAP = 3

/** A label on a card's top frame line. A component shows one per tag; any other card, and a component without tags, shows its kind. */
export interface Chip {
  text: string
  /**
   * A tag's place among all tags of the project in alphabetical order. The palette cycles its tag colours by it,
   * so one tag has one colour on every card. Absent on a kind chip, which takes the colour of its kind.
   */
  tagRank?: number
}

/** One end of a wire: a row on the left or right side of its card. */
export interface Port {
  /** The cell on the card's frame the wire ends on. */
  x: number
  y: number
  /** Which way the wire leaves the card: -1 to the left, 1 to the right. */
  outward: -1 | 1
  /** The name of the card at the wire's other end, written on the port's row. */
  peerTitle: string
  /** A relationship leaves the card here. */
  outgoing: boolean
  /** A relationship arrives at the card here. */
  incoming: boolean
}

/** The rows below a card's top frame line where its parts are written; null when the card has no such part. */
export interface CardRows {
  name: number
  description: number | null
  note: number | null
  /** The first port row. One more row follows for every further port on the side that has most. */
  ports: number
}

export interface Card {
  /** The representation id of the element the card stands for. */
  key: string
  kind: CardKind
  title: string
  /** The card stands inside the open container. */
  inside: boolean
  chips: Chip[]
  /** Short text at the right end of the top frame line: lines of code, or a container's technology. */
  badge: string
  description: string
  /** What a container card holds, such as "12 components"; empty on every other card. */
  note: string
  rows: CardRows
  bounds: Bounds
  ports: Record<Side, Port[]>
}

/** Every relationship between two drawn cards, in both directions, as one line from port to port. */
export interface Wire {
  /** The keys of the two cards it joins. The first relationship between them runs from `from` to `to`. */
  from: string
  to: string
  fromPort: Port
  toPort: Port
  /** The words it carries: its first relationship's description, and how many more relationships it stands for. */
  text: string
}

export interface CardMapDepth {
  width: number
  height: number
  surfaces: Surface[]
  cards: Card[]
  wires: Wire[]
}
