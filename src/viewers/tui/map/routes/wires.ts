import type { AnnotatedRelationship, Bounds } from '../../../../types.ts'
import type { MapLayout, MapPlace } from '../layout/layout.ts'

/** One end of a wire: a box, or one name in a list. */
export interface End {
  /** The key of that box or name. Two wires with the same end may share a line. */
  key: string
  /** The cells a route ends beside. For a name that is its line across the whole list. */
  bounds: Bounds
  /** Whether it is a name, which a route can only reach from the left and the right. */
  isName: boolean
}

/** Everything one route stands for: all relationships between the same two places. */
export interface Wire {
  source: End
  target: End
  /** The relationships from the source to the target, and those the other way. */
  relationshipIds: string[]
  returnIds: string[]
  /** Every relationship is still a draft. */
  draft: boolean
}

/** Wires with the same source or the same target may share a line: the line then means "this one thing uses both". */
export function related(a: Wire, b: Wire): boolean {
  return a.source.key === b.source.key || a.target.key === b.target.key
}

/** One wire for each pair of places. With `byName`, a relationship ends at the name in a list instead of at the whole list. */
export function wiresOf(relationships: readonly AnnotatedRelationship[], layout: MapLayout, byName: boolean): Wire[] {
  const boxes = new Map(layout.boxes.map(box => [box.key, box]))
  const endOf = (place: MapPlace): End => {
    if ('look' in place) return { key: place.key, bounds: place.bounds, isName: false }
    const list = boxes.get(place.parent)!
    return byName ? { key: place.key, bounds: { ...list.bounds, y: place.bounds.y, height: 1 }, isName: true } : endOf(list)
  }
  const wires = new Map<string, Wire>()
  for (const { id, source, target, origin } of relationships) {
    const places = [layout.places.get(source), layout.places.get(target)]
    if (places[0] === undefined || places[1] === undefined) continue
    const [from, to] = [endOf(places[0]), endOf(places[1])]
    if (contains(from.bounds, to.bounds) || contains(to.bounds, from.bounds)) continue
    const back = wires.get(`${to.key}\0${from.key}`)
    const wire = back ?? wires.get(`${from.key}\0${to.key}`)
      ?? { source: from, target: to, relationshipIds: [], returnIds: [], draft: true }
    if (wire !== back) wires.set(`${from.key}\0${to.key}`, wire)
    const ids = wire === back ? wire.returnIds : wire.relationshipIds
    ids.push(id)
    wire.draft &&= origin === 'draft'
  }
  return [...wires.values()]
}

/** Also true for a rectangle and itself. */
function contains(outer: Bounds, inner: Bounds): boolean {
  return inner.x >= outer.x && inner.y >= outer.y
    && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height
}
