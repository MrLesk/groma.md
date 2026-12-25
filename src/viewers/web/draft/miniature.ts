import type { DraftMark } from '../../../drafts/marks.ts'
import { partsNeedingCode, progressOf } from '../../../drafts/progress.ts'
import type { AnnotatedArchitectureModel, ArchitectureDraft, PartKind } from '../../../types.ts'

/*
 * A part as the map draws it, small enough for a row of text. The lines mean the same as on the map: see
 * `iso/painting/drafts.ts`, which draws the drafts there. A change of that look belongs in both files.
 */

type Shape = PartKind | 'external'

const path = (name: string, d: string): string => `<path class="${name}" d="${d}"/>`

/** The line around each kind of part, seen as on the map. A group lies on its container, so it is the flattest. */
const OUTLINE: Record<Shape, string> = {
  actor: 'M13 5c6 0 10.5 2.2 10.5 5v2c0 2.8-4.5 5-10.5 5S2.5 14.8 2.5 12v-2C2.5 7.2 7 5 13 5Z',
  external: 'M8 6h10a4.5 4.5 0 0 1 4.5 4.5V12a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 12v-1.5A4.5 4.5 0 0 1 8 6Z',
  system: 'M13 3.5 25 11 13 18.5 1 11Z',
  container: 'M13 4.5 24 10.5 13 16.5 2 10.5Z',
  group: 'M13 6 22 10.5 13 15 4 10.5Z',
  component: 'M13 1.5 24 7v7.5L13 20.5 2 14.5V7Z',
}

/** Where the walls of a building meet its roof and each other. */
const EDGES = 'M2 7l11 5.5L24 7M13 12.5v8'

const RIM_OF_ACTOR = 'M2.5 10c0 2.8 4.5 5 10.5 5s10.5-2.2 10.5-5v2c0 2.8-4.5 5-10.5 5S2.5 14.8 2.5 12Z'
const RIM_OF_EXTERNAL = 'M3.5 10.5A4.5 4.5 0 0 0 8 15h10a4.5 4.5 0 0 0 4.5-4.5V12a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 12Z'

/** An approved surface is staked out: its corners are solid. */
const stakedOut = (shape: Shape, corners: string): string => path('ground', OUTLINE[shape]) + path('stakes', corners)

/** The solid lines that approval gives to each kind. */
const FOUNDATION: Record<Shape, string> = {
  actor: path('wall', RIM_OF_ACTOR),
  external: path('wall', RIM_OF_EXTERNAL),
  system: stakedOut('system', 'M9.5 5.7 13 3.5l3.5 2.2M21.5 8.8 25 11l-3.5 2.2M16.5 16.3 13 18.5l-3.5-2.2M4.5 13.2 1 11l3.5-2.2'),
  container: stakedOut('container', 'M9.7 6.3 13 4.5l3.3 1.8M20.7 8.7 24 10.5l-3.3 1.8M16.3 14.7 13 16.5l-3.3-1.8M5.3 12.3 2 10.5l3.3-1.8'),
  group: stakedOut('group', 'M10.3 7.35 13 6l2.7 1.35M19.3 9.15 22 10.5l-2.7 1.35M15.7 13.65 13 15l-2.7-1.35M6.7 11.85 4 10.5l2.7-1.35'),
  component: path('wall', 'M2 12.3 13 18.3V20.5L2 14.5Z') + path('wall', 'M24 12.3 13 18.3V20.5L24 14.5Z'),
}

const CROSS = path('cross', 'M4 3 22 19M22 3 4 19')

/** The lines of one part. Without a mark it is a part that exists and stays as it is. */
function linesOf(shape: Shape, mark: DraftMark | undefined): string {
  const dashed = path('dashed', OUTLINE[shape])
  if (mark === 'drafted') return dashed
  if (mark === 'approved') return FOUNDATION[shape] + dashed
  const full = path('full', OUTLINE[shape]) + (shape === 'component' ? path('full', EDGES) : '')
  if (mark === undefined) return full
  return full + dashed + (mark === 'goes' ? CROSS : '')
}

export function miniature({ kind, external, mark }: { kind: PartKind; external: boolean; mark?: DraftMark | undefined }): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'miniature')
  svg.setAttribute('viewBox', '0 0 26 22')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = linesOf(external ? 'external' : kind, mark)
  return svg
}

/** A whole draft as one building: dashed, on a foundation once it is approved, and full when all of its parts are discovered. */
export function draftMiniature(draft: ArchitectureDraft, elements: AnnotatedArchitectureModel['elements']): SVGSVGElement {
  const { discovered, asked } = progressOf(partsNeedingCode(draft, elements))
  const building = { kind: 'component', external: false } as const
  if (asked > 0 && discovered === asked) return miniature(building)
  return miniature({ ...building, mark: draft.approved ? 'approved' : 'drafted' })
}

export const miniatureCss = `
  .miniature { display: block; flex: none; width: 26px; height: 22px; overflow: visible; fill: none; stroke: var(--ink); stroke-linejoin: round; }
  .miniature .dashed { stroke-width: 1.2; stroke-dasharray: 2.4 1.8; }
  .miniature .wall { fill: color-mix(in srgb, var(--ink) 55%, var(--paper)); stroke-width: 1; }
  .miniature .ground { fill: color-mix(in srgb, var(--ink) 16%, transparent); stroke: none; }
  .miniature .stakes { stroke-width: 1.7; stroke-linecap: round; }
  .miniature .full { fill: color-mix(in srgb, var(--ink) 16%, var(--paper)); stroke: var(--map-line); stroke-width: 1.1; }
  .miniature .cross { stroke-width: 1.4; }
`
