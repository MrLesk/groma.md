import { textWidth } from '../../atoms/text.ts'
import type { Size } from '../bounds.ts'
import type { Arrangement } from './arrangement.ts'
import { GROUP_GAP, GROUP_INSET, type Density, type ZoomLayout } from './densities.ts'
import { framed, pack, solid, type Packing } from './pack.ts'
import type { MapCard, MapPart } from './parts.ts'
import { CARD_ROOM, FRAME_ROOM, ZONE_ROOM, cardLines, listings, type CardLines } from './text.ts'

/** Every way to set out the parts of a zoom at one density, in the room for the map. */
export function arrangementsOf(parts: readonly MapPart[], style: ZoomLayout, density: Density, room: Size): Arrangement[] {
  return new Arranger(style, density, room).map(parts)
}

/** How much a card says. The actors and the external systems say less than what belongs to the system. */
export function linesFor({ kind }: MapCard, { lines, aside }: Density): CardLines {
  return kind === 'actor' || kind === 'external' ? { description: aside, names: 0 } : lines
}

class Arranger {
  private readonly style: ZoomLayout
  private readonly density: Density
  /** Boxes with nothing drawn around them all, such as the systems and the actors, keep their size and stand together. */
  private readonly together: Packing

  constructor(style: ZoomLayout, density: Density, room: Size) {
    this.style = style
    this.density = density
    this.together = { gap: density.gap, fills: false, folds: style.fitsRoom, widest: style.fitsRoom ? room.width : Infinity }
  }

  map(parts: readonly MapPart[]): Arrangement[] {
    return this.packed(parts, this.together)
  }

  private packed(parts: readonly MapPart[], packing: Packing): Arrangement[] {
    return pack(parts.map(part => ({ web: part.web, arrangements: this.sizes(part) })), packing)
  }

  private sizes(part: MapPart): Arrangement[] {
    const { inset, fitsRoom } = this.style
    switch (part.look) {
      case 'card': return this.card(part, this.widths(part))
      case 'list': return solid(part.key, listings(part.title, part.names.map(name => name.title), this.density.about))
      case 'open': return this.open(part.cards)
      case 'zone': {
        const inner = this.packed(part.parts, { ...this.together, gap: GROUP_GAP })
        return framed(part.key, inner, GROUP_INSET, textWidth(part.title) + ZONE_ROOM)
      }
      case 'frame': {
        const inner = this.packed(part.parts, { ...this.together, fills: fitsRoom })
        return framed(part.key, inner, inset, textWidth(part.title) + FRAME_ROOM)
      }
    }
  }

  /** The actors, or the external systems: all cards get the width that the longest title needs. */
  private open(cards: readonly MapCard[]): Arrangement[] {
    const width = Math.max(this.density.widths.at(-1)!, ...cards.map(card => textWidth(card.title) + CARD_ROOM))
    return pack(cards.map(card => ({ web: card.web, arrangements: this.card(card, [width]) })), this.together)
  }

  /** A container that lies under a whole row of others may spread its text over their width. */
  private widths({ kind }: MapCard): readonly number[] {
    const { widths } = this.density
    return kind === 'container' ? [...widths, ...widths.flatMap(width => [3 * width, 4 * width])] : widths
  }

  private card(card: MapCard, widths: readonly number[]): Arrangement[] {
    const { title, text } = card
    const least = CARD_ROOM + Math.max(...[title, text.technology ?? '', text.holds?.count ?? ''].map(textWidth))
    return solid(card.key, widths.map(wanted => {
      const width = Math.max(wanted, least)
      return { width, height: 1 + cardLines(text, width - CARD_ROOM, linesFor(card, this.density)).length }
    }))
  }
}
