import type { Point } from '../../../../types.ts'

/** The four ways out of a cell. Their numbers let a search and the line glyphs count with them. */
export const UP = 0
export const RIGHT = 1
export const DOWN = 2
export const LEFT = 3
export const DIRECTIONS = [UP, RIGHT, DOWN, LEFT] as const

const STEPS: readonly Point[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }]

export function opposite(direction: number): number {
  return (direction + 2) % 4
}

export function runsAcross(direction: number): boolean {
  return direction === LEFT || direction === RIGHT
}

export function stepFrom({ x, y }: Point, direction: number): Point {
  const step = STEPS[direction]!
  return { x: x + step.x, y: y + step.y }
}

/** The way from a cell to one beside it. */
export function directionTo(from: Point, to: Point): number {
  if (to.x !== from.x) return to.x > from.x ? RIGHT : LEFT
  return to.y > from.y ? DOWN : UP
}
