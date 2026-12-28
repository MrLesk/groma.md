import type { Bounds, Point } from '../../../types.ts'

/** A width and a height in terminal cells. */
export interface Size {
  width: number
  height: number
}

/** Whether something of this size fits the room. */
export function fits({ width, height }: Size, room: Size): boolean {
  return width <= room.width && height <= room.height
}

/** The rectangle around all of these. */
export function around(rects: readonly Bounds[]): Bounds {
  const x = Math.min(...rects.map(rect => rect.x))
  const y = Math.min(...rects.map(rect => rect.y))
  return {
    x, y,
    width: Math.max(...rects.map(rect => rect.x + rect.width)) - x,
    height: Math.max(...rects.map(rect => rect.y + rect.height)) - y,
  }
}

/** Whether a cell lies in a rectangle. */
export function holds({ x, y, width, height }: Bounds, at: Point): boolean {
  return at.x >= x && at.y >= y && at.x < x + width && at.y < y + height
}
