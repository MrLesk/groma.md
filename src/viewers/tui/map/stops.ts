import type { Bounds, Point } from '../../../types.ts'
import { holds } from './bounds.ts'
import type { MapLayout } from './layout/layout.ts'

export type MapDirection = 'up' | 'down' | 'left' | 'right'

/** Where the arrow keys stop: at every name, and at every card that draws an element. */
function stopsOf({ boxes, names }: MapLayout): Map<string, Bounds> {
  const cards = boxes.filter(box => box.look === 'card')
  const stops = new Map<string, Bounds>()
  for (const { elementId, bounds } of [...cards, ...names]) {
    if (elementId !== undefined) stops.set(elementId, bounds)
  }
  return stops
}

/** The next element from the chosen one. An open system or container is no stop itself: from there any arrow goes to the first element inside. */
export function nextStop(layout: MapLayout, chosen: string, direction: MapDirection): string | undefined {
  const stops = stopsOf(layout)
  const from = layout.places.get(chosen)!.bounds
  if (stops.has(chosen)) return nearestInDirection(stops, from, direction)
  const inside = [...stops].filter(([, bounds]) => holds(from, bounds))
  return inside.sort(([, a], [, b]) => a.y - b.y || a.x - b.x)[0]?.[0]
}

/** The nearest rectangle that lies wholly on that side. One straight ahead wins over a closer one off to the side. */
export function nearestInDirection(places: ReadonlyMap<string, Bounds>, from: Bounds, direction: MapDirection): string | undefined {
  const sideways = direction === 'left' || direction === 'right'
  const forward = direction === 'right' || direction === 'down'
  const [along, length, across, breadth] = sideways ? ['x', 'width', 'y', 'height'] as const : ['y', 'height', 'x', 'width'] as const
  // A cell is about twice as high as it is wide.
  const [alongCell, acrossCell] = sideways ? [1, 2] : [2, 1]
  let best: { id: string; cost: number } | undefined
  for (const [id, to] of places) {
    const ahead = forward ? to[along] - from[along] - from[length] : from[along] - to[along] - to[length]
    if (ahead < 0) continue
    const aside = Math.max(0, to[across] - from[across] - from[breadth] + 1, from[across] - to[across] - to[breadth] + 1)
    const offCentre = Math.abs(to[across] + to[breadth] / 2 - from[across] - from[breadth] / 2)
    const cost = ahead * alongCell + 3 * aside * acrossCell + 0.1 * offCentre
    if (best === undefined || cost < best.cost) best = { id, cost }
  }
  return best?.id
}

/** The element whose middle is nearest to a cell of the map. */
export function nearestStop(layout: MapLayout, { x, y }: Point): string | undefined {
  const off = ({ x: left, y: top, width, height }: Bounds): number => Math.abs(left + width / 2 - x) + 2 * Math.abs(top + height / 2 - y)
  return [...stopsOf(layout)].sort(([, a], [, b]) => off(a) - off(b))[0]?.[0]
}

/** The element drawn at a cell of the map: a name, else the nearest box around the cell that draws one. */
export function elementAt({ boxes, names }: MapLayout, at: Point): string | undefined {
  const name = names.find(({ bounds }) => holds(bounds, at))
  // What stands on a box comes after it, so the last box around the cell is the nearest.
  return name?.elementId ?? boxes.findLast(({ elementId, bounds }) => elementId !== undefined && holds(bounds, at))?.elementId
}
