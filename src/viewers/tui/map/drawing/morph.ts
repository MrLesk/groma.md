import type { Bounds, Point } from '../../../../types.ts'
import { startOf } from '../../atoms/text.ts'
import { around } from '../bounds.ts'
import type { MapBox, MapLayout, MapName, MapPlace } from '../layout/layout.ts'
import { rolesOf, type Lit } from '../lit.ts'
import { boxColors, drawBox } from './boxes.ts'
import type { CellGrid } from './cells.ts'
import { drawName } from './names.ts'
import { drawOpenGround, type MapPicture } from './paint.ts'
import { Pen } from './pen.ts'

/** The narrowest frame that still shows a line. */
const SMALLEST_FRAME = 4

/**
 * One moment on the way from the picture `from` (t = 0) to the picture `to` (t = 1). Every box of `to` grows out of
 * itself in `from`, or out of its share of the box that held it there. To zoom out, run it backwards.
 */
export function paintMorph(from: MapPicture, to: MapPicture, t: number, lit: Lit | undefined, grid: CellGrid): void {
  const { layout } = to.map
  const { colors } = grid
  // The boxes move over the window, so this pen draws at the cells of the window.
  const pen = new Pen(grid, { x: 0, y: 0 })
  const origins = new Origins(from, to)
  const roleOf = rolesOf(lit, layout)
  const grounds = new Map<string, string>()
  drawOpenGround(new Pen(grid, to.camera))
  for (const box of layout.boxes) {
    const [start, end] = [origins.of(box), inWindow(box.bounds, to.camera)]
    const bounds = between(start, end, t)
    const look = boxColors(box, grounds.get(box.parent ?? '') ?? colors.paper, roleOf(box), colors)
    grounds.set(box.key, look.ground)
    if (box.look === 'frame' && bounds.width < SMALLEST_FRAME) continue
    // Text would jump from line to line in a box that grows. One that only moves takes its text along.
    const keepsSize = start.width === end.width && start.height === end.height
    drawBox({ ...box, bounds, title: startOf(box.title, bounds.width - 3), text: keepsSize ? box.text : [] }, look, pen)
    const names = keepsSize ? namesMovedTo(bounds, box, layout) : []
    for (const name of names) drawName(name, look.ground, roleOf(name), pen)
  }
}

/** The names of a list while it stands somewhere else. */
function namesMovedTo({ x, y }: Bounds, list: MapBox, { names }: MapLayout): MapName[] {
  return names.filter(({ parent }) => parent === list.key).map(name => ({
    ...name, bounds: { ...name.bounds, x: name.bounds.x + x - list.bounds.x, y: name.bounds.y + y - list.bounds.y },
  }))
}

function inWindow(bounds: Bounds, camera: Point): Bounds {
  return { ...bounds, x: bounds.x - camera.x, y: bounds.y - camera.y }
}

function between(start: Bounds, end: Bounds, t: number): Bounds {
  const part = (side: keyof Bounds): number => Math.round(start[side] + (end[side] - start[side]) * t)
  return { x: part('x'), y: part('y'), width: Math.max(1, part('width')), height: Math.max(1, part('height')) }
}

/** Where the boxes of a view come from, in cells of the window. */
class Origins {
  private readonly boxes: ReadonlyMap<string, Bounds>
  private readonly names: ReadonlyMap<string, Bounds>
  private readonly to: MapPicture
  private readonly around: ReadonlyMap<string, MapBox>

  constructor(from: MapPicture, to: MapPicture) {
    const placesOf = (places: readonly MapPlace[]) => new Map(places.map(({ key, bounds }) => [key, inWindow(bounds, from.camera)]))
    this.boxes = placesOf(from.map.layout.boxes)
    this.names = placesOf(from.map.layout.names)
    this.to = to
    this.around = new Map(to.map.layout.boxes.map(box => [box.key, box]))
  }

  of(box: MapBox): Bounds {
    // A name in a list grows to its card out of the list, not out of its line: all lines would cover each other on the way.
    return this.boxes.get(box.key) ?? this.shareOfHolder(box) ?? this.names.get(box.key) ?? this.membersOf(box)
      ?? { ...middle(inWindow(box.bounds, this.to.camera)), width: 1, height: 1 }
  }

  /** The same share of the box that held it before. */
  private shareOfHolder(box: MapBox): Bounds | undefined {
    let holder = this.around.get(box.parent ?? '')
    while (holder !== undefined && !this.boxes.has(holder.key)) holder = this.around.get(holder.parent ?? '')
    if (holder === undefined) return undefined
    const before = this.boxes.get(holder.key)!
    const [across, down] = [before.width / holder.bounds.width, before.height / holder.bounds.height]
    return {
      x: before.x + (box.bounds.x - holder.bounds.x) * across, y: before.y + (box.bounds.y - holder.bounds.y) * down,
      width: box.bounds.width * across, height: box.bounds.height * down,
    }
  }

  /** The rectangle around everything that a new group or list holds. */
  private membersOf({ members = [] }: MapBox): Bounds | undefined {
    const held = members.flatMap(id => this.boxes.get(id) ?? this.names.get(id) ?? [])
    return held.length === 0 ? undefined : around(held)
  }
}

function middle({ x, y, width, height }: Bounds): Point {
  return { x: x + width / 2, y: y + height / 2 }
}
