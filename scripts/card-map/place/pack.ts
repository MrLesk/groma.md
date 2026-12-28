/**
 * Place, step 4: where every surface and card stands, in cells.
 *
 * The nesting is the sheet's; the positions are packed for a terminal window. The open container stands under a row
 * of the cards and groups that share its island, and lays what it holds out in columns: west to east as on the
 * sheet, north to south within a column. Every other surface holds what lies on it in rows, in sheet order. The
 * island of actors and the island of external systems are one column each, as on the sheet.
 */
import type { Bounds, Point } from '../../../src/types.ts'
import { cellsOf } from '../text.ts'
import { isCard, type DrawnCard, type DrawnShape, type DrawnSurface } from './drawn.ts'
import { MAX_CARD_WIDTH } from './face.ts'

export interface Size {
  width: number
  height: number
}

/** Free cells between neighbours: wires run there, so cards keep more room than frames. */
const GAP = { card: { x: 8, y: 2 }, surface: { x: 6, y: 2 } }
/** Free columns between two islands. */
const ISLAND_GAP = 8
/** Free rows between the open container and the row of its island's other cards and groups above it. */
const SHELF_GAP = 3
/** Blank cells between a frame and what lies on it. */
const INSET = { x: 3, top: 2, bottom: 2 }
/**
 * The cells a frame's top line needs beside its name: two before the name, a blank on each side of it, and four
 * after it, so the name never reaches a corner.
 */
const NAME_ROOM = 8
/** Width to height that a surface of rows aims for, in cells. A cell is about twice as tall as it is wide. */
const ASPECT = 3.2
/** The width an open container aims for. A fixed number of columns, not the width of the terminal it runs in. */
const TARGET_COLUMNS = 184
/** A group holds two cards side by side. */
const GROUP_ROOM = MAX_CARD_WIDTH * 2 + GAP.card.x

interface Packing {
  kidsOf(shape: DrawnShape): DrawnShape[]
  /** A card's size; cards of one group share the widest card's width. */
  cardSize(card: DrawnCard): Size
  /** Each shape's size. `measure` is the only writer. */
  sizes: Map<DrawnShape, Size>
  /** Each shape's top left corner, counted from its parent's top left corner. */
  offsets: Map<DrawnShape, Point>
}

const middleX = (shape: DrawnShape): number => shape.sheet.gx + shape.sheet.w / 2
const middleY = (shape: DrawnShape): number => shape.sheet.gy + shape.sheet.d / 2
const westToEast = (a: DrawnShape, b: DrawnShape): number => middleX(a) - middleX(b)
const northToSouth = (a: DrawnShape, b: DrawnShape): number => middleY(a) - middleY(b)

const gapOf = (kids: readonly DrawnShape[]) => (kids.every(isCard) ? GAP.card : GAP.surface)

/** A frame around content of the given size: room for its insets and, on the top line, for its name. */
function framed(surface: DrawnSurface, content: Size): Size {
  return {
    width: Math.max(cellsOf(surface.title) + NAME_ROOM, content.width + INSET.x * 2),
    height: INSET.top + content.height + INSET.bottom,
  }
}

function put(packing: Packing, kid: DrawnShape, x: number, y: number): void {
  packing.offsets.set(kid, { x: INSET.x + x, y: INSET.top + y })
}

/** The size of a shape that `measure` has measured. */
const sizeOf = (packing: Packing, shape: DrawnShape): Size => packing.sizes.get(shape)!

/** Lays measured kids out in rows no wider than `room`: north to south, and west to east within a row. */
function rows(packing: Packing, kids: readonly DrawnShape[], room: number): Size {
  const gap = gapOf(kids)
  const lines: { kids: DrawnShape[]; width: number }[] = []
  for (const kid of [...kids].sort(northToSouth)) {
    const width = sizeOf(packing, kid).width
    const line = lines.at(-1)
    if (line !== undefined && line.width + gap.x + width <= room) {
      line.kids.push(kid)
      line.width += gap.x + width
    } else lines.push({ kids: [kid], width })
  }

  let top = 0
  for (const line of lines) {
    let left = 0
    for (const kid of line.kids.sort(westToEast)) {
      put(packing, kid, left, top)
      left += sizeOf(packing, kid).width + gap.x
    }
    top += Math.max(...line.kids.map(kid => sizeOf(packing, kid).height)) + gap.y
  }
  return { width: Math.max(0, ...lines.map(line => line.width)), height: Math.max(0, top - gap.y) }
}

/** Lays measured kids out in `count` columns of similar height: west to east across columns, north to south within one. */
function columns(packing: Packing, kids: readonly DrawnShape[], count: number): Size {
  const gap = GAP.surface
  const tall = (kid: DrawnShape): number => sizeOf(packing, kid).height + gap.y
  const total = kids.reduce((sum, kid) => sum + tall(kid), 0)
  const stacks: DrawnShape[][] = [[]]
  let filled = 0
  for (const kid of [...kids].sort(westToEast)) {
    const stack = stacks.at(-1)!
    const used = stack.reduce((sum, item) => sum + tall(item), 0)
    // A new column starts once this kid's middle would pass the height an even split gives the columns so far.
    const pastShare = filled + used + tall(kid) / 2 > (total * stacks.length) / count
    if (stack.length > 0 && stacks.length < count && pastShare) {
      filled += used
      stacks.push([kid])
    } else stack.push(kid)
  }

  let left = 0
  let height = 0
  for (const stack of stacks) {
    let top = 0
    for (const kid of stack.sort(northToSouth)) {
      put(packing, kid, left, top)
      top += tall(kid)
    }
    left += Math.max(0, ...stack.map(kid => sizeOf(packing, kid).width)) + gap.x
    height = Math.max(height, top - gap.y)
  }
  return { width: Math.max(0, left - gap.x), height }
}

/** Measures every kid with the same room, and returns their sizes in the kids' order. */
function measureAll(packing: Packing, kids: readonly DrawnShape[], room: number): Size[] {
  return kids.map(kid => measure(packing, kid, room))
}

/** The open container: its groups and loose cards, each given a group's room, in as many columns as fit the target. */
function openContainerSize(packing: Packing, container: DrawnSurface): Size {
  const kids = packing.kidsOf(container)
  measureAll(packing, kids, GROUP_ROOM)

  const columnWidth = GROUP_ROOM + INSET.x * 2 + GAP.surface.x
  const fitting = Math.floor((TARGET_COLUMNS + GAP.surface.x) / columnWidth)
  return framed(container, columns(packing, kids, Math.max(1, Math.min(kids.length, fitting))))
}

/** The island that holds the open container: its other cards and groups in rows, and the container below them. */
function islandOfOpenContainerSize(packing: Packing, island: DrawnSurface, container: DrawnSurface): Size {
  const others = packing.kidsOf(island).filter(kid => kid !== container)
  measureAll(packing, others, GROUP_ROOM)
  const containerSize = measure(packing, container, TARGET_COLUMNS)

  const shelf = rows(packing, others, Math.max(TARGET_COLUMNS, containerSize.width))
  const containerTop = shelf.height + SHELF_GAP
  put(packing, container, 0, containerTop)
  return framed(island, {
    width: Math.max(shelf.width, containerSize.width),
    height: containerTop + containerSize.height,
  })
}

/** Any other surface: what lies on it in rows, as wide as its room allows and close to the aimed shape. */
function rowsSurfaceSize(packing: Packing, surface: DrawnSurface, room: number): Size {
  const kids = packing.kidsOf(surface)
  const sizes = measureAll(packing, kids, room)
  const gap = gapOf(kids)
  const widest = Math.max(0, ...sizes.map(size => size.width))
  const area = sizes.reduce((sum, size) => sum + (size.width + gap.x) * (size.height + gap.y), 0)
  const wanted = surface.column ? widest : Math.max(widest, Math.sqrt(area * ASPECT))
  return framed(surface, rows(packing, kids, Math.min(room, wanted)))
}

function surfaceSize(packing: Packing, surface: DrawnSurface, room: number): Size {
  if (surface.kind === 'container') return openContainerSize(packing, surface)
  const container = packing.kidsOf(surface).find(
    (kid): kid is DrawnSurface => !isCard(kid) && kid.kind === 'container',
  )
  if (container !== undefined) return islandOfOpenContainerSize(packing, surface, container)
  return rowsSurfaceSize(packing, surface, room)
}

/**
 * Sizes one shape, top down, places everything inside it, and records its size. `room` is the width a surface
 * of rows may use; the open container and its island aim for the target width instead.
 */
function measure(packing: Packing, shape: DrawnShape, room: number): Size {
  const size = isCard(shape) ? packing.cardSize(shape) : surfaceSize(packing, shape, room)
  packing.sizes.set(shape, size)
  return size
}

/** Turns sizes and offsets into the rectangle of `shape` and of everything inside it. */
function settle(packing: Packing, shape: DrawnShape, origin: Point, bounds: Map<DrawnShape, Bounds>): void {
  bounds.set(shape, { ...origin, ...sizeOf(packing, shape) })
  for (const kid of packing.kidsOf(shape)) {
    const offset = packing.offsets.get(kid)!
    settle(packing, kid, { x: origin.x + offset.x, y: origin.y + offset.y }, bounds)
  }
}

/** Cards of one group share the widest card's width, so they stand in a grid. */
function gridWidths(
  shapes: readonly DrawnShape[],
  kidsOf: (shape: DrawnShape) => DrawnShape[],
  faceSize: (card: DrawnCard) => Size,
): Map<DrawnCard, number> {
  const widths = new Map<DrawnCard, number>()
  for (const shape of shapes) {
    if (isCard(shape) || shape.kind !== 'group') continue
    const cards = kidsOf(shape).filter(isCard)
    const widest = Math.max(0, ...cards.map(card => faceSize(card).width))
    for (const card of cards) widths.set(card, widest)
  }
  return widths
}

/**
 * The rectangle of every shape. The islands stand side by side, west to east; the left island starts at 0,0.
 * `faceSize` is the size each card needs for what it writes.
 */
export function packDepth(
  shapes: readonly DrawnShape[],
  faceSize: (card: DrawnCard) => Size,
): Map<DrawnShape, Bounds> {
  const kids = new Map<string, DrawnShape[]>()
  for (const shape of shapes) {
    if (shape.parent !== undefined) kids.set(shape.parent, [...(kids.get(shape.parent) ?? []), shape])
  }
  const kidsOf = (shape: DrawnShape): DrawnShape[] => kids.get(shape.key) ?? []
  const widths = gridWidths(shapes, kidsOf, faceSize)
  const packing: Packing = {
    kidsOf,
    cardSize: card => ({ width: widths.get(card) ?? faceSize(card).width, height: faceSize(card).height }),
    sizes: new Map(),
    offsets: new Map(),
  }

  const bounds = new Map<DrawnShape, Bounds>()
  let left = 0
  for (const island of shapes.filter(shape => shape.parent === undefined).sort(westToEast)) {
    const size = measure(packing, island, Infinity)
    settle(packing, island, { x: left, y: 0 }, bounds)
    left += size.width + ISLAND_GAP
  }
  return bounds
}
