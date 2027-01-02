import { isPlanned } from '../../../../drafts/marks.ts'
import { buildingFont, COMPONENT_FONT, iconAbove, roofBlock, textPadding } from '../../../../sheet/measure.ts'
import type { Drafted } from '../../../../sheet/types.ts'
import type { Palette } from '../../../../themes/definition.ts'
import type { Bounds, Point } from '../../../../types.ts'
import { boundsOf, planeMatrix, type Face, type ProjectedBuilding, type ProjectedScene, type ProjectionView } from '../projection/project.ts'
import { paintTint } from './scale.ts'
import { node, pointsAttribute, round, type SvgNode } from './svg.ts'

/*
 * How drafts look. Drafts speak in lines and comparisons speak in colors, so the two never mix. Dashed means not there
 * yet, and only what a scan discovered is full:
 *
 *   drafted   dashed lines with nothing inside
 *   approved  the same on a solid foundation: the lowest part of the walls of a building, the corners of a surface
 *   changes   a full body with a dashed line around it
 *   goes      the same, crossed out
 *
 * On a building no line runs through the name, which is small there and has to stay readable.
 *
 * `draft/miniature.ts` draws the same lines small, for lists and panes. A change of the look belongs in both files.
 */

/** Height units of a foundation. Above it the walls and the roof with the name stay dashed. */
const FOUNDATION_HEIGHT = 0.36
/** From above the foundation is this share of the roof, along its lower edge. */
const FOUNDATION_FROM_ABOVE = 0.12

/** The class of a part that is not there yet. */
export function plannedClass({ draftMark }: Drafted): string {
  return isPlanned(draftMark) ? ' planned' : ''
}

/** The data-draft attribute of a part that a draft speaks about. The stylesheet draws its lines from it. */
export function draftAttribute({ draftMark }: Drafted): Record<string, string> {
  return draftMark === undefined ? {} : { 'data-draft': draftMark }
}

function lines(all: readonly (readonly Point[])[]): string {
  return all.map(points => `M${points.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L')}`).join('')
}

function between(from: Point, to: Point, share: number): Point {
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
}

/** The points of a wall run along its foot and back along its upper edge. */
function footOf(points: readonly Point[]): Point[] {
  return points.slice(0, points.length / 2)
}

function upperEdgeOf(points: readonly Point[]): Point[] {
  return points.slice(points.length / 2)
}

/** The walls that are seen of a planned body, which has one floor. From above there are none. */
function wallsOf({ floors }: ProjectedBuilding): Face[] {
  return floors[0]!.filter(face => face.side !== 'top')
}

function roofOf({ floors }: ProjectedBuilding): Point[] {
  return floors.at(-1)!.find(face => face.side === 'top')!.points
}

/** The line around a body on screen. Every body is convex there, so it is the convex hull of all its corners. */
function outlineOf({ floors }: ProjectedBuilding): Point[] {
  const corners = floors.flat().flatMap(face => face.points).sort((one, other) => one.x - other.x || one.y - other.y)
  const isLeftTurn = (a: Point, b: Point, c: Point): boolean => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0
  const half = (ordered: readonly Point[]): Point[] => {
    const chain: Point[] = []
    for (const point of ordered) {
      while (chain.length > 1 && !isLeftTurn(chain.at(-2)!, chain.at(-1)!, point)) chain.pop()
      chain.push(point)
    }
    return chain.slice(0, -1)
  }
  return [...half(corners), ...half(corners.reverse())]
}

/** The lines inside the outline of a hollow body: where its walls meet its roof and each other. */
function innerEdges(walls: readonly Face[]): Point[][] {
  const [one, other] = walls
  const isShared = ({ x, y }: Point): boolean => other!.points.some(point => point.x === x && point.y === y)
  return [
    ...walls.map(wall => upperEdgeOf(wall.points)),
    ...one === undefined || other === undefined ? [] : [one.points.filter(isShared)],
  ]
}

/** The lowest share of a roof seen from above, as a line that is open at its upper end, so that none crosses the name. */
function lowestPart(roof: readonly Point[], share: number): Point[] {
  const heights = roof.map(point => point.y)
  const bottom = Math.max(...heights)
  const level = bottom - (bottom - Math.min(...heights)) * share
  const atLevel = (one: Point, other: Point): Point => between(one, other, (level - one.y) / (other.y - one.y))
  const first = roof.findIndex((point, index) => point.y > level && roof.at(index - 1)!.y <= level)
  const ring = [...roof.slice(first), ...roof.slice(0, first)]
  const count = ring.findIndex(point => point.y <= level)
  return [atLevel(ring.at(-1)!, ring[0]!), ...ring.slice(0, count), atLevel(ring[count - 1]!, ring[count]!)]
}

function foundation({ building, ...projected }: ProjectedBuilding, walls: readonly Face[]): SvgNode[] {
  if (walls.length === 0) {
    return [node('path', { d: lines([lowestPart(roofOf({ building, ...projected }), FOUNDATION_FROM_ABOVE)]) }, 'face foundation top')]
  }
  const share = Math.min(1, FOUNDATION_HEIGHT / building.heightUnits)
  return walls.map(({ side, points }) => {
    const top = footOf(points).map((point, index) => between(point, points.at(-1 - index)!, share))
    return node('polygon', { points: pointsAttribute([...footOf(points), ...top.reverse()]) }, `face foundation ${side}`)
  })
}

/** Two lines across a roof, from corner to corner. On a round one they run between the points where corners would be. */
function crossOver(roof: readonly Point[]): Point[][] {
  const at = (share: number): Point => roof[Math.floor(roof.length * share)]!
  return [[at(1 / 8), at(5 / 8)], [at(3 / 8), at(7 / 8)]]
}

/** A piece of roof that covers the cross under the name and its icon. As a roof it has the right color in every state. */
function namePlate({ building, text }: ProjectedBuilding, view: ProjectionView): SvgNode {
  const size = buildingFont(building)
  const padding = textPadding(size)
  const block = roofBlock(text.lines, size, building.icon !== undefined, iconAbove(building.shape))
  return node('rect', {
    transform: planeMatrix('ground', text.origin, view),
    x: padding / 2, y: padding / 2, width: block.w - padding, height: block.d - padding,
    style: 'stroke:none',
  }, 'face top')
}

/** What a draft draws of a building besides its name: a hollow body, or the lines around a full one. */
export function draftLines(projected: ProjectedBuilding, view: ProjectionView): SvgNode[] {
  const { building, floors } = projected
  if (building.draftMark === undefined) return []
  // Outline and foundation are faces like those of a full body, so that selection, hover and comparisons treat them alike.
  const outline = node('path', { d: `${lines([outlineOf(projected)])}Z` }, 'face outline')
  if (building.draftMark === 'changes') return [outline]
  if (building.draftMark === 'goes') {
    return [outline, node('path', { d: lines(crossOver(roofOf(projected))) }, 'cross'), namePlate(projected, view)]
  }
  const walls = wallsOf(projected)
  return [
    ...floors.flat().map(face => node('polygon', { points: pointsAttribute(face.points) }, 'hollow')),
    ...building.draftMark === 'approved' ? foundation(projected, walls) : [],
    node('path', { d: lines(innerEdges(walls)) }, 'edges'),
    outline,
  ]
}

/** An approved surface is staked out: its corners are solid and the lines between them are still dashed. */
export function stakes({ draftMark }: Drafted, surface: readonly Point[]): SvgNode[] {
  if (draftMark !== 'approved') return []
  const towards = (from: Point, to: Point): Point => {
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    return between(from, to, Math.min(Math.max(length * 0.1, 12), 44, length / 2) / length)
  }
  const corners = surface.map((corner, index) =>
    [towards(corner, surface.at(index - 1)!), corner, towards(corner, surface[(index + 1) % surface.length]!)])
  return [node('path', { d: lines(corners) }, 'stakes')]
}

/** Names beside small roofs stay upright at this size in screen pixels. */
const NAME_SIZE = 12

interface ReviewPart extends Bounds {
  id: string
  title: string
}

/** In the overhead view the open sides of a row are above and below it. In perspective they are left and right. */
function clearSide(part: ReviewPart, parts: readonly ReviewPart[], direction: number, overhead: boolean): boolean {
  if (overhead) {
    return !parts.some(other => (part.y - other.y) * direction > 0
      && other.x <= part.x + part.width && part.x <= other.x + other.width)
  }
  const y = part.y + part.height / 2
  return !parts.some(other => (other.x - part.x) * direction > 0 && other.y <= y && y <= other.y + other.height)
}

/** Spread close names out from the middle of the map, keeping the order of the parts along each side. */
function sideNames(parts: ReviewPart[], right: boolean, size: number): SvgNode[] {
  if (!parts.length) return []
  const direction = right ? 1 : -1
  const centre = (part: ReviewPart) => part.y + part.height / 2
  parts.sort((a, b) => direction * (centre(b) - centre(a) || b.x - a.x))
  const spacing = size * 1.5
  const span = Math.abs(centre(parts.at(-1)!) - centre(parts[0]!))
  // On a crowded row start farther out, away from the titles on the map.
  const margin = Math.min(3 * size, Math.max(0, (parts.length - 1) * spacing - span))
  let next = centre(parts[0]!) - direction * margin
  return parts.flatMap(part => {
    const x = right ? part.x + part.width : part.x
    const y = centre(part)
    const baseline = right ? Math.min(y, next) : Math.max(y, next)
    next = baseline - direction * spacing
    const end = x + direction * (size + Math.abs(y - baseline))
    return [
      node('line', { x1: x, y1: y, x2: end, y2: baseline }, 'draft-leader'),
      node('text', {
        'data-id': part.id, x: end + direction * size / 3, y: baseline, 'text-anchor': right ? 'start' : 'end',
        'dominant-baseline': 'central', 'font-size': size,
      }, 'draft-name', part.title),
    ]
  })
}

/** Only an open draft needs these labels. At reading scale the names already fit on their roofs. */
export function draftNames(scene: ProjectedScene, ids: ReadonlySet<string>, zoom: number): SvgNode[] {
  if (COMPONENT_FONT * zoom >= NAME_SIZE) return []
  const parts = scene.buildings.flatMap(({ building, floors }) => {
    if (building.kind !== 'component' || !ids.has(building.representationId)) return []
    const bounds = boundsOf(floors.flat().flatMap(face => face.points))
    return [{ ...bounds, id: building.representationId, title: building.title }]
  })
  const overhead = scene.view.pitch === 90
  const left: ReviewPart[] = []
  const right: ReviewPart[] = []
  for (const part of parts) {
    if (clearSide(part, parts, 1, overhead)) right.push(part)
    else if (clearSide(part, parts, -1, overhead)) left.push(part)
  }
  return [...sideNames(left, false, NAME_SIZE / zoom), ...sideNames(right, true, NAME_SIZE / zoom)]
}

/** Far out a part is a few pixels wide, so its lines get finer and still read as dashes. */
const NEARNESS_CSS = 'clamp(0.5, calc(var(--camera-scale, 1) * 1.5), 1)'
const nearnessAt = (zoom: number): number => Math.min(1, Math.max(0.5, zoom * 1.5))

/** The rules for the browser, or with a palette those for a cover, which has fixed colors and one fixed zoom. */
export function draftCss(palette?: Palette, zoom = 1): string {
  const ink = palette?.ink ?? 'var(--ink)'
  const dashes = (on: number, off: number): string => {
    const lengths = [on, off].map(size => palette === undefined
      ? `calc(${size}px * var(--weight, 1) * ${NEARNESS_CSS})` : String(size * nearnessAt(zoom) / zoom))
    return `stroke-dasharray: ${lengths.join(' ')};`
  }
  // A cover inherits the width of its level.
  const width = (share: number): string => palette === undefined
    ? `stroke-width: calc(${share} * var(--stroke) * var(--emphasis, 1) * var(--weight, 1) * ${NEARNESS_CSS});` : ''
  // The browser takes the color of a line from this variable, so that selection and comparisons can still change it.
  const inked = palette === undefined ? '--tint-edge: var(--ink);' : `stroke: ${ink};`
  const wash = (share: number): string => `fill: ${ink}; fill-opacity: ${share};`
  // Between the lit faces of a full body its dashed line would get lost, so only that line is lit. A cover lights nothing.
  const lit = palette === undefined ? `
  #map .building:is([data-draft="changes"], [data-draft="goes"]):is(.selected, .touched, .lit) .face:not(.outline) { stroke: var(--tint-edge, var(--map-line)); }` : ''
  // Selectors name [data-draft] to come before an authored color, which may be one that comparisons use too.
  return `
  #map .draft-leader { pointer-events: none; stroke: var(--muted); stroke-width: 1px; }
  #map .draft-name:hover { fill: var(--highlight-text); }
  #map .draft-name { fill: var(--ink); stroke: var(--paper); stroke-width: 0.32em; paint-order: stroke; stroke-linejoin: round; }
  #map .hollow { fill: ${palette?.paper ?? 'var(--paper)'}; fill-opacity: 0.72; stroke: none; }
  #map .building[data-draft] .outline { fill: none; pointer-events: none; ${inked} ${width(1.15)} ${dashes(3.4, 2.4)} }
  #map .edges { fill: none; pointer-events: none; stroke: ${paintTint(0.5, palette)}; ${width(0.8)} ${dashes(2.4, 2.4)} }
  #map .cross, #map .stakes { fill: none; pointer-events: none; stroke: ${ink}; stroke-linejoin: round; stroke-linecap: round; }
  #map .building[data-draft] .foundation { pointer-events: none; ${inked} ${width(1)} stroke-linecap: round; }
  #map .building[data-draft] .foundation.left { fill: ${paintTint(0.6, palette)}; }
  #map .building[data-draft] .foundation.right { fill: ${paintTint(0.47, palette)}; }
  #map .building[data-draft] .foundation.top { ${wash(0.24)} }
  #map .cross { ${width(1.4)} }${lit}
  #map .stakes { ${width(1.7)} }
  #map [data-draft="goes"] > .surface-label .text { text-decoration: line-through; }
  #map .island[data-draft] > .ground { ${inked} ${width(1)} ${dashes(9, 6.6)} }
  #map .slab[data-draft] > .face.top, #map .zone[data-draft] > .ground { ${inked} ${width(1.2)} ${dashes(6, 4.4)} }
  #map .planned[data-draft] > .ground, #map .slab.planned[data-draft] > .face.top { fill: transparent; }
  #map .planned > .pattern { display: none; }
  #map .slab.planned > .face.left, #map .slab.planned > .face.right { fill: transparent; stroke: none; }
  #map .slab.planned[data-draft="approved"] > .face.left, #map .slab.planned[data-draft="approved"] > .face.right { ${wash(0.4)} }
  #map .route-base.planned, #map .route.planned .line { ${dashes(4.4, 3.8)} }
  `
}
