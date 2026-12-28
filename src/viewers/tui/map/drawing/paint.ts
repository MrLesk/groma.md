import { mixColour } from '../../../../themes/mix.ts'
import type { Point } from '../../../../types.ts'
import type { MapColors } from '../../atoms/colors.ts'
import { rolesOf, type Lit } from '../lit.ts'
import type { ZoomedMap } from '../map.ts'
import { boxColors, drawBox } from './boxes.ts'
import type { CellGrid } from './cells.ts'
import { drawStepEnd, drawTask, type TaskMark } from './marks.ts'
import { drawName } from './names.ts'
import { Pen } from './pen.ts'
import { drawDots, drawRoutes } from './routes.ts'

/** What the map shows at one moment. */
export interface MapPicture {
  map: ZoomedMap
  camera: Point
  lit?: Lit
  tasks: readonly TaskMark[]
  colors: MapColors
}

/** The open ground has a dot every few cells, so that its movement shows when the camera moves. */
const GRID: Point = { x: 8, y: 4 }
const GRID_DOT = 0.28

const NOTHING: ReadonlySet<string> = new Set()

/** Every step of the clock moves the dots on the routes of a lit flow by one cell. */
export function paintMap({ map, camera, lit, tasks }: MapPicture, clock: number, grid: CellGrid): void {
  const { boxes, names, places } = map.layout
  const { colors } = grid
  const pen = new Pen(grid, camera)
  const roleOf = rolesOf(lit, map.layout)
  const taskAt = new Map(tasks.map(task => [task.key, task]))
  drawOpenGround(pen)
  // Every box stands on the ground of the box around it, which comes before it.
  const grounds = new Map<string, string>()
  for (const box of boxes) {
    const look = boxColors(box, grounds.get(box.parent ?? '') ?? colors.paper, roleOf(box), colors)
    grounds.set(box.key, look.ground)
    drawBox(box, look, pen)
  }
  const routes = map.routesFor(lit)
  const litIds = lit?.relationshipIds ?? NOTHING
  drawRoutes(routes, litIds, pen)
  if (lit?.isFlow) drawDots(routes, litIds, clock, pen)
  for (const name of names) drawName(name, grounds.get(name.parent)!, roleOf(name), pen, taskAt.get(name.key))
  for (const box of boxes) {
    const task = taskAt.get(box.key)
    if (task !== undefined) drawTask(task, box, pen)
  }
  for (const end of ['source', 'target'] as const) {
    const place = lit?.step === undefined ? undefined : places.get(lit.step[end])
    if (place !== undefined && 'look' in place) drawStepEnd(place, end, pen)
  }
}

export function drawOpenGround(pen: Pen): void {
  const { x, y, width, height } = pen.window
  const ink = mixColour(pen.colors.paper, pen.colors.muted, GRID_DOT)
  for (let row = Math.ceil(y / GRID.y) * GRID.y; row < y + height; row += GRID.y) {
    for (let column = Math.ceil(x / GRID.x) * GRID.x; column < x + width; column += GRID.x) pen.put({ x: column, y: row }, '·', ink)
  }
}
