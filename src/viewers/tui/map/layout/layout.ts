import type { Bounds } from '../../../../types.ts'
import { ancestorIds, parentOfElements } from '../../../relationship-text.ts'
import type { TerminalViewModel } from '../../model.ts'
import type { Size } from '../bounds.ts'
import type { Zoom } from '../zoom.ts'
import { compact, fitting } from './arrangement.ts'
import { arrangementsOf, linesFor } from './arranger.ts'
import { ZOOM_LAYOUTS, type Density } from './densities.ts'
import { partsOf, type MapItem, type MapList, type MapPart } from './parts.ts'
import { CARD_ROOM, NAME_ROOM, cardLines, linesPerName, listings, paragraph } from './text.ts'

/** A box on the terminal map. */
export interface MapBox extends MapItem {
  look: 'frame' | 'zone' | 'list' | 'card'
  bounds: Bounds
  /** The key of the box it stands on. */
  parent?: string
  /** The lines under the title of a card. */
  text: string[]
}

/** An element written as one line of a list. */
export interface MapName extends MapItem {
  elementId: string
  /** From its mark to the free cell behind the name, with the line about it when the list has room for one. */
  bounds: Bounds
  /** The key of the list it stands in. */
  parent: string
  about?: string
}

export type MapPlace = MapBox | MapName

/** One zoom of the map in terminal cells, before its routes. Its size includes the ground around the outermost boxes. */
export interface MapLayout extends Size {
  zoom: Zoom
  /** Every box comes before what stands on it. */
  boxes: MapBox[]
  names: MapName[]
  /** What stands for each element of the model: its own name or box, else the nearest box around it. */
  places: ReadonlyMap<string, MapPlace>
}

/** Open cells on each side of the map, so that a route can go around the outermost boxes. */
const AROUND = 3
/** The rows that a map keeps open above and below even when it fills its room. */
const LEAST_ROWS_AROUND = 1

/** Sets one zoom out in the room for the map, at the density that fits it and loses the least. */
export function layoutOf(model: TerminalViewModel, zoom: Zoom, room: Size): MapLayout {
  const parts = partsOf(model, zoom)
  if (parts.length === 0) return { zoom, boxes: [], names: [], places: new Map(), width: 0, height: 0 }
  const { sheet } = model.sheet
  const style = ZOOM_LAYOUTS[zoom]
  const boxRoom = { width: room.width, height: room.height - 2 * LEAST_ROWS_AROUND }
  // A project that was only scanned has no descriptions, so no list needs room for them.
  const isDescribed = model.elements.some(({ kind, description }) => kind === 'component' && description)
  const candidates = style.densities.filter(({ about }) => about === 0 || isDescribed).map(density => {
    const all = arrangementsOf(parts, style, density, boxRoom)
    const arrangement = style.fitsRoom ? fitting(all, boxRoom) : compact(all, { width: sheet.w, height: sheet.d })
    return { density, arrangement, loss: density.loss + arrangement.bend }
  })
  const fits = candidates.filter(({ arrangement }) => arrangement.width <= boxRoom.width && arrangement.height <= boxRoom.height)
  const { density, arrangement } = fits.sort((a, b) => a.loss - b.loss)[0] ?? candidates.at(-1)!
  const { width, height } = arrangement
  const around = { x: groundBeside(width, room.width), y: groundBeside(height, room.height) }
  const placed = new Map<string, Bounds>()
  arrangement.place({ ...around, width, height }, placed)
  const drawn: Drawn = { boxes: [], names: [] }
  for (const part of parts) add(part, undefined, placed, density, drawn)
  return { zoom, width: width + 2 * around.x, height: height + 2 * around.y, ...drawn, places: placesOf(model, drawn) }
}

/** The open cells on each side of boxes of this size. When they just fit the room, only what it has left. */
function groundBeside(size: number, room: number): number {
  return size > room ? AROUND : Math.min(AROUND, Math.floor((room - size) / 2))
}

type Drawn = Pick<MapLayout, 'boxes' | 'names'>

function placesOf({ elements }: TerminalViewModel, { boxes, names }: Drawn): Map<string, MapPlace> {
  const own = new Map<string, MapPlace>()
  for (const box of boxes) {
    if (box.elementId !== undefined) own.set(box.elementId, box)
    // A closed group stands for its components. In an open one their own boxes or names come later and replace it.
    for (const id of box.members ?? []) own.set(id, box)
  }
  for (const name of names) own.set(name.elementId, name)
  const parents = parentOfElements(elements)
  return new Map(elements.flatMap(({ representationId: id }) => {
    const drawn = ancestorIds(id, parents).find(holder => own.has(holder))
    return drawn === undefined ? [] : [[id, own.get(drawn)!] as const]
  }))
}

/** Adds a part with its text, then everything on it. */
function add(part: MapPart, parent: string | undefined, placed: ReadonlyMap<string, Bounds>, density: Density, drawn: Drawn): void {
  if (part.look === 'open') {
    for (const card of part.cards) add(card, parent, placed, density, drawn)
    return
  }
  const { key, kind, title, elementId, members, color, draft, look } = part
  const bounds = placed.get(key)!
  const textRoom = bounds.width - CARD_ROOM
  const text = look === 'card' ? cardLines(part.text, textRoom, linesFor(part, density)) : []
  drawn.boxes.push({ key, kind, title, elementId, members, color, draft, look, bounds, parent, text })
  if (look === 'list') drawn.names.push(...namesOf(part, bounds, density.about))
  if (look === 'frame' || look === 'zone') {
    for (const inner of part.parts) add(inner, key, placed, density, drawn)
  }
}

/** The names of a list at their cells, in as few columns as fit it. */
function namesOf(list: MapList, bounds: Bounds, about: number): MapName[] {
  // The list got its size from one of these, so at least that one fits.
  const { columns } = listings(list.title, list.names.map(name => name.title), about)
    .find(({ width, height }) => width <= bounds.width && height <= bounds.height)!
  const height = linesPerName(about)
  const names: MapName[] = []
  let x = bounds.x + 1
  for (const { width, indexes } of columns) {
    for (const [row, index] of indexes.entries()) {
      const { description, ...name } = list.names[index]!
      const line = about === 0 ? {} : { about: paragraph(description, width - NAME_ROOM, 1)[0] ?? '' }
      names.push({ ...name, parent: list.key, bounds: { x, y: bounds.y + 1 + row * height, width, height }, ...line })
    }
    x += width + 1
  }
  return names
}
