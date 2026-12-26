import type { CardLines } from './text.ts'
import type { Zoom } from '../zoom.ts'

export interface Gap {
  x: number
  y: number
}

/** Cells between the edge of a box and what stands on it. The top holds its title. */
export interface Inset {
  x: number
  top: number
  bottom: number
}

/** How much ground and text a zoom gives its boxes. */
export interface Density {
  /** Ground between two boxes. */
  gap: Gap
  /** The widths a card may take, its bar and margins included. */
  widths: readonly number[]
  lines: CardLines
  /** Lines of description of an actor or an external system. */
  aside: number
  /** The width of the description under every name of a list; 0 writes the names alone. */
  about: number
  /**
   * What the reader loses against the first density: text, and a little for the room between the boxes. How far the
   * boxes leave the places of the web map counts against a density as well, and the map takes the one that loses the least.
   */
  loss: number
}

/** How a zoom sets its boxes out. */
export interface ZoomLayout {
  /**
   * The first three zooms get as much text as fits the room for the map, and their boxes grow to fill the surface they
   * stand on. The close-up always has the same text and sizes, and the reader moves over it.
   */
  fitsRoom: boolean
  /**
   * Whether rows may fold when the places of the web map do not fit the room. Cards keep their size when files come and
   * go. Lists grow with every file, so there one file too many would move every box.
   */
  folds: boolean
  /** Inside the outline of a system or a container. */
  inset: Inset
  /** From roomy to tight. When none fits the room for the map, it takes the last one. */
  densities: readonly Density[]
}

/** The cards of a group, which only the close-up draws. */
export const GROUP_GAP: Gap = { x: 5, y: 1 }
export const GROUP_INSET: Inset = { x: 3, top: 2, bottom: 1 }

/** Components draws lists. A card there, such as a container without components, holds its title alone. */
const LISTS = { widths: [18], lines: { description: 0, names: 0 }, aside: 0, about: 0 }

export const ZOOM_LAYOUTS: Readonly<Record<Zoom, ZoomLayout>> = {
  system: {
    fitsRoom: true,
    folds: true,
    inset: { x: 4, top: 2, bottom: 2 },
    densities: [
      { gap: { x: 30, y: 4 }, widths: [46, 40], lines: { description: 9, names: 4 }, aside: 9, about: 0, loss: 0 },
      { gap: { x: 20, y: 3 }, widths: [36, 30], lines: { description: 7, names: 4 }, aside: 6, about: 0, loss: 0.05 },
      { gap: { x: 8, y: 2 }, widths: [30, 26], lines: { description: 6, names: 0 }, aside: 4, about: 0, loss: 0.15 },
      { gap: { x: 5, y: 1 }, widths: [22, 19], lines: { description: 5, names: 0 }, aside: 3, about: 0, loss: 0.2 },
    ],
  },
  containers: {
    fitsRoom: true,
    folds: true,
    inset: { x: 4, top: 2, bottom: 2 },
    densities: [
      { gap: { x: 12, y: 4 }, widths: [40, 34], lines: { description: 6, names: 5 }, aside: 4, about: 0, loss: 0 },
      { gap: { x: 8, y: 3 }, widths: [32, 27, 24], lines: { description: 6, names: 5 }, aside: 4, about: 0, loss: 0.05 },
      { gap: { x: 5, y: 2 }, widths: [26, 22], lines: { description: 5, names: 0 }, aside: 3, about: 0, loss: 0.2 },
      { gap: { x: 4, y: 1 }, widths: [24, 20], lines: { description: 2, names: 0 }, aside: 1, about: 0, loss: 0.3 },
      { gap: { x: 3, y: 1 }, widths: [18], lines: { description: 0, names: 0 }, aside: 0, about: 0, loss: 0.4 },
    ],
  },
  components: {
    fitsRoom: true,
    folds: false,
    inset: { x: 2, top: 1, bottom: 1 },
    densities: [
      { ...LISTS, gap: { x: 5, y: 2 }, about: 38, loss: 0 },
      { ...LISTS, gap: { x: 4, y: 1 }, about: 30, loss: 0.05 },
      { ...LISTS, gap: { x: 4, y: 1 }, about: 26, loss: 0.15 },
      { ...LISTS, gap: { x: 4, y: 1 }, about: 22, loss: 0.2 },
      { ...LISTS, gap: { x: 5, y: 2 }, loss: 0.4 },
      { ...LISTS, gap: { x: 4, y: 1 }, widths: [16], loss: 0.45 },
      { ...LISTS, gap: { x: 3, y: 1 }, widths: [14], loss: 0.5 },
    ],
  },
  'close-up': {
    fitsRoom: false,
    folds: false,
    inset: { x: 4, top: 2, bottom: 2 },
    densities: [{ gap: { x: 6, y: 2 }, widths: [28], lines: { description: 3, names: 0 }, aside: 3, about: 0, loss: 0 }],
  },
}
