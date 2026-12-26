import type { CellRect } from '../types.ts'
import { groundOf, type Box } from './boxes.ts'
import { axesOf, end, EPSILON, inTheWay, LEAST_ROOM, moveAlong, ROOM, type Axis } from './seam.ts'

/*
 * A box with a place stands exactly there, and what is in its way moves aside. It leaves its place only when that is much
 * shorter, such as when a container of today grew by some cells until it reached it.
 */

/** How many cells the rest of a surface moves before a placed box moves one. */
const PLACE_WORTH = 2

/** One way to separate a placed box from what is in its way: who moves away from the corner, and how far. */
interface Separation {
  /** A placed box that moves alone. Without one, all boxes without a place move in one piece, from the placed box on. */
  mover?: Box
  axis: Axis
  by: number
}

const middleOf = (rect: CellRect, axis: Axis): number => (rect[axis] + end(rect, axis)) / 2

/** True for a box without a place that lies with more than half of it beyond the beginning of a ground. */
const givesWay = (other: Box, ground: CellRect, axis: Axis): boolean => !other.placed && middleOf(groundOf(other), axis) >= ground[axis]

/** Every way to separate a placed box from those in its way. Of two boxes, the one further from the corner moves. */
function separationsFor(box: Box, others: readonly Box[], surface: Box): Separation[] {
  const ground = groundOf(box)
  const room = ROOM[surface.kind]
  return axesOf(surface).flatMap(axis => {
    const cells = (inner: CellRect, start: number): number => Math.ceil(end(inner, axis) + room - start - EPSILON)
    const loose = others.filter(other => givesWay(other, ground, axis))
    const firm = others.filter(other => !givesWay(other, ground, axis))
    const seam = loose.length === 0 ? [] : [{ axis, by: cells(ground, Math.min(...loose.map(other => groundOf(other)[axis]))) }]
    return [...seam, ...firm.map((other): Separation => {
      const reached = groundOf(other)
      const isBefore = !other.placed || reached[axis] < ground[axis]
      return isBefore ? { mover: box, axis, by: cells(reached, ground[axis]) } : { mover: other, axis, by: cells(ground, reached[axis]) }
    })]
  })
}

function separate({ mover, axis, by }: Separation, box: Box, surface: Box): void {
  const ground = groundOf(box)
  const movers = mover === undefined ? surface.contents.filter(other => givesWay(other, ground, axis)) : [mover]
  for (const other of movers) moveAlong(other, axis, by)
}

/** The boxes of a surface from its corner outwards. So only where they stand decides which one moves, not which came first. */
function fromCorner(surface: Box): Box[] {
  const steps = ({ item: { rect } }: Box): number => rect.gx + rect.gy
  return surface.contents.toSorted((one, other) => steps(one) - steps(other) || one.item.rect.gx - other.item.rect.gx)
}

/**
 * Gives every placed box of a surface its room. Along each axis, a box is only ever moved by one that lies nearer to the
 * corner, and always away from it. So no two boxes push each other in turn, and this ends.
 */
export function settle(surface: Box): void {
  const boxes = fromCorner(surface)
  const placed = boxes.filter(box => box.placed)
  const cost = ({ mover, by }: Separation): number => mover === undefined ? by : by * PLACE_WORTH
  let index = 0
  while (index < placed.length) {
    const box = placed[index]!
    const others = inTheWay(groundOf(box), boxes.filter(other => other !== box), LEAST_ROOM)
    if (others.length === 0) {
      index += 1
      continue
    }
    const cheapest = separationsFor(box, others, surface).reduce((least, other) => cost(other) < cost(least) ? other : least)
    separate(cheapest, box, surface)
    // What moved can stand in the way of a box that had its room already.
    index = 0
  }
}
