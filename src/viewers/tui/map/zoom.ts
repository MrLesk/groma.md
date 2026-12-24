import type { AnnotatedElement, C4Kind } from '../../../types.ts'

/**
 * The zooms of the terminal map, from the widest to the closest. The first three each open one more C4 level;
 * the close-up draws the components of the third as boxes with their descriptions.
 */
export const ZOOMS = ['system', 'containers', 'components', 'close-up'] as const

export type Zoom = (typeof ZOOMS)[number]

/** How the top row of the screen names each zoom. */
export const ZOOM_NAMES: Readonly<Record<Zoom, string>> = {
  system: 'System',
  containers: 'Containers',
  components: 'Components',
  'close-up': 'Close-up',
}

/** The widest zoom that draws each kind of element. Every closer zoom draws it too. */
const FIRST_ZOOM: Readonly<Record<C4Kind, Zoom>> = {
  actor: 'system',
  system: 'system',
  container: 'containers',
  component: 'components',
}

/** Whether a zoom draws elements of this kind. Otherwise the closed box around one stands for it. */
export function draws(zoom: Zoom, kind: C4Kind): boolean {
  return ZOOMS.indexOf(zoom) >= ZOOMS.indexOf(FIRST_ZOOM[kind])
}

/** One zoom closer or wider; the first and the last zoom stay. */
export function nextZoom(zoom: Zoom, step: 1 | -1): Zoom {
  return ZOOMS[ZOOMS.indexOf(zoom) + step] ?? zoom
}

/** The zoom that shows an element of this kind: the current one when it draws it, else the first closer one that does. */
export function zoomFor(kind: C4Kind, zoom: Zoom): Zoom {
  return draws(zoom, kind) ? zoom : FIRST_ZOOM[kind]
}

/** What a zoom draws for an element: the element itself, or the nearest element around it that the zoom does draw. */
export function drawnElement(elements: ReadonlyMap<string, AnnotatedElement>, zoom: Zoom, id: string): string {
  let element = elements.get(id)
  while (element !== undefined && !draws(zoom, element.kind) && element.parent !== null) {
    element = elements.get(element.parent)
  }
  return element?.representationId ?? id
}
