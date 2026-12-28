import type { AnnotatedElement, CodeReference } from '../types.ts'
import { NESTED_CONTENT_PAD } from './forces.ts'
import { PAD } from './grid.ts'
import { compareNames } from './name-order.ts'
import { ROUTE_UNIT, portSideCells } from './route/space.ts'
import type { BuildingFloor, IslandKind, Shape } from './types.ts'

/** Plane pixels per cell: the roof text is laid out in these units and projected with the roof. */
export const PLANE = ROUTE_UNIT
export const ROOF_FONT = 11
export const COMPONENT_FONT = 16
/** Advance of one monospace glyph as a fraction of the font size. */
const ROOF_ADVANCE = 0.62
export const ROOF_PAD = 6
/** Plane-pixel gap below a surface label leader; the leader is twice this length. */
export const SURFACE_PAD = 10
export const ROOF_LINE_HEIGHT = 13
/** Map heading sizes in plane pixels. */
export const PROJECT_FONT = 52
export const ISLAND_FONT = 48
export const ISLAND_SPACING = 0.14
export const CONTAINER_FONT = 36
export const GROUP_FONT = 28

/**
 * An icon is part of its name, like the icon of any label: its box is a square on the name's line, this many
 * font sizes wide, so it follows the size of the name wherever the name is and whenever the name's size changes.
 */
export const ICON_RATIO = 0.9
/** The gap between an icon's box and the name, in font sizes. */
const ICON_GAP_RATIO = 0.4
/** Font sizes an icon's box and its gap take before a name. */
export const ICON_LEAD = ICON_RATIO + ICON_GAP_RATIO
/** A line's baseline, on which its letters stand, lies this many font sizes below the top of the line. */
export const BASELINE = 0.9
/** The middle of a line's capital letters lies this many font sizes below the top of the line; an icon's box is centred on it. */
export const CAPITAL_MIDDLE = 0.54

/** A roof line wider than this wraps, when the name has a space to wrap at. */
const MAX_LINE_CELLS = 4
const MIN_SIDE = 2
/** Height units of the observed file with the most code lines. */
const MAX_HEIGHT_UNITS = 4
/** Most visible source-file groups in one component building. */
const MAX_VISIBLE_FLOORS = 5
/** Extra cells on either footprint axis for the largest observed dependency count. */
const MAX_AREA_UNITS = 3

export interface MeasureRange {
  min: number
  max: number
}

export interface FileMeasureRanges {
  filesPerComponent: MeasureRange
  lines: MeasureRange
  dependencies: MeasureRange
  dependents: MeasureRange
}

export function textWidth(text: string, size = ROOF_FONT, spacing = 0): number {
  return text.length * size * (ROOF_ADVANCE + spacing)
}

/** Components, external systems and actors use their own title sizes on the roof. */
export function buildingFont(element: Pick<AnnotatedElement, 'kind' | 'external'>): number {
  if (element.external) return ISLAND_FONT
  return element.kind === 'component' ? COMPONENT_FONT : ROOF_FONT
}

/**
 * True when a roof of this shape carries its icon above its name. A round roof centres its name, so an icon
 * before the name would push the name off centre. On every other roof the icon lies before the name's first line.
 */
export const iconAbove = (shape: Shape): boolean => shape.kind === 'round'

/**
 * The icon's box on a roof whose name has these lines, in plane pixels from the name block's north corner, and how
 * far the name moves to leave it free: `lead` along +gx, `drop` along +gy. The box lies on the name's first line,
 * before the text; with `above` (see iconAbove) it lies above the name, centred over it. roofBlock sizes the
 * block with this and the painter draws with it, so the two always agree.
 */
export function roofIconSlot(
  lines: readonly string[],
  size: number,
  above: boolean,
): { x: number; y: number; side: number; lead: number; drop: number } {
  const padding = textPadding(size)
  const side = size * ICON_RATIO
  /** The box and the gap after it, the same before a name and above one. */
  const room = Math.ceil(size * ICON_LEAD)
  if (!above) return { x: padding, y: padding + size * CAPITAL_MIDDLE - side / 2, side, lead: room, drop: 0 }
  const width = Math.max(...lines.map(line => textWidth(line, size)))
  return { x: padding + (width - side) / 2, y: padding, side, lead: 0, drop: room }
}

/** Roof insets and line spacing grow with the title size. */
export function textPadding(size: number): number {
  return Math.ceil(size * ROOF_PAD / ROOF_FONT)
}

export function textLineHeight(size: number): number {
  return Math.ceil(size * ROOF_LINE_HEIGHT / ROOF_FONT)
}

/** Plane-pixel depth of the leader, gap and external surface name. */
export function labelHeight(size: number): number {
  return 3 * SURFACE_PAD + size * 1.1
}

/** Fixed room for larger overview titles; zoom never changes the packed surface envelope. */
export function labelBand(size: number): number {
  return Math.ceil(labelHeight(size * 3) / PLANE)
}

/** The surfaces of the map, by what they are drawn as. */
export type SurfaceKind = 'island' | 'slab' | 'zone'

const SURFACE_LETTERS: Record<SurfaceKind, { size: number; spacing: number }> = {
  island: { size: ISLAND_FONT, spacing: ISLAND_SPACING },
  slab: { size: CONTAINER_FONT, spacing: 0 },
  zone: { size: GROUP_FONT, spacing: 0 },
}

/** Cells along the front edge of a surface that belong to its name. */
export function nameBand(surface: SurfaceKind): number {
  return labelBand(SURFACE_LETTERS[surface].size)
}

/** Cells between what stands on a surface and its edge. Only the islands of people and of external systems stay compact. */
export function contentInset(island?: IslandKind): number {
  return island === undefined || island === 'system' ? NESTED_CONTENT_PAD : PAD
}

/** Cells a surface needs along +gx so its own name, and its icon when it has one, fit in its front band. */
export function nameCells(surface: SurfaceKind, name: string, icon: boolean): number {
  const { size, spacing } = SURFACE_LETTERS[surface]
  const written = surface === 'island' ? name.toUpperCase() : name
  const lead = icon ? ICON_LEAD * size : 0
  return Math.ceil((textWidth(written, size, spacing) + lead + 2 * SURFACE_PAD) / PLANE)
}

/** The name as roof lines: one line, or two split at the space nearest the middle when one line would exceed four cells. */
export function roofLines(name: string, size = ROOF_FONT): string[] {
  if (textWidth(name, size) + 2 * textPadding(size) <= MAX_LINE_CELLS * PLANE) return [name]
  const middle = name.length / 2
  let split = -1
  for (let index = 0; index < name.length; index += 1) {
    if (name[index] !== ' ') continue
    if (split === -1 || Math.abs(index - middle) < Math.abs(split - middle)) split = index
  }
  if (split === -1) return [name]
  return [name.slice(0, split), name.slice(split + 1)]
}

/** Lower-case extension used as the file's visual type; extensionless files share one neutral type. */
export function fileTypeOf(file: string): string {
  const name = file.split('/').at(-1) ?? file
  const dot = name.lastIndexOf('.')
  if (dot < 0 || dot === name.length - 1) return 'no extension'
  return name.slice(dot).toLowerCase()
}

function rangeShare(value: number | undefined, range: MeasureRange): number | undefined {
  if (value === undefined || range.max <= range.min) return undefined
  return Math.max(0, Math.min(1, (value - range.min) / (range.max - range.min)))
}

function rangeOf(values: number[]): MeasureRange {
  return values.length === 0
    ? { min: 0, max: 0 }
    : { min: Math.min(...values), max: Math.max(...values) }
}

/** Project ranges for the three file dimensions, taken only from observed component evidence. */
export function fileMeasureRanges(elements: readonly AnnotatedElement[]): FileMeasureRanges {
  const components = elements.filter(element => element.kind === 'component' && element.origin === 'observed')
  const code = components.flatMap(element => element.code)
  return {
    filesPerComponent: rangeOf(components.flatMap(element => {
      const count = new Set(element.code.map(reference => reference.file)).size
      return count === 0 ? [] : [count]
    })),
    lines: rangeOf(code.flatMap(reference => reference.lines === undefined ? [] : [reference.lines])),
    dependencies: rangeOf(code.flatMap(reference => reference.dependencies === undefined ? [] : [reference.dependencies])),
    dependents: rangeOf(code.flatMap(reference => reference.dependents === undefined ? [] : [reference.dependents])),
  }
}

interface MeasuredFile {
  file: string
  fileType: string
  heightUnits: number
  footprint: { w: number; d: number }
}

function visibleFloorCount(files: number, range: MeasureRange): number {
  if (files === 0) return 0
  const share = rangeShare(files, range)
  const count = share === undefined ? 1 : 1 + Math.round((MAX_VISIBLE_FLOORS - 1) * share)
  return Math.min(files, count)
}

function grouped<T>(items: readonly T[], count: number): T[][] {
  const base = Math.floor(items.length / count)
  const extra = items.length % count
  let start = 0
  return Array.from({ length: count }, (_, index) => {
    const end = start + base + (index < extra ? 1 : 0)
    const group = items.slice(start, end)
    start = end
    return group
  })
}

function compareFileArea(left: MeasuredFile, right: MeasuredFile): number {
  return right.footprint.w * right.footprint.d - left.footprint.w * left.footprint.d
    || right.footprint.w - left.footprint.w
    || right.footprint.d - left.footprint.d
    || compareNames(left.file, right.file)
}

/** Compress every unique source file into one to five nested visible floors. */
export function floorsOf(code: readonly CodeReference[], ranges: FileMeasureRanges, base: { w: number; d: number }): BuildingFloor[] {
  const files = new Map<string, CodeReference>()
  for (const reference of code) {
    if (!files.has(reference.file)) files.set(reference.file, reference)
  }
  const measured: MeasuredFile[] = [...files.values()].map(reference => ({
    file: reference.file,
    fileType: fileTypeOf(reference.file),
    heightUnits: heightUnitsOf(reference.lines, ranges.lines),
    footprint: {
      w: base.w + areaUnitsOf(reference.dependents, ranges.dependents),
      d: base.d + areaUnitsOf(reference.dependencies, ranges.dependencies),
    },
  })).sort(compareFileArea)
  if (measured.length === 0) return []
  const floors = grouped(measured, visibleFloorCount(measured.length, ranges.filesPerComponent)).map(group => ({
    files: group.map(file => file.file),
    facadeFileType: group[0]!.fileType,
    heightUnits: Math.max(...group.map(file => file.heightUnits)),
    footprint: {
      w: Math.max(...group.map(file => file.footprint.w)),
      d: Math.max(...group.map(file => file.footprint.d)),
    },
  }))
  for (let index = floors.length - 2; index >= 0; index -= 1) {
    floors[index]!.footprint.w = Math.max(floors[index]!.footprint.w, floors[index + 1]!.footprint.w)
    floors[index]!.footprint.d = Math.max(floors[index]!.footprint.d, floors[index + 1]!.footprint.d)
  }
  return floors
}

/**
 * Code lines raise a file floor by its share of the project range, in half
 * height units. Equal ranges stay one unit high.
 */
export function heightUnitsOf(lines: number | undefined, range: MeasureRange): number {
  const share = rangeShare(lines, range)
  return share === undefined ? 1 : 1 + Math.round(2 * (MAX_HEIGHT_UNITS - 1) * share) / 2
}

/** Extra footprint cells from a project-relative dependency count. */
export function areaUnitsOf(count: number | undefined, range: MeasureRange): number {
  const share = rangeShare(count, range)
  return share === undefined ? 0 : Math.round(MAX_AREA_UNITS * share)
}

/** An actor's round building or an external system's pill: one curved tier. */
export const curved = (shape: Shape): boolean => shape.kind === 'round' || shape.kind === 'pill'

/**
 * The name's block on a roof in plane pixels: the longest line with ROOF_PAD around it, one ROOF_LINE_HEIGHT per line.
 * With an icon the block also holds the icon's box: before the first line, or above the name when `above` is set.
 */
export function roofBlock(lines: readonly string[], size = ROOF_FONT, icon = false, above = false): { w: number; d: number } {
  const padding = textPadding(size)
  const text = { w: Math.max(...lines.map(line => textWidth(line, size))), d: lines.length * textLineHeight(size) }
  const slot = icon ? roofIconSlot(lines, size, above) : { lead: 0, drop: 0 }
  return { w: slot.lead + text.w + 2 * padding, d: slot.drop + text.d + 2 * padding }
}

/** The roof holds its name and every wall has room for the building's connection ports. */
export function footprintOf(
  lines: readonly string[],
  shape: Shape,
  degree: number,
  size = ROOF_FONT,
  icon = false,
): { w: number; d: number } {
  const block = roofBlock(lines, size, icon, iconAbove(shape))
  const portSide = Math.ceil(portSideCells(degree))
  if (shape.kind === 'round') {
    const side = Math.max(MIN_SIDE, portSide, Math.ceil(Math.hypot(block.w, block.d) / PLANE))
    return { w: side, d: side }
  }
  if (shape.kind === 'pill') {
    /** A semicircle of radius d / 2 at each end adds d to the straight middle. */
    const d = Math.max(MIN_SIDE, portSide, Math.ceil(block.d / PLANE))
    return { w: Math.ceil(block.w / PLANE) + d, d }
  }
  const w = Math.ceil(block.w / PLANE)
  const d = Math.ceil(block.d / PLANE)
  return {
    w: Math.max(MIN_SIDE, portSide, w),
    d: Math.max(MIN_SIDE, portSide, d),
  }
}
