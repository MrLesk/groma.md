import type { Bounds } from '../../../../types.ts'
import { around, type Size } from '../bounds.ts'
import { worthKeeping, type Arrangement } from './arrangement.ts'
import { Cutter, LENGTH, type Axis, type Cut } from './cuts.ts'
import type { Gap, Inset } from './densities.ts'

/**
 * Sets boxes out in terminal cells at the places they have on the web map. It cuts the boxes in two along the gaps of
 * the web map, over and over, until every box stands alone. To save room, boxes that stand side by side there may end up
 * above each other, and hardly ever swap sides. A box can offer several sizes, so every cut keeps all arrangements worth
 * having, and `layout.ts` picks one at the end.
 */

/** A box to pack, with every size it can take. */
interface PackedBox {
  /** Its place on the web map. */
  web: Bounds
  arrangements: Arrangement[]
}

/** How boxes may be packed. */
export interface Packing {
  gap: Gap
  /** Whether boxes grow to fill an area larger than they need. Otherwise they keep their size and stand together. */
  fills: boolean
  /** Whether a row of the web map may become a column, or a column a row. */
  folds: boolean
  /** Wider arrangements are left out when there is a narrower one. */
  widest: number
}

/** All arrangements worth having of these boxes together. */
export function pack(boxes: readonly PackedBox[], packing: Packing): Arrangement[] {
  if (boxes.length === 0) return []
  const cutter = new Cutter(boxes.map(box => box.web), packing.folds)
  /** Different cuts often leave the same boxes together. */
  const known = new Map<string, Arrangement[]>()

  function arrange(members: readonly number[]): Arrangement[] {
    if (members.length === 1) return worthKeeping(boxes[members[0]!]!.arrangements)
    const name = [...members].sort((a, b) => a - b).join()
    const before = known.get(name)
    if (before !== undefined) return before
    const all = cutter.cutsOf(members).flatMap(cut => {
      const [firsts, seconds] = [sidesOf(cut.first), sidesOf(cut.second)]
      return firsts.flatMap(first => seconds.map(second => joined(cut, first, second, packing)))
    })
    const narrow = all.filter(({ width }) => width <= packing.widest)
    const kept = worthKeeping(narrow.length > 0 ? narrow : all)
    known.set(name, kept)
    return kept
  }

  /** The boxes on one side of a cut, in every arrangement worth having. */
  function sidesOf(members: readonly number[]): Side[] {
    const web = around(members.map(index => boxes[index]!.web))
    return arrange(members).map(arrangement => ({ web, arrangement }))
  }

  return arrange(boxes.map((_, index) => index))
}

/** A box that can take each of these sizes. */
export function solid(key: string, sizes: readonly Size[]): Arrangement[] {
  return sizes.map(({ width, height }) => ({
    width, height, bend: 0,
    place(area, placed) { placed.set(key, area) },
  }))
}

/** A box around others, with `inset` cells between its edge and them. */
export function framed(key: string, inner: readonly Arrangement[], inset: Inset, leastWidth: number): Arrangement[] {
  return inner.map(content => ({
    width: Math.max(leastWidth, content.width + 2 * inset.x),
    height: content.height + inset.top + inset.bottom,
    bend: content.bend,
    place(area, placed) {
      placed.set(key, area)
      content.place({
        x: area.x + inset.x, y: area.y + inset.top,
        width: area.width - 2 * inset.x, height: area.height - inset.top - inset.bottom,
      }, placed)
    },
  }))
}

/** One side of a cut. */
interface Side {
  web: Bounds
  arrangement: Arrangement
}

/** The two sides of a cut next to each other. */
function joined(cut: Cut, first: Side, second: Side, packing: Packing): Arrangement {
  const { gap } = packing
  const [a, b] = [first.arrangement, second.arrangement]
  const beside = cut.axis === 'x'
  return {
    width: beside ? a.width + gap.x + b.width : Math.max(a.width, b.width),
    height: beside ? Math.max(a.height, b.height) : a.height + gap.y + b.height,
    bend: a.bend + b.bend + cut.bend,
    place: (area, placed) => placeSides(cut.axis, [first, second], area, packing, placed),
  }
}

/** Shares an area between the two sides of a cut. */
function placeSides(axis: Axis, sides: readonly [Side, Side], area: Bounds, { gap, fills }: Packing, placed: Map<string, Bounds>): void {
  const length = LENGTH[axis]
  const [a, b] = sides.map(side => side.arrangement[length]) as [number, number]
  const spare = area[length] - a - gap[axis] - b
  // To fill the area both sides grow in proportion.
  const first = fills ? a + Math.round(spare * a / (a + b)) : a
  const areas = split(area, axis, area[axis] + first, gap[axis])
  const web = around(sides.map(side => side.web))
  for (const [index, side] of sides.entries()) {
    side.arrangement.place(fills ? areas[index]! : standing(side, web, areas[index]!, axis), placed)
  }
}

function acrossOf(axis: Axis): Axis {
  return axis === 'x' ? 'y' : 'x'
}

/** The two parts of a rectangle: up to `at`, and from `gap` cells after it. */
function split(rect: Bounds, axis: Axis, at: number, gap: number): [Bounds, Bounds] {
  const length = LENGTH[axis]
  return [
    { ...rect, [length]: at - rect[axis] },
    { ...rect, [axis]: at + gap, [length]: rect[axis] + rect[length] - at - gap },
  ]
}

/** Where a side that keeps its size stands in a larger area: at the start along the cut, and across it as on the web map. */
function standing({ arrangement, web }: Side, webAround: Bounds, area: Bounds, axis: Axis): Bounds {
  const across = acrossOf(axis)
  const breadth = LENGTH[across]
  const room = area[breadth] - arrangement[breadth]
  const webRoom = webAround[breadth] - web[breadth]
  const share = webRoom <= 0 ? 0 : (web[across] - webAround[across]) / webRoom
  return { ...area, width: arrangement.width, height: arrangement.height, [across]: area[across] + leaning(share, room) }
}

/** At the start, in the middle or at the end of the free room. */
function leaning(share: number, room: number): number {
  if (share < 0.34) return 0
  return share > 0.66 ? room : Math.floor(room / 2)
}
