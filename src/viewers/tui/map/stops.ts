import type { Bounds, Point } from '../../../types.ts'
import { holds } from './bounds.ts'
import type { MapLayout } from './layout/layout.ts'

export type MapDirection = 'up' | 'down' | 'left' | 'right'

/** Where the arrow keys stop: at every name and every card. An open system, container or group is no stop itself. */
function stopsOf({ boxes, names }: MapLayout): Map<string, Bounds> {
  const cards = boxes.filter(box => box.look === 'card')
  return new Map([...cards, ...names].map(({ key, bounds }) => [key, bounds]))
}

/** The first stop inside an open system, container or group. A name and a card have none inside. */
export function firstInside(layout: MapLayout, chosen: string): string | undefined {
  const stops = stopsOf(layout)
  if (stops.has(chosen)) return undefined
  const { bounds: around } = layout.places.get(chosen)!
  const inside = [...stops].filter(([, bounds]) => holds(around, bounds))
  return inside.sort(([, a], [, b]) => a.y - b.y || a.x - b.x)[0]?.[0]
}

/** The next stop from the chosen one. From an open system, container or group any arrow goes to the first one inside. */
export function nextStop(layout: MapLayout, chosen: string, direction: MapDirection): string | undefined {
  const stops = stopsOf(layout)
  const from = stops.get(chosen)
  return from === undefined ? firstInside(layout, chosen) : nearestInDirection(stops, from, direction)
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

/** The stop whose middle is nearest to a cell of the map. */
export function nearestStop(layout: MapLayout, { x, y }: Point): string | undefined {
  const off = ({ x: left, y: top, width, height }: Bounds): number => Math.abs(left + width / 2 - x) + 2 * Math.abs(top + height / 2 - y)
  return [...stopsOf(layout)].sort(([, a], [, b]) => off(a) - off(b))[0]?.[0]
}

/** What a click on a cell of the map chooses: a name, else the nearest box around the cell that draws an element or a group. */
export function choiceAt({ boxes, names, places }: MapLayout, at: Point): string | undefined {
  const name = names.find(({ bounds }) => holds(bounds, at))
  // What stands on a box comes after it, so the last box around the cell is the nearest.
  return (name ?? boxes.findLast(({ key, bounds }) => places.has(key) && holds(bounds, at)))?.key
}
