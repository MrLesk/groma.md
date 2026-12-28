import type { Bounds } from '../../../../types.ts'

export type Axis = 'x' | 'y'

const AXES: readonly Axis[] = ['x', 'y']

/** The size of a rectangle along each axis. */
export const LENGTH = { x: 'width', y: 'height' } as const

/** Two groups of boxes, by index, to set side by side (x) or above each other (y). */
export interface Cut {
  first: number[]
  second: number[]
  axis: Axis
  /**
   * How far the cut leaves the web map, for each pair of boxes across it: 0 is a clean cut, 1 sets boxes side by side
   * that stand above each other there, or the reverse, and 2 or more makes them swap sides.
   */
  mixed: number
  /** The same for each pair of boxes on the whole surface: what the cut adds to the bend. */
  bend: number
}

/** A cut is clean when `mixed` is at most this. */
const CLEAN = 0.2

/** The most cuts tried for one set of boxes, and one more when they may fold. */
const MOST_CUTS = 8

/** Trying many cuts of more boxes than this takes too long, so they are first cut in two at their clearest gap. */
const TRY_ALL = 13

/** Finds the gaps of the web map along which a set of boxes can be cut in two. */
export class Cutter {
  private readonly web: readonly Bounds[]
  private readonly folds: boolean
  private readonly pairs: number
  private readonly reach: Record<Axis, number[][]>

  /** With `folds`, boxes side by side on the web map may be set above each other, and the reverse. */
  constructor(web: readonly Bounds[], folds: boolean) {
    this.web = web
    this.folds = folds
    this.pairs = Math.max(1, web.length * (web.length - 1) / 2)
    this.reach = { x: reachesPast(web, 'x'), y: reachesPast(web, 'y') }
  }

  /** The cuts worth trying for these boxes, the cleanest first. */
  cutsOf(members: readonly number[]): Cut[] {
    const cuts = this.everyCut(members).sort((a, b) => a.mixed - b.mixed)
    if (members.length > TRY_ALL) {
      const uneven = ({ first, second }: Cut): number => Math.abs(first.length - second.length) / members.length
      return cuts.sort((a, b) => a.mixed + uneven(a) - b.mixed - uneven(b)).slice(0, 1)
    }
    const clean = cuts.filter(cut => cut.mixed <= CLEAN).length
    return cuts.slice(0, Math.max(2, Math.min(clean, MOST_CUTS)) + (this.folds ? 1 : 0))
  }

  private everyCut(members: readonly number[]): Cut[] {
    return AXES.flatMap(order => {
      const middle = (index: number): number => this.web[index]![order] + this.web[index]![LENGTH[order]] / 2
      const ordered = [...members].sort((a, b) => middle(a) - middle(b))
      const axes = this.folds ? AXES : [order]
      return ordered.slice(1).flatMap((_, index) => axes.map(axis =>
        this.cut(ordered.slice(0, index + 1), ordered.slice(index + 1), axis)))
    })
  }

  private cut(first: number[], second: number[], axis: Axis): Cut {
    let mixed = 0
    for (const a of first) for (const b of second) mixed += this.reach[axis][a]![b]!
    return { first, second, axis, mixed: mixed / (first.length * second.length), bend: mixed / this.pairs }
  }
}

/** How far each box reaches past the start of each other one, measured in the smaller of the two: 0 when it ends before the other one starts. */
function reachesPast(web: readonly Bounds[], axis: Axis): number[][] {
  const length = LENGTH[axis]
  return web.map(a => web.map(b => {
    const past = Math.max(0, a[axis] + a[length] - b[axis])
    return past / Math.max(1, Math.min(a[length], b[length]))
  }))
}
