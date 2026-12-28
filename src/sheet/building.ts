import type { AnnotatedElement } from '../types.ts'
import { buildingFont, floorsOf, footprintOf, roofLines, type FileMeasureRanges } from './measure.ts'
import type { Building, Shape } from './types.ts'

/** A virtual component stands a quarter of one unmeasured building unit above its container. */
const PLATE_HEIGHT_UNITS = 0.25
/** A planned component has no code to measure, so it stands as high as an average one. */
const PLANNED_HEIGHT_UNITS = 3

/** How a component, person or external system is drawn: its size in cells, its height, its floors and its name. */
export interface MeasuredBuilding extends Pick<Building, 'heightUnits' | 'shape' | 'floors' | 'lines'> {
  w: number
  d: number
}

function shapeOf(element: AnnotatedElement): Shape {
  if (element.kind === 'actor') return { kind: 'round' }
  return element.external ? { kind: 'pill' } : { kind: 'block' }
}

function heightOf(element: AnnotatedElement, floors: Building['floors']): number {
  if (element.origin === 'virtual') return PLATE_HEIGHT_UNITS
  if (element.origin === 'draft' && element.kind === 'component') return PLANNED_HEIGHT_UNITS
  return floors.reduce((total, floor) => total + floor.heightUnits, 0) || 1
}

/** Measures one building. `ranges` compares its files with the whole project's; `connections` need room on its walls. */
export function measuredBuilding(element: AnnotatedElement, ranges: FileMeasureRanges, connections: number): MeasuredBuilding {
  const shape = shapeOf(element)
  const size = buildingFont(element)
  const lines = shape.kind === 'pill' ? [element.title] : roofLines(element.title, size)
  const base = footprintOf(lines, shape, connections, size, element.icon !== undefined)
  const floors = element.kind === 'component' ? floorsOf(element.code, ranges, base) : []
  return {
    w: Math.max(base.w, ...floors.map(floor => floor.footprint.w)),
    d: Math.max(base.d, ...floors.map(floor => floor.footprint.d)),
    heightUnits: heightOf(element, floors), shape, floors, lines,
  }
}
