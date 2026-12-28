import type { Bounds } from '../../../../types.ts'
import { fits, type Size } from '../bounds.ts'

/** One way to set out some boxes: the cells it needs, and how to place the boxes in an area of at least that size. */
export interface Arrangement extends Size {
  /**
   * How far it leaves the web map: the share of box pairs that stand above each other although the web has them side by
   * side, or the reverse, added up over its surfaces. A pair that swaps sides counts at least twice. 0 keeps every side.
   */
  bend: number
  /** Adds the bounds of every box to `placed`. */
  place(area: Bounds, placed: Map<string, Bounds>): void
}

/** How many proportions, from tall to wide, are told apart each time the width doubles. More finds a better fit and takes longer. */
const PROPORTIONS = 4

function cellCount({ width, height }: Size): number {
  return width * height
}

function lowest<T>(items: readonly T[], compare: (a: T, b: T) => number): T {
  return items.reduce((best, item) => compare(item, best) < 0 ? item : best)
}

/** Of the arrangements that need the same cells, only the straightest. Combining boxes makes thousands of equal ones. */
function straightestOfEachSize(arrangements: readonly Arrangement[]): Arrangement[] {
  const bySize = new Map<number, Arrangement>()
  for (const one of arrangements) {
    const size = one.width * 1e6 + one.height
    const known = bySize.get(size)
    if (known === undefined || one.bend < known.bend) bySize.set(size, one)
  }
  return [...bySize.values()]
}

/** Leaves out every arrangement that another one beats in width, height and bend. */
function unbeaten(arrangements: readonly Arrangement[]): Arrangement[] {
  const kept: Arrangement[] = []
  for (const one of [...arrangements].sort((a, b) => a.width - b.width || a.height - b.height || a.bend - b.bend)) {
    // What stands before it in this order is never wider.
    if (!kept.some(other => other.height <= one.height && other.bend <= one.bend)) kept.push(one)
  }
  return kept
}

/** The smallest and the straightest arrangement of each proportion. Keeping only these makes combining them fast. */
export function worthKeeping(arrangements: readonly Arrangement[]): Arrangement[] {
  const proportions = Map.groupBy(unbeaten(straightestOfEachSize(arrangements)), ({ width, height }) =>
    Math.round(Math.log2(width / height) * PROPORTIONS))
  return [...new Set([...proportions.values()].flatMap(similar => [
    lowest(similar, (a, b) => cellCount(a) - cellCount(b)),
    lowest(similar, (a, b) => a.bend - b.bend || cellCount(a) - cellCount(b)),
  ]))]
}

/**
 * The arrangement closest to the web map that fits the room. When none does, the closest of all, and the reader moves
 * over it: boxes that keep their places help more than a smaller map with others.
 */
export function closest(arrangements: readonly Arrangement[], room: Size): Arrangement {
  const over = ({ width, height }: Size): number =>
    Math.max(0, width - room.width) / room.width + Math.max(0, height - room.height) / room.height
  const fitting = arrangements.filter(one => fits(one, room))
  return lowest(fitting.length > 0 ? fitting : arrangements, (a, b) => a.bend - b.bend || over(a) - over(b) || cellCount(a) - cellCount(b))
}

/** Places count far more than ground in the close-up, because the reader moves over it anyway. */
const BEND_WEIGHT = 6
const STRETCH_WEIGHT = 0.5

/** The arrangement with the least ground to cross that keeps the places of the web map and, roughly, its proportions. */
export function compact(arrangements: readonly Arrangement[], web: Size): Arrangement {
  // A terminal cell is about twice as tall as it is wide.
  const stretched = ({ width, height }: Size): number => Math.abs(Math.log(width / (2 * height) / (web.width / web.height)))
  const cost = (one: Arrangement): number => Math.log(cellCount(one)) + STRETCH_WEIGHT * stretched(one) + BEND_WEIGHT * one.bend
  return lowest(arrangements, (a, b) => cost(a) - cost(b))
}
