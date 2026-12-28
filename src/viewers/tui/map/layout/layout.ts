import type { Bounds } from '../../../../types.ts'
import { ancestorIds } from '../../../relationship-text.ts'
import { choicesById, parentsOnMap } from '../../choices.ts'
import type { TerminalViewModel } from '../../model.ts'
import { fits, type Size } from '../bounds.ts'
import type { Zoom } from '../zoom.ts'
import { closest, compact, type Arrangement } from './arrangement.ts'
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
  /** What stands for each element and each group of the model: its own name or box, else the nearest box around it. */
  places: ReadonlyMap<string, MapPlace>
}

/** Open cells on each side of the map, so that a route can go around the outermost boxes. */
const AROUND = 3
/** The rows that a map keeps open above and below even when it fills its room. */
const LEAST_ROWS_AROUND = 1

/** The boxes of a zoom, set out at one density. */
interface SetOut {
  density: Density
  arrangement: Arrangement
}

/**
 * Sets one zoom out in the room for the map. Its boxes keep the places of the web map. When they do not fit there and
 * the zoom allows it, rows fold. When that does not fit either, the boxes keep their places and the reader moves over them.
 */
export function layoutOf(model: TerminalViewModel, zoom: Zoom, room: Size): MapLayout {
  const parts = partsOf(model, zoom)
  if (parts.length === 0) return { zoom, boxes: [], names: [], places: new Map(), width: 0, height: 0 }
  const { sheet } = model.sheet
  const style = ZOOM_LAYOUTS[zoom]
  const boxRoom = { width: room.width, height: room.height - 2 * LEAST_ROWS_AROUND }
  // A project that was only scanned has no descriptions, so no list needs room for them.
  const isDescribed = model.elements.some(({ kind, description }) => kind === 'component' && description)
  const densities = style.densities.filter(({ about }) => about === 0 || isDescribed)
  const setOut = (folds: boolean): SetOut[] => densities.map(density => {
    const all = arrangementsOf(parts, style, density, folds)
    return { density, arrangement: style.fitsRoom ? closest(all, boxRoom) : compact(all, { width: sheet.w, height: sheet.d }) }
  })
  const inPlace = setOut(false)
  const { density, arrangement } = bestFitting(inPlace, boxRoom)
    ?? (style.folds ? bestFitting(setOut(true), boxRoom) : undefined)
    ?? inPlace.at(-1)!
  const { width, height } = arrangement
  const around = { x: groundBeside(width, room.width), y: groundBeside(height, room.height) }
  const placed = new Map<string, Bounds>()
  arrangement.place({ ...around, width, height }, placed)
  const drawn: Drawn = { boxes: [], names: [] }
  for (const part of parts) add(part, undefined, placed, density, drawn)
  return { zoom, width: width + 2 * around.x, height: height + 2 * around.y, ...drawn, places: placesOf(model, drawn) }
}

/** The one that fits the room and loses the least. */
function bestFitting(all: readonly SetOut[], room: Size): SetOut | undefined {
  const loss = ({ density, arrangement }: SetOut): number => density.loss + arrangement.bend
  return all.filter(({ arrangement }) => fits(arrangement, room)).sort((a, b) => loss(a) - loss(b))[0]
}

/** The open cells on each side of boxes of this size. When they just fit the room, only what it has left. */
function groundBeside(size: number, room: number): number {
  return size > room ? AROUND : Math.min(AROUND, Math.floor((room - size) / 2))
}

type Drawn = Pick<MapLayout, 'boxes' | 'names'>

function placesOf(model: TerminalViewModel, { boxes, names }: Drawn): Map<string, MapPlace> {
  const drawn = new Map<string, MapPlace>([...boxes, ...names].map(place => [place.key, place]))
  const parentOf = parentsOnMap(model)
  return new Map([...choicesById(model).keys()].flatMap(id => {
    const nearest = ancestorIds(id, parentOf).find(holder => drawn.has(holder))
    return nearest === undefined ? [] : [[id, drawn.get(nearest)!] as const]
  }))
}

/** Adds a part with its text, then everything on it. */
function add(part: MapPart, parent: string | undefined, placed: ReadonlyMap<string, Bounds>, density: Density, drawn: Drawn): void {
  if (part.look === 'open') {
    for (const card of part.cards) add(card, parent, placed, density, drawn)
    return
  }
  const { key, kind, title, members, color, draft, look } = part
  const bounds = placed.get(key)!
  const textRoom = bounds.width - CARD_ROOM
  const text = look === 'card' ? cardLines(part.text, textRoom, linesFor(part, density)) : []
  drawn.boxes.push({ key, kind, title, members, color, draft, look, bounds, parent, text })
  if (look === 'list') drawn.names.push(...namesOf(part, bounds, density.about))
  if (look === 'frame' || look === 'zone') {
    for (const inner of part.parts) add(inner, key, placed, density, drawn)
  }
}

/** The names of a list at their cells, in as few columns as fit it. */
function namesOf(list: MapList, bounds: Bounds, about: number): MapName[] {
  // The list got its size from one of these, so at least that one fits.
  const { columns } = listings(list.title, list.names.map(name => name.title), about)
    .find(size => fits(size, bounds))!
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
