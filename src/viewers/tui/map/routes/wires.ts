import type { AnnotatedRelationship, Bounds } from '../../../../types.ts'
import type { MapLayout, MapPlace } from '../layout/layout.ts'

/** One end of a wire: a box, or one row of a list with every name in it, because a route ends at the edge of the list. */
export interface End {
  key: string
  /** The cells a route ends beside. */
  bounds: Bounds
  /** Whether it is a row of a list, which a route can only reach from the left and the right. */
  isRow: boolean
}

/** Everything one route stands for: all relationships from one end to another. */
export interface Wire {
  source: End
  target: End
  relationshipIds: string[]
  /** Every relationship is still a draft. */
  draft: boolean
  /**
   * Only the wires of one bundle may share a line. They all leave one end, or they all arrive at one end, so whoever
   * follows that line from any start to any arrowhead reads a relationship that exists. The one exception is the short
   * piece right beside a row: see `comeTogether` in `traffic.ts`.
   */
  bundle: string
}

/**
 * One wire for each pair of ends, and another one for the relationships the other way. The wires of everything inside
 * `chosen` start and end at its edge. Names in one row of a list need no wire: they stand beside each other.
 */
export function wiresOf(relationships: readonly AnnotatedRelationship[], layout: MapLayout, chosen?: MapPlace): Wire[] {
  const boxes = new Map(layout.boxes.map(box => [box.key, box]))
  const endOf = (own: MapPlace): End => {
    const place = chosen !== undefined && contains(chosen.bounds, own.bounds) ? chosen : own
    if ('look' in place) return { key: place.key, bounds: place.bounds, isRow: false }
    const { y } = place.bounds
    return { key: `${place.parent} row ${y}`, bounds: { ...boxes.get(place.parent)!.bounds, y, height: 1 }, isRow: true }
  }
  const wires = new Map<string, Omit<Wire, 'bundle'>>()
  for (const { id, source, target, origin } of relationships) {
    const places = [layout.places.get(source), layout.places.get(target)]
    if (places[0] === undefined || places[1] === undefined) continue
    const [from, to] = [endOf(places[0]), endOf(places[1])]
    if (contains(from.bounds, to.bounds) || contains(to.bounds, from.bounds)) continue
    const pair = `${from.key}\0${to.key}`
    const wire = wires.get(pair) ?? { source: from, target: to, relationshipIds: [], draft: true }
    wires.set(pair, wire)
    wire.relationshipIds.push(id)
    wire.draft &&= origin === 'draft'
  }
  return bundled([...wires.values()])
}

/** Puts every wire in the bundle of its source or in that of its target, whichever has more wires to share a line with. */
function bundled(wires: readonly Omit<Wire, 'bundle'>[]): Wire[] {
  return wires.map(wire => {
    const leaving = wires.filter(({ source }) => source.key === wire.source.key)
    const arriving = wires.filter(({ target }) => target.key === wire.target.key)
    return { ...wire, bundle: leaving.length >= arriving.length ? `from ${wire.source.key}` : `to ${wire.target.key}` }
  })
}

/** Also true for a rectangle and itself. */
function contains(outer: Bounds, inner: Bounds): boolean {
  return inner.x >= outer.x && inner.y >= outer.y
    && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height
}
